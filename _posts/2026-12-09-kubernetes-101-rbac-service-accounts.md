---
layout: post
title: "Kubernetes 101: RBAC and Service Accounts"
date: 2026-12-09 05:56:00 +0530
tags: [Kubernetes, Kubernetes 101, RBAC, Access Control, Service Accounts]
description: "How the API server decides who may do what: users who aren't Kubernetes objects, Roles and ClusterRoles that only ever allow, bindings that grant them in one namespace or everywhere, the service accounts Pods run as, and the permissions that quietly give away more than they seem to."
excerpt: "How the API server decides who may do what: users who aren't Kubernetes objects, Roles and ClusterRoles that only ever allow, bindings that grant them in one namespace or everywhere, the service accounts Pods run as, and the permissions that quietly give away more than they seem to."
series: kubernetes-101
---

*Previously in this series: [Kubernetes 101: ConfigMaps, Secrets and Namespaces](/blog/2026/12/09/kubernetes-101-configmaps-secrets-namespaces/), on keeping configuration out of images, what a Secret does and doesn't protect, and namespaces as a scope for names and policies.*

Every change in this series, from scaling a Deployment to creating a Secret, was a request to the API server. This last post is about how the API server decides whether to accept it: who is asking, and whether that identity is allowed to do this thing, here.

The answer in most clusters is **RBAC**, role-based access control. It closes the Secrets thread from post 4 too: a Secret is only as private as the list of identities allowed to read it, and some permissions reach Secrets without naming them.

## Every Request: Who, Then Whether, Then Checks

A request to the API passes three stages in order ([Controlling Access to the Kubernetes API](https://kubernetes.io/docs/concepts/security/controlling-access/)):

```text
request
   |
   v
authentication   who is asking?
   |
   v
authorization    may they do this, here?
   |
   v
admission        checks (not for reads)
   |
   v
carried out
```

**Authentication** establishes who is asking. **Authorization** decides whether that identity may perform the action. **Admission control** can then check or adjust the request: admission controllers "act on requests that create, modify, delete, or connect to (proxy) an object", and "do not act on requests that merely read objects."

Authorization starts from no. The [Authorization](https://kubernetes.io/docs/reference/access-authn-authz/authorization/) page puts it plainly: "All parts of an API request must be allowed by some authorization mechanism in order to proceed. In other words: access is denied by default." A refused request gets "an HTTP 403 (Forbidden) status."

Requests are described by **verbs** on **resources** in a namespace. The usual verbs are "get, list, create, update, patch, watch, delete, and deletecollection". A rule in RBAC is exactly that: which verbs, on which resources.

What admission adds after RBAC, such as policies on what an object may contain, is the subject of [Demystifying OPA: Using Open Policy Agent for Policy-as-Code in Kubernetes](/blog/2025/10/15/opa-policy-as-code-kubernetes/).

## Users Aren't Objects; Service Accounts Are

The [Authenticating](https://kubernetes.io/docs/reference/access-authn-authz/authentication/) page says: "All Kubernetes clusters have two categories of users: service accounts managed by Kubernetes, and normal users." The two are handled very differently.

For people: "It is assumed that a cluster-independent service manages normal users", and "Kubernetes does not have objects which represent normal user accounts. Normal users cannot be added to a cluster through an API call."

> [!NOTE]
> There is no `kubectl create user`. People are managed outside the cluster and prove who they are with, for example, a client certificate or an identity provider's token. Kubernetes receives a user name and groups and authorizes those; there is no User object to create.

Service accounts are the other kind. "A service account is a type of non-human account that, in Kubernetes, provides a distinct identity in a Kubernetes cluster" ([Service Accounts](https://kubernetes.io/docs/concepts/security/service-accounts/)). They are ordinary namespaced objects, created through the API, and "Every namespace gets a default ServiceAccount upon creation."

When a service account calls the API, its user name has a fixed form: "system:serviceaccount:(NAMESPACE):(SERVICEACCOUNT)". So `report-reader` in namespace `reports` is `system:serviceaccount:reports:report-reader`. That name is what RBAC sees, and what you use to check its rights.

## Roles and ClusterRoles: Only Allow, Never Deny

A role is a list of permissions. From [Using RBAC Authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/): "An RBAC Role or ClusterRole contains rules that represent a set of permissions. Permissions are purely additive (there are no "deny" rules)."

There are two kinds. "A Role always sets permissions within a particular namespace"; a "ClusterRole, by contrast, is a non-namespaced resource." A ClusterRole can describe cluster-scoped things like nodes, or be a reusable set of rules for any namespace.

The documentation's example Role grants read access to Pods in one namespace:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: default
  name: pod-reader
rules:
- apiGroups: [""] # "" indicates the core API group
  resources: ["pods"]
  verbs: ["get", "watch", "list"]
```

> [!WARNING]
> RBAC has no deny. A request to "add a deny rule for Secrets" can't be met in RBAC. To keep someone away from Secrets, make sure none of their roles allows it; removing an allow is the only way to take access away.

## Bindings: Who Gets a Role, and Where

A role on its own grants nothing. "A role binding grants the permissions defined in a role to a user or set of users. It holds a list of subjects (users, groups, or service accounts), and a reference to the role being granted. A RoleBinding grants permissions within a specific namespace whereas a ClusterRoleBinding grants that access cluster-wide."

The two can be mixed: "a RoleBinding can reference a ClusterRole and bind that ClusterRole to the namespace of the RoleBinding." That lets a team define one ClusterRole, such as "read Pods", and grant it namespace by namespace.

| Role | Bound with | Applies in |
| --- | --- | --- |
| Role | RoleBinding | The binding's namespace |
| ClusterRole | RoleBinding | The binding's namespace only |
| ClusterRole | ClusterRoleBinding | Every namespace, and cluster-scoped resources |

So a ClusterRole doesn't always mean cluster-wide access. Where access applies depends on the binding, not the role: a ClusterRole bound with a RoleBinding applies only in that binding's namespace.

A binding's role is fixed once created: "If you try to change a binding's roleRef, you get a validation error." To grant a different role, "you need to remove the binding object and create a replacement."

## Service Accounts and Pods

Every Pod runs as some service account. "If you deploy a Pod in a namespace, and you don't manually assign a ServiceAccount to the Pod, Kubernetes assigns the default ServiceAccount for that namespace to the Pod" ([Service Accounts](https://kubernetes.io/docs/concepts/security/service-accounts/)).

That `default` account starts out with almost nothing: "The default service accounts in each namespace get no permissions by default other than the default API discovery permissions that Kubernetes grants to all authenticated principals if role-based access control (RBAC) is enabled."

By default, Kubernetes also gives the Pod a short-lived, automatically rotating token for its account, mounted as a projected volume, so code in the Pod can call the API as that account. A Pod that never calls the API doesn't need it. To stop it, "set the automountServiceAccountToken field in your Pod specification to false."

The [RBAC Good Practices](https://kubernetes.io/docs/concepts/security/rbac-good-practices/) page says the same as a rule: "Avoid the default auto-mounting of service account tokens by setting automountServiceAccountToken: false." Together they give a simple pattern:

- A workload that calls the API gets its own ServiceAccount, with only the rights it needs.
- A workload that doesn't call the API gets no token.

> [!IMPORTANT]
> Granting an app's permissions to `default` is a common shortcut. Rights granted to `default` go to every Pod in the namespace that doesn't name another account. Create a dedicated ServiceAccount and bind the role to that.

## Permissions That Give More Than They Seem

Some permissions reach further than their names suggest. The RBAC Good Practices page lists them; a few matter from the first day.

- **Prefer namespaced grants.** "Use RoleBindings as opposed to ClusterRoleBindings to give users rights only within a specific namespace."
- **Avoid wildcards.** "Avoid providing wildcard permissions when possible, especially to all resources." A wildcard also covers "all object types which are created in the future", things nobody has reviewed yet.
- **Keep `cluster-admin` for when it is needed.** "Administrators should not use cluster-admin accounts except where specifically needed."
- **`list` on Secrets is not just names.** "list and watch access also effectively allow for users to reveal the Secret contents." A role that grants `list` on Secrets "to see what exists" grants their contents too.
- **Creating workloads reaches Secrets and service accounts.** Permission to create workloads "implicitly grants access to many other resources in that namespace, such as Secrets, ConfigMaps, and PersistentVolumes that can be mounted in Pods." And "since Pods can run as any ServiceAccount, granting permission to create workloads also implicitly grants the API access levels of any service account in that namespace." Permission to create Pods, directly or through a Deployment, reaches every Secret and service account in that namespace. Grant it only in namespaces whose contents the person may use.
- **Review regularly.** "It is vital to periodically review the Kubernetes RBAC settings for redundant entries and possible privilege escalations."

One guard is built in: "The RBAC API prevents users from escalating privileges by editing roles or role bindings." Someone who can edit roles can't simply write themselves more access than they already hold.

The same least-privilege thinking on another platform is in [AWS IAM 101: Least Privilege in Practice](/blog/2026/12/08/aws-iam-101-least-privilege/).

## Try It: A Read-Only Service Account

A worked case: a reporting job needs to list Pods in its own namespace and nothing else. Three objects do it: a ServiceAccount, a Role allowing `get`, `list` and `watch` on Pods, and a RoleBinding that gives the Role to the account. The namespace here is `post5`, from a local kind cluster used for this post.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: report-reader
  namespace: post5
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: post5
rules:
- apiGroups: [""]
  resources: ["pods"]
  verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: report-reader-pods
  namespace: post5
subjects:
- kind: ServiceAccount
  name: report-reader
  namespace: post5
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

`kubectl auth can-i` asks the authorization layer whether an action is allowed, and an administrator can add `--as` to ask on another identity's behalf. Each answer below is from the local kind cluster:

```bash
SA=system:serviceaccount:post5:report-reader
kubectl auth can-i list pods -n post5 --as $SA
kubectl auth can-i list pods -n default --as $SA
kubectl auth can-i get secrets -n post5 --as $SA
kubectl auth can-i delete pods -n post5 --as $SA
```

```text
yes
no
no
no
```

The account may list Pods in `post5`. It may not in `default`, because the RoleBinding is namespaced. It may not read Secrets or delete Pods, because nothing allows it. A real request it isn't allowed to make is refused with 403 Forbidden; for `kubectl -n post5 get secrets --as $SA`, kubectl prints the reason:

```text
Error from server (Forbidden): secrets is forbidden: User "system:serviceaccount:post5:report-reader" cannot list resource "secrets" in API group "" in the namespace "post5"
```

Next, which account does a Pod get when its spec names none? A server-side dry run (`--dry-run=server`) sends a Pod through the API server's checks without creating it. For a Pod spec without `serviceAccountName`, the account and volume that came back were:

```text
default
kube-api-access-tb8tf
```

The second line is the projected volume that holds the account's token (its suffix is random). The same Pod with `serviceAccountName: report-reader` and `automountServiceAccountToken: false` came back with `report-reader` and no volume at all.

Finally, the binding's role really is fixed. Trying to point the RoleBinding at the built-in `view` ClusterRole gave:

```text
The RoleBinding "report-reader-pods" is invalid: roleRef: Invalid value: {"APIGroup":"rbac.authorization.k8s.io","Kind":"ClusterRole","Name":"view"}: field is immutable
```

## What to Take Away

- Every API request is authenticated, then authorized, then (unless it only reads) admitted; anything not allowed is denied.
- People are not Kubernetes objects; service accounts are, one `default` per namespace.
- RBAC only allows. To take access away, remove the allow.
- The binding decides where a role applies: a ClusterRole bound by a RoleBinding stays in that namespace.
- Give each workload that calls the API its own ServiceAccount, and turn off the token for workloads that don't.
- `list` or `watch` on Secrets reveals their contents, and creating Pods reaches every Secret and service account in the namespace.

Where service account tokens go next, outside the cluster and into cloud APIs, is covered in [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](/blog/2026/11/28/non-human-identities-securing-machine-sprawl/). Workload identity, network policy and admission guardrails together are in [Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/).

**Go deeper** (part of a paid plan): the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic covers RBAC as a general model, and the [Policy as code with OPA](https://quiz.cswithvarun.com/#/blog/opa-policy-as-code) and [Non-human identities](https://quiz.cswithvarun.com/#/blog/non-human-identities) quizzes go further into admission policy and workload identity.

**Next:** this is the last post in Kubernetes 101. The series box above lists all five posts, to go back over any of them.
