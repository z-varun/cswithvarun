---
layout: post
title: "Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails"
date: 2026-12-05 09:00:00 +0530
tags: [Cybersecurity, Kubernetes, Zero Trust, DevSecOps, Cloud Security]
description: "Building practical zero-trust inside production Kubernetes clusters: cryptographic workload identity with SPIFFE, L3/L4/L7 Cilium network policies, Pod Security Standards, and admission guardrails."
excerpt: "Building practical zero-trust inside production Kubernetes clusters: cryptographic workload identity with SPIFFE, L3/L4/L7 Cilium network policies, Pod Security Standards, and admission guardrails."
last_modified_at: 2026-12-08 10:10:00 +0530
---

By default, a Kubernetes cluster is a flat, trusting network. Any pod in `namespace-a` can open a TCP connection to any pod in `namespace-b`, scrape internal metrics endpoints, probe unauthenticated Redis caches, or query the cloud metadata service—and many teams still ship containers running as `root` with broad Linux capabilities and auto-mounted service account tokens they never use.

"Zero-trust Kubernetes" does not mean adding ten heavy security agents until your cluster spends half its CPU on security overhead. It comes down to **four clean, layered primitives**: cryptographic workload identity, default-deny identity-aware networking, hardened pod baselines, and admission-time policy enforcement.

## Layer 1: Cryptographic Workload Identity (SPIFFE / SPIRE)

IP addresses inside Kubernetes are ephemeral and meaningless as a security boundary. A pod that owned `10.24.3.18` ten seconds ago may be replaced by a completely different workload ten seconds later.

Zero trust starts by giving every workload a **short-lived, cryptographically verifiable identity**—an X.509 certificate or JWT issued via **SPIFFE/SPIRE** (or built into a mesh such as Istio; Cilium's SPIFFE-based mutual authentication is in beta) carrying a structured SPIFFE ID:

```text
spiffe://prod.acme.internal/ns/payments/sa/checkout-api
```

Why this matters in practice:
- **Automatic mTLS.** With a mesh or SPIFFE-aware clients, services can authenticate both sides of east-west connections using short-lived, automatically rotated certificates (SPIRE defaults to 1-hour SVIDs, Istio to 24-hour workload certificates)—no static TLS secrets to rotate by hand.
- **Zero static cloud secrets.** Workloads exchange their projected service account token or SPIFFE JWT for short-lived cloud IAM credentials (AWS IRSA or EKS Pod Identity, Workload Identity Federation for GKE, Vault JWT auth).
- **Disable unused API tokens by default.** Many application pods never talk to the Kubernetes API server. Set `automountServiceAccountToken: false` on pod specs (and on the default ServiceAccount) unless the workload genuinely requires API access.

## Layer 2: Default-Deny, Identity-Aware Networking with Cilium

The standard `NetworkPolicy` API stops at Layer 4 (IP + port), and iptables-based enforcement can struggle to scale with high pod churn. **Cilium** enforces Layer 3/4 policies in the kernel via eBPF using **pod identity labels**, and supports Layer 7 rules (HTTP method/path, gRPC, DNS names), which it applies through a node-local Envoy proxy.

Start every production namespace with a **default-deny baseline** (blocking all unexpected ingress and egress except cluster DNS), then layer explicit per-service policies:

```yaml
apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata:
  name: checkout-api-policy
  namespace: payments
spec:
  endpointSelector:
    matchLabels:
      app: checkout-api
  ingress:
    - fromEndpoints:
        - matchLabels:
            io.kubernetes.pod.namespace: ingress-gateway
            app: envoy-gateway
      toPorts:
        - ports:
            - port: "8080"
              protocol: TCP
          rules:
            http:
              - method: "POST"
                path: "^/v1/checkout$"
              - method: "GET"
                path: "^/healthz$"
  egress:
    - toEndpoints:
        - matchLabels:
            io.kubernetes.pod.namespace: kube-system
            k8s-app: kube-dns
      toPorts:
        - ports:
            - port: "53"
              protocol: ANY
          rules:
            dns:
              - matchPattern: "api.stripe.com"
    - toFQDNs:
        - matchName: "api.stripe.com"
      toPorts:
        - ports:
            - port: "443"
              protocol: TCP
```

Look at what that single policy shuts down:
- Even if an attacker achieves RCE inside `checkout-api`, they **cannot** pivot laterally to internal databases, metrics servers, or other namespaces.
- They **cannot** `curl` an attacker-controlled domain to download second-stage tooling—DNS and egress are locked strictly to `api.stripe.com:443`.
- Even internal ingress is restricted to `POST /v1/checkout` and `GET /healthz` exclusively from `envoy-gateway`.

> [!TIP]
> Use **Hubble** (Cilium's eBPF flow observability layer) to observe live traffic flows in staging and production for a week before locking down a namespace. Writing baseline `CiliumNetworkPolicy` drafts from the observed flows (Cilium's policy audit mode logs what a policy would drop without dropping it) helps prevent accidental outages and turns network hardening into a low-friction PR for service owners.

## Layer 3: Enforce Kubernetes Pod Security Standards (Restricted)

Skip custom mutating hacks for basic container hygiene—Kubernetes ships **Pod Security Admission (PSA)** built directly into the API server. Labeling production namespaces with the `restricted` profile makes the API server reject new pods that use privileged containers, hostPath mounts, hostNetwork/hostPID sharing, running as root, or unneeded Linux capabilities. Pods already running are not stopped: adding the label only warns about them, so roll each workload to bring it into line.

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: payments
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: v1.35
    pod-security.kubernetes.io/audit: restricted
    pod-security.kubernetes.io/warn: restricted
```

Pair `restricted` PSA with immutable, read-only container filesystems (`readOnlyRootFilesystem: true`) and minimal distroless base images (no `/bin/sh`, no `curl`, no package managers). An attacker who cannot write to disk and has no shell binary faces a drastically harder path to persistence.

## Layer 4: Admission Guardrails for Everything PSA Doesn't Cover

Pod Security Standards cover Linux kernel isolation well, but they do not enforce organizational security invariants—such as signed images, approved registries, mandatory resource limits, or disabling `automountServiceAccountToken`.

Fill that gap cleanly with native Kubernetes **ValidatingAdmissionPolicy** (CEL expressions running directly inside the API server with zero webhook latency or external failure modes) or **OPA Gatekeeper / Kyverno** for complex checks like Cosign signature verification:

```yaml
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicy
metadata:
  name: require-approved-registry-and-no-sa-token
spec:
  failurePolicy: Fail
  matchConstraints:
    resourceRules:
      - apiGroups: [""]
        apiVersions: ["v1"]
        operations: ["CREATE", "UPDATE"]
        resources: ["pods"]
  validations:
    - expression: "object.spec.containers.all(c, c.image.startsWith('registry.internal/')) && (!has(object.spec.initContainers) || object.spec.initContainers.all(c, c.image.startsWith('registry.internal/')))"
      message: "All container and init container images must come from registry.internal/."
    - expression: "has(object.spec.automountServiceAccountToken) && object.spec.automountServiceAccountToken == false"
      message: "Pods must explicitly set automountServiceAccountToken: false."
---
apiVersion: admissionregistration.k8s.io/v1
kind: ValidatingAdmissionPolicyBinding
metadata:
  name: require-approved-registry-and-no-sa-token
spec:
  policyName: require-approved-registry-and-no-sa-token
  validationActions: [Deny]   # start with [Audit, Warn]
  matchResources:
    namespaceSelector:
      matchLabels:
        zero-trust: enforced
```

A policy does nothing on its own: the `ValidatingAdmissionPolicyBinding` is what switches it on and decides which namespaces it applies to.

> [!WARNING]
> Always exclude `kube-system` and critical CNI/CSI controllers carefully—or scope policies to application namespaces—when deploying `failurePolicy: Fail` admission policies. A misconfigured cluster-wide admission rule can prevent core system pods from restarting during a node replacement.

## Hardening the Control Plane and Etcd

Workload zero trust collapses if anyone can read `etcd` or hold cluster-admin RBAC:
- Restrict Kubernetes API server access to private VPC endpoints or authenticated bastion/ZTNA gateways (never leave the API endpoint open to `0.0.0.0/0`).
- Encrypt Kubernetes Secrets at rest in `etcd` with a cloud KMS provider—better yet, mount secrets at runtime with the Secrets Store CSI Driver (e.g. the Vault provider, without `secretObjects` sync) so they never land in `etcd`. External Secrets Operator removes hand-managed secrets but still writes Kubernetes Secrets.
- Audit RBAC bindings continuously: eliminate `cluster-admin` for daily engineering work, use short-lived JIT elevation for incident debugging, and forbid `pods/exec` and `secrets` read in production namespaces by default.

Zero-trust Kubernetes isn't a single switch—it is four clear layers working together: SPIFFE/mTLS identity, Cilium default-deny networking, `restricted` Pod Security Standards, and CEL and signature-verification admission guardrails. Roll them out namespace by namespace in audit mode first, and you get defense in depth with little friction for deployments.
