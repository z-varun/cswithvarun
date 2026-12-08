---
layout: post
title: "Demystifying OPA: Using Open Policy Agent for Policy-as-Code in Kubernetes"
date: 2025-10-15 14:30:00 +0530
tags: [Kubernetes, OPA, Policy-as-Code, Cloud Security, DevSecOps]
excerpt: "A practical guide to enforcing security policies in Kubernetes using Open Policy Agent and Rego."
last_modified_at: 2026-12-08 11:29:00 +0530
---

## Introduction

Kubernetes provides powerful orchestration capabilities, but with great power comes great responsibility. Without proper guardrails, developers can inadvertently deploy insecure configurations—containers running as root, missing resource limits, or exposed sensitive ports.

**Open Policy Agent (OPA)** is a general-purpose policy engine that enables you to enforce security and compliance policies across your cloud-native stack. In this post, we'll explore how OPA works, why it's essential for Kubernetes security, and walk through a practical example of enforcing resource limits using **Rego**, OPA's declarative policy language.

---

## What is Open Policy Agent (OPA)?

Open Policy Agent is an open-source, graduated CNCF project that decouples **policy decision-making** from policy enforcement. OPA provides a unified framework for defining and evaluating policies across different systems—Kubernetes, Terraform, microservices, CI/CD pipelines, and more.

### Key Concepts

- **Policy**: A set of rules written in Rego that define what is allowed or denied
- **Query**: A request sent to OPA to evaluate whether an action complies with a policy
- **Decision**: OPA's answer to a query: any structured data, such as allow/deny, a list of violation messages, or values to apply

### Why OPA for Kubernetes?

Kubernetes admission controllers intercept API requests before resources are created. OPA integrates with Kubernetes through Gatekeeper, which runs admission webhooks and an audit controller, allowing you to:

- **Reject** non-compliant deployments before they reach the cluster (validating webhook)
- **Mutate** resources to apply default security settings automatically (a separate mutation webhook, configured with mutator resources rather than Rego)
- **Audit** existing resources for policy violations (a periodic audit, not a webhook)

---

## OPA vs. Other Policy Engines

| Feature | OPA | Kyverno | PodSecurityPolicy (Deprecated) |
|---------|-----|---------|-------------------------------|
| **Language** | Rego (declarative) | YAML and CEL | YAML-based |
| **Scope** | Multi-system (K8s, Terraform, etc.) | Kubernetes-first; also JSON payloads and a CLI | Kubernetes-specific |
| **Mutation Support** | Yes (via Gatekeeper) | Yes | Limited (defaults only) |
| **Learning Curve** | Moderate | Low | Low |
| **Community** | Large (CNCF Graduated) | Large (CNCF Graduated) | Deprecated in K8s 1.21, removed in 1.25 |

While Kyverno offers an easier learning curve for Kubernetes-only use cases, OPA's flexibility makes it ideal for organizations standardizing policy enforcement across multiple platforms.

---

## Architecture: OPA Gatekeeper in Kubernetes

**OPA Gatekeeper** is a Kubernetes-native integration of OPA that simplifies policy management using Custom Resource Definitions (CRDs).

### Key Components

1. **ConstraintTemplates**: Define reusable policy logic in Rego
2. **Constraints**: Instantiate a ConstraintTemplate with specific parameters
3. **Config**: Defines which Kubernetes resources to sync to OPA's cache

### How It Works

```text
kubectl apply
      ↓
Kubernetes API server
      ↓
Gatekeeper validating admission webhook
      ↓
Evaluate the request against all active Constraints
      ↓
Allowed  —or—  Rejected with a detailed error message
```

When a user attempts to create a Deployment, the API server forwards the request to Gatekeeper, which evaluates it against all active Constraints. If the resource violates a policy, the request is rejected with a detailed error message.

---

## Installing OPA Gatekeeper

### Prerequisites

- A running Kubernetes cluster on a supported Kubernetes version (see the [Gatekeeper install docs](https://open-policy-agent.github.io/gatekeeper/website/docs/install))
- `kubectl` configured to access the cluster

### Installation

```bash
kubectl apply -f https://raw.githubusercontent.com/open-policy-agent/gatekeeper/release-3.14/deploy/gatekeeper.yaml
```

Verify installation:

```bash
kubectl get pods -n gatekeeper-system
```

You should see pods like `gatekeeper-controller-manager` running.

---

## Writing Your First Rego Policy

Let's create a policy that ensures all Kubernetes Deployments have **CPU and memory resource limits** defined. This helps prevent resource exhaustion and improves cluster stability.

### Step 1: Create a ConstraintTemplate

The `ConstraintTemplate` defines the Rego logic.

```yaml
apiVersion: templates.gatekeeper.sh/v1
kind: ConstraintTemplate
metadata:
  name: k8srequiredresourcelimits
  annotations:
    description: "Requires containers to have CPU and memory limits defined"
spec:
  crd:
    spec:
      names:
        kind: K8sRequiredResourceLimits
      validation:
        openAPIV3Schema:
          type: object
          properties:
            exemptImages:
              type: array
              items:
                type: string
  targets:
    - target: admission.k8s.gatekeeper.sh
      rego: |
        package k8srequiredresourcelimits

        # Violation occurs if a container that is not exempt lacks a CPU limit
        violation[{"msg": msg}] {
          container := input.review.object.spec.template.spec.containers[_]
          not exempt_image(container.image)
          not container.resources.limits.cpu
          msg := sprintf("Container '%s' must define CPU limits", [container.name])
        }

        # Violation occurs if a container that is not exempt lacks a memory limit
        violation[{"msg": msg}] {
          container := input.review.object.spec.template.spec.containers[_]
          not exempt_image(container.image)
          not container.resources.limits.memory
          msg := sprintf("Container '%s' must define memory limits", [container.name])
        }

        # An image is exempt if it starts with one of the exemptImages parameters
        exempt_image(image) {
          exempt := input.parameters.exemptImages[_]
          startswith(image, exempt)
        }
```

### Rego Explanation

- **`violation[{"msg": msg}]`**: Defines a rule that produces a violation message if the condition is met
- **`input.review.object`**: Contains the Kubernetes resource being evaluated
- **`container := input.review.object.spec.template.spec.containers[_]`**: Iterates over all containers in the Deployment
- **`not container.resources.limits.cpu`**: Checks if CPU limits are missing
- **`exempt_image(image)`**: True when the container's image starts with one of the `exemptImages` parameters; both rules skip such containers, so exempt images (e.g., Prometheus exporters) need no limits

### Step 2: Apply the ConstraintTemplate

```bash
kubectl apply -f constraint-template.yaml
```

### Step 3: Create a Constraint

The `Constraint` instantiates the ConstraintTemplate and defines enforcement scope.

```yaml
apiVersion: constraints.gatekeeper.sh/v1beta1
kind: K8sRequiredResourceLimits
metadata:
  name: require-deployment-limits
spec:
  match:
    kinds:
      - apiGroups: ["apps"]
        kinds: ["Deployment"]
    namespaces:
      - "production"
      - "staging"
  parameters:
    exemptImages:
      - "quay.io/prometheus/node-exporter"
      - "prom/node-exporter"
      - "fluent/fluent-bit"
```

This constraint:

- Applies only to **Deployments** in `production` and `staging` namespaces
- Exempts containers whose image starts with one of the listed monitoring images (the Prometheus node exporter, from either of its official registries, and Fluent Bit), matched as a prefix of the image name

```bash
kubectl apply -f constraint.yaml
```

---

## Testing the Policy

### Deploying a Non-Compliant Resource

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: bad-deployment
  namespace: production
spec:
  replicas: 2
  selector:
    matchLabels:
      app: myapp
  template:
    metadata:
      labels:
        app: myapp
    spec:
      containers:
        - name: web
          image: nginx:latest
          # Missing resources.limits
```

Attempting to deploy this will result in an error like this (Gatekeeper lists each violation, prefixed with the Constraint's name):

```console
$ kubectl apply -f bad-deployment.yaml
Error from server ([require-deployment-limits] Container 'web' must define CPU limits
[require-deployment-limits] Container 'web' must define memory limits): error when creating "bad-deployment.yaml": admission webhook "validation.gatekeeper.sh" denied the request: [require-deployment-limits] Container 'web' must define CPU limits
[require-deployment-limits] Container 'web' must define memory limits
```

### Deploying a Compliant Resource

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: good-deployment
  namespace: production
spec:
  replicas: 2
  selector:
    matchLabels:
      app: myapp
  template:
    metadata:
      labels:
        app: myapp
    spec:
      containers:
        - name: web
          image: nginx:latest
          resources:
            limits:
              cpu: "500m"
              memory: "512Mi"
            requests:
              cpu: "250m"
              memory: "256Mi"
```

This deployment succeeds because resource limits are defined.

---

## Auditing Existing Resources

Gatekeeper doesn't just block new deployments—it can also audit existing resources for policy violations.

### Enable Audit

Audit results are stored in the Constraint's `status` field:

```bash
kubectl get K8sRequiredResourceLimits require-deployment-limits -o yaml
```

Example output:

```yaml
status:
  auditTimestamp: "2025-10-15T10:30:00Z"
  violations:
    - enforcementAction: deny
      kind: Deployment
      message: "Container 'web' must define CPU limits"
      name: legacy-app
      namespace: production
```

This allows security teams to identify non-compliant resources without disrupting operations.

---

## Advanced OPA Use Cases

These snippets use the Rego v0 syntax that Gatekeeper's `rego:` field expects. In OPA 1.0 and later, and in a ConstraintTemplate that opts in to Rego v1 (under `code`, with `engine: Rego` and `version: "v1"` in its `source`), write `violation contains {"msg": msg} if { ... }` instead.

### 1. Enforcing Image Registry Restrictions

Prevent deployment of images from untrusted registries:

```rego
package k8sallowedrepos

violation[{"msg": msg}] {
  container := input.review.object.spec.template.spec.containers[_]
  not startswith(container.image, "gcr.io/my-company/")
  msg := sprintf("Image '%s' is not from an approved registry", [container.image])
}
```

### 2. Requiring Labels for Cost Allocation

Enforce that all Deployments have a `cost-center` label:

```rego
package k8srequiredlabels

violation[{"msg": msg}] {
  not input.review.object.metadata.labels["cost-center"]
  msg := "All Deployments must have a 'cost-center' label"
}
```

### 3. Preventing Privileged Containers

Block containers running with `privileged: true`:

```rego
package k8spsprivileged

violation[{"msg": msg}] {
  container := input.review.object.spec.template.spec.containers[_]
  container.securityContext.privileged == true
  msg := sprintf("Container '%s' cannot run in privileged mode", [container.name])
}
```

---

## Best Practices for OPA in Production

1. **Start with Audit Mode**: Use `enforcementAction: dryrun` to observe violations without blocking deployments
2. **Version Control Policies**: Store ConstraintTemplates and Constraints in Git for review and rollback
3. **Test Policies in Non-Production**: Validate new policies in dev/staging before applying to production
4. **Monitor Policy Performance**: OPA Gatekeeper exposes Prometheus metrics for policy evaluation latency
5. **Provide Clear Error Messages**: Developers should understand *why* their deployment was rejected and *how* to fix it

---

## Conclusion

Open Policy Agent helps move Kubernetes security from reactive to proactive. Codifying security requirements as Rego policies makes compliance **automated**, **auditable**, and **consistent** across the clusters where the policies are installed.

Whether you're preventing resource exhaustion, enforcing image registry restrictions, or requiring security labels, OPA Gatekeeper provides a flexible, scalable solution for Policy-as-Code in Kubernetes.

**Security policies shouldn't be documents gathering dust—they should be code that actively protects your infrastructure.**

---

### Resources

- [OPA Documentation](https://www.openpolicyagent.org/docs/latest/)
- [OPA Gatekeeper Library](https://github.com/open-policy-agent/gatekeeper-library)
- [Rego Playground](https://play.openpolicyagent.org/)
- [CNCF OPA Project](https://www.cncf.io/projects/open-policy-agent/)