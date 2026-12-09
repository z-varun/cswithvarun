---
layout: post
title: "Kubernetes 101: ConfigMaps, Secrets and Namespaces"
date: 2026-12-09 05:46:00 +0530
tags: [Kubernetes, Kubernetes 101, Secrets, Configuration, Cloud Security]
description: "How to keep configuration out of container images with ConfigMaps, what a Kubernetes Secret does and doesn't protect (base64 is not encryption), and what namespaces are for: a scope for names and policies, not a wall."
excerpt: "How to keep configuration out of container images with ConfigMaps, what a Kubernetes Secret does and doesn't protect (base64 is not encryption), and what namespaces are for: a scope for names and policies, not a wall."
series: kubernetes-101
---

*Previously in this series: [Kubernetes 101: Services, Ingress and Cluster Networking](/blog/2026/12/09/kubernetes-101-services-ingress-networking/), on how Pods reach each other, how a Service gives them one stable name, and how a DNS name like `data.prod` crosses namespaces.*

An application needs settings: a log level, a feature flag, the address of a database. Some of them are harmless, and some, like the database password, must stay private. Baking either kind into the container image means one image per environment, and a password in every copy of the image.

Kubernetes gives each kind its own object. A **ConfigMap** holds ordinary configuration, and a **Secret** holds sensitive values. Both live in a **namespace**, the scope that post 3 used in DNS names. This post covers all three, what each one protects, and what it doesn't.

## ConfigMaps: Configuration Outside the Image

The [ConfigMaps page](https://kubernetes.io/docs/concepts/configuration/configmap/) defines the object: "A ConfigMap is an API object used to store non-confidential data in key-value pairs. Pods can consume ConfigMaps as environment variables, command-line arguments, or as configuration files in a volume."

The point is to "decouple environment-specific configuration from your container images". The same image runs in test and in production, and each environment gets its own ConfigMap. The same page is clear about what a ConfigMap isn't: "ConfigMap does not provide secrecy or encryption." Anything confidential belongs in a Secret instead.

Here is a ConfigMap with one plain value and one small file, and a Pod that reads the value as an environment variable and mounts the file:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
  namespace: post4
data:
  LOG_LEVEL: "info"
  app.properties: |
    greeting=hello
    color=blue
---
apiVersion: v1
kind: Pod
metadata:
  name: app
  namespace: post4
spec:
  containers:
    - name: app
      image: busybox:1.36
      command: ["sleep", "3600"]
      env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: LOG_LEVEL
      volumeMounts:
        - name: config
          mountPath: /etc/app
          readOnly: true
  volumes:
    - name: config
      configMap:
        name: app-config
        items:
          - key: app.properties
            path: app.properties
```

The two ways of reading behave differently when the ConfigMap changes. The docs say "Mounted ConfigMaps are updated automatically": the files are refreshed after a delay that depends on how the kubelet caches them. But "ConfigMaps consumed as environment variables are not updated automatically and require a pod restart." So "change the ConfigMap and the app picks it up" is only half right. Files mounted from a ConfigMap are refreshed after a delay; environment variables are read once when the container starts, so a change needs the Pods restarted (for a Deployment, a rollout). The "Try It" section below shows both.

## Secrets: For Sensitive Data, Not Encrypted by Default

The [Secrets page](https://kubernetes.io/docs/concepts/configuration/secret/) says: "A Secret is an object that contains a small amount of sensitive data such as a password, a token, or a key." Because a Secret is created separately from the Pods that use it, "you don't need to include confidential data in your application code." Pods reference the Secret by name, as the Pod above references its ConfigMap.

What a Secret does not do by default is encrypt anything. The same page puts it in a caution:

> [!WARNING]
> "Kubernetes Secrets are, by default, stored unencrypted in the API server's underlying data store (etcd). Anyone with API access can retrieve or modify a Secret, and so can anyone with access to etcd."

The values in a Secret look scrambled, because they are base64-encoded. The [Good practices for Kubernetes Secrets](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) page explains what that is worth: "Secret values are encoded as base64 strings and are stored unencrypted by default, but can be configured to be encrypted at rest." And: "Base64 encoding is not an encryption method, it provides no additional confidentiality over plain text."

So drop "Secrets are encrypted" and "base64 hides the value". A Secret is a separate object you can protect with access rules and, if the cluster is set up for it, encryption at rest. Its values are only base64-encoded, which anyone can reverse.

The Secrets page lists the minimum steps "to safely use Secrets":

- "Enable Encryption at Rest for Secrets."
- "Enable or configure RBAC rules with least-privilege access to Secrets."
- "Restrict Secret access to specific containers."
- "Consider using external Secret store providers."

Encryption at rest is set up by whoever runs the cluster's API server, as described in [Encrypting Confidential Data at Rest](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/), which states the starting point: "By default, the API server stores plain-text representations of resources into etcd, with no at-rest encryption."

Three more points from the docs close common gaps:

- **Manifests in Git.** A Secret manifest holds the base64 values, so "sharing this file or checking it in to a source repository means the secret is available to everyone who can read the manifest" (Good practices page).
- **Logs.** Once the application has the value, protecting it is the application's job: "your application must avoid logging the secret data in the clear" (Good practices page).
- **Creating Pods.** "Only people with access to Secrets can read them" misses a path the Secrets page names: "anyone who is authorized to create a Pod in a namespace can use that access to read any Secret in that namespace". The right to create Pods (or a Deployment, which creates them) has to be treated as a right that reaches the namespace's Secrets. Post 5 covers how RBAC limits both.

## Namespaces: A Scope for Names and Policies

The [Namespaces page](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) defines them: "In Kubernetes, namespaces provide a mechanism for isolating groups of resources within a single cluster. Names of resources need to be unique within a namespace, but not across namespaces." Two teams can each have a ConfigMap called `app-config`, as long as they're in different namespaces.

Not every object lives in one. Most, such as Pods, Services and Deployments, are in a namespace; low-level objects such as Nodes and PersistentVolumes are not in any namespace (same page). A new cluster starts with four namespaces:

| Namespace | What it's for |
| --- | --- |
| `default` | Lets you use a new cluster before creating any namespace. |
| `kube-node-lease` | Lease objects the kubelets use as node heartbeats. |
| `kube-public` | Readable by all clients, by convention for public data. |
| `kube-system` | Objects created by the Kubernetes system. |

The page adds two notes: "For a production cluster, consider not using the default namespace", and avoid creating namespaces whose names start with `kube-`, a prefix reserved for Kubernetes system namespaces.

Names are also how a namespace shows up in DNS. As post 3 showed, a Pod in `test` that looks up `data` gets nothing when the Service is in `prod`, because [DNS queries that don't specify a namespace are limited to the Pod's namespace](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/). The name `data.prod` works.

### Where Policies Attach, Not a Wall

The [Multi-tenancy page](https://kubernetes.io/docs/concepts/security/multi-tenancy/) explains why namespaces matter for security: "Many Kubernetes security policies are scoped to namespaces. For example, RBAC Roles and Network Policies are namespace-scoped resources."

That makes a namespace the place where rules attach, not a rule in itself. "A namespace is a security boundary" is wrong on its own. Without access rules and network policies, a namespace only separates names. The network model in post 3 still holds: "All pods can communicate with all other pods" ([Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/)), whatever their namespace. And access granted cluster-wide ignores namespaces: per [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/), "A RoleBinding grants permissions within a specific namespace whereas a ClusterRoleBinding grants that access cluster-wide." The Multi-tenancy page says the same: "The namespace isolation model requires configuration of several other Kubernetes resources, networking plugins, and adherence to security best practices to properly isolate tenant workloads."

> [!NOTE]
> **A Kubernetes Namespace is not a Linux namespace.** In Linux, per the [namespaces(7) manual page](https://man7.org/linux/man-pages/man7/namespaces.7.html), "A namespace wraps a global system resource in an abstraction that makes it appear to the processes within the namespace that they have their own isolated instance of the global resource." It is a kernel feature, and containers are built on it. Kubernetes' own docs use that sense too: in a Pod, "Every container in a Pod shares the network namespace" ([Pods](https://kubernetes.io/docs/concepts/workloads/pods/)). A Kubernetes Namespace is an API object that groups names and policies. They share a word, not a mechanism. Containers and Docker Security 101 covers the Linux kind.

## Try It: A ConfigMap Change and a Secret's Value

These commands ran on a local kind cluster, in a namespace called `post4`, with the manifest above. The `--kubeconfig` flag that pointed them at that cluster is left out here.

The Pod reads `LOG_LEVEL` from its environment and `app.properties` from the mounted file:

```bash
kubectl -n post4 exec app -- printenv LOG_LEVEL
kubectl -n post4 exec app -- cat /etc/app/app.properties
```

```text
info
greeting=hello
color=blue
```

Now change both values in the ConfigMap:

```bash
kubectl -n post4 patch configmap app-config \
  --type merge \
  -p '{"data":{"LOG_LEVEL":"debug","app.properties":"greeting=hello\ncolor=green\n"}}'
```

```text
configmap/app-config patched
```

Checking every five seconds, the mounted file still said `color=blue` for a while, then `color=green`; the delay varies from run to run (about a minute in one run, a few seconds in another). The environment variable never changed: `printenv LOG_LEVEL` still printed `info`. Only after the Pod was deleted and created again from the Pod part of the manifest did it print `debug` (applying the whole file again would also have put `LOG_LEVEL` back to `info` in the ConfigMap). A Pod managed by a Deployment would get the same effect from a rollout.

Next, a Secret with a placeholder value:

```bash
kubectl -n post4 create secret generic db-credentials \
  --from-literal=password=example-not-a-secret
kubectl -n post4 get secret db-credentials -o yaml
```

The output (trimmed to the parts that matter):

```text
apiVersion: v1
data:
  password: ZXhhbXBsZS1ub3QtYS1zZWNyZXQ=
kind: Secret
metadata:
  name: db-credentials
  namespace: post4
type: Opaque
```

That value is base64, and reversing it takes one command, with no key:

```bash
printf 'ZXhhbXBsZS1ub3QtYS1zZWNyZXQ=' | base64 -d
```

```text
example-not-a-secret
```

Anyone who can read the object, or a manifest holding it, can do the same. What protects a Secret is who may read it (post 5) and encryption at rest, not the encoding.

> [!WARNING]
> `example-not-a-secret` is a placeholder. A real value typed into `--from-literal` is part of the command line, so keep real credentials out of commands you share and out of manifests you commit.

## What to Take Away

- ConfigMap: non-confidential settings, kept out of the image; no secrecy, no encryption.
- Mounted ConfigMap files refresh after a delay; environment variables need a Pod restart (for a Deployment, a rollout).
- Secret: a separate object for small sensitive values, referenced by Pods by name.
- Secret values are base64-encoded, not encrypted; etcd stores them unencrypted unless encryption at rest is configured.
- Protect Secrets with encryption at rest, least-privilege RBAC, access only for the containers that need them, and perhaps an external secret store.
- Don't commit Secret manifests, and don't log secret values.
- Whoever can create Pods in a namespace can reach its Secrets.
- Namespaces scope names, and RBAC Roles and Network Policies attach to them; on their own they don't block traffic or access.
- A Kubernetes Namespace groups API objects; a Linux namespace isolates processes. Same word, different things.

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has practice questions on Secrets and Kubernetes hardening, and the [Zero-trust Kubernetes](https://quiz.cswithvarun.com/#/blog/zero-trust-kubernetes) quiz covers keeping Secrets out of etcd. The post behind that quiz, [Zero-Trust Kubernetes](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/), goes further on encrypting Secrets at rest and keeping them out of etcd.

**Next in this series:** [*Kubernetes 101: RBAC and Service Accounts*](/blog/2026/12/09/kubernetes-101-rbac-service-accounts/), on how the API server decides who may do what, and which permissions quietly give away more than they seem to.
