---
layout: post
title: "Kubernetes 101: Pods, Deployments and ReplicaSets"
date: 2026-12-09 05:26:00 +0530
tags: [Kubernetes, Kubernetes 101, Pods, Deployments, Containers]
description: "Why Kubernetes runs Pods rather than bare containers, why Pods are disposable, and how a Deployment uses ReplicaSets to keep the right number running, roll out a new version a few Pods at a time, and roll back."
excerpt: "Why Kubernetes runs Pods rather than bare containers, why Pods are disposable, and how a Deployment uses ReplicaSets to keep the right number running, roll out a new version a few Pods at a time, and roll back."
series: kubernetes-101
---

*Previously in this series: [Kubernetes 101: What Kubernetes Does, the Control Plane and Nodes](/blog/2026/12/09/kubernetes-101-control-plane-and-nodes/), on the parts of a cluster and the idea that you declare a desired state and controllers work to reach it.*

That idea gets concrete here. An application doesn't run in Kubernetes as a bare container. It runs in a **Pod**, and Pods are usually created and replaced by controllers rather than by hand.

This post covers what a Pod is, why it is treated as disposable, and how a **Deployment** uses **ReplicaSets** to keep the right number of Pods running, change them a few at a time, and go back to an earlier version.

## A Pod Is the Smallest Unit

The [Pods](https://kubernetes.io/docs/concepts/workloads/pods/) page of the Kubernetes documentation: "Pods are the smallest deployable units of computing that you can create and manage in Kubernetes. A Pod (as in a pod of whales or pea pod) is a group of one or more containers, with shared storage and network resources, and a specification for how to run the containers."

So a Pod is not a container. It wraps one or more containers that always run together on the same node and share one IP address. Most Pods hold a single container: "The "one-container-per-Pod" model is the most common Kubernetes use case" (same page).

The containers in one Pod share a network. The same page: "Every container in a Pod shares the network namespace, including the IP address and network ports." Inside the Pod, they "can communicate with one another using localhost."

That sharing is the reason to put two containers in one Pod, and also the reason not to. The page says "Each Pod is meant to run a single instance of a given application." Put containers in one Pod only if they must share a lifecycle and a network address. Things that scale separately, such as a web app and its database, belong in separate Pods.

## Pods Are Disposable

The Pods page again: "You'll rarely create individual Pods directly in Kubernetes—even singleton Pods. This is because Pods are designed as relatively ephemeral, disposable entities."

The [Pod Lifecycle](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) page explains what disposable means. "Pods are only scheduled once in their lifetime", and "A given Pod (as defined by a UID) is never "rescheduled" to a different node; instead, that Pod can be replaced by a new, near-identical Pod". When a node is lost, so are its Pods: "If a Node dies, the Pods running on (or scheduled to run on) that node are marked for deletion."

A Pod never moves. When its node fails, the Pod is lost. If a controller such as a Deployment owns it, the controller creates a new Pod, with a new name and IP address, which the scheduler may place on another node. A Pod that nothing owns is simply gone.

> [!NOTE]
> A container restarting is a different event. The kubelet on the node can restart a failed container inside the same Pod, according to the Pod's `restartPolicy` (Pod Lifecycle page). The Pod keeps its name and address; only the container starts again.

## ReplicaSets Keep the Count

The [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/) page: "A ReplicaSet's purpose is to maintain a stable set of replica Pods running at any given time."

A ReplicaSet has three parts, in the page's words: "a selector that specifies how to identify Pods it can acquire, a number of replicas indicating how many Pods it should be maintaining, and a pod template specifying the data of new Pods". If too few Pods match, it creates more from the template; if too many, it removes some. Each Pod records its owner: "A ReplicaSet is linked to its Pods via the Pods' metadata.ownerReferences field" (same page).

The selector works on **labels**. [Labels and Selectors](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/): "Labels are key/value pairs that are attached to objects such as Pods." Many objects can carry the same label: "Unlike names and UIDs, labels do not provide uniqueness." A selector such as `app=web` therefore picks out a group, not one object.

ReplicaSets are rarely written by hand. The ReplicaSet page: "we recommend using Deployments instead of directly using ReplicaSets, unless you require custom update orchestration or don't require updates at all."

## Deployments Manage ReplicaSets

The [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/) page: "A Deployment provides declarative updates for Pods and ReplicaSets. You describe a desired state in a Deployment, and the Deployment Controller changes the actual state to the desired state at a controlled rate."

That makes a chain of three objects:

```text
Deployment  web
  └─ ReplicaSet  web-<hash>
       ├─ Pod  web-<hash>-<suffix>
       ├─ Pod  web-<hash>-<suffix>
       └─ Pod  web-<hash>-<suffix>
```

The names show the chain. The same page: "the name of the ReplicaSet is always formatted as [DEPLOYMENT-NAME]-[HASH]", and "The HASH string is the same as the pod-template-hash label on the ReplicaSet." Each Pod's name adds one more random suffix.

The Deployment owns its ReplicaSets, and the page is direct about it: "Do not manage ReplicaSets owned by a Deployment." To change the image, change the Deployment. It creates a new ReplicaSet for the new Pod template and scales the old one down; edits made directly to a ReplicaSet it owns are not how a rollout is driven. A ReplicaSet doesn't even update the Pods it already has when its own template changes: "it will not make any effort to make existing Pods match a new, different pod template" (ReplicaSet page).

Selectors need care too. The Deployments page: "Do not overlap labels or selectors with other controllers (including other Deployments and StatefulSets). Kubernetes doesn't stop you from overlapping".

## Rolling Out and Rolling Back

A Deployment changes its Pods only when their template changes. The Deployments page: "A Deployment's rollout is triggered if and only if the Deployment's Pod template (that is, .spec.template) is changed, for example if the labels or container images of the template are updated." The next sentence: "Other updates, such as scaling the Deployment, do not trigger a rollout."

Scaling changes only the count. A rollout happens when the Pod template changes, such as a new image.

With the default `RollingUpdate` strategy, the Deployment scales the new ReplicaSet up and the old one down in steps: "Deployment ensures that only a certain number of Pods are down while they are being updated" (same page). Two settings control the pace: `maxUnavailable`, how many Pods may be unavailable during the update, and `maxSurge`, how many may be created above the desired number.

Each rollout is recorded as a **revision**, and a Deployment can go back to an earlier one. Only the template goes back. The Deployments page: "when you roll back to an earlier revision, only the Deployment's Pod template part is rolled back." A rollback restores the old image, not the old replica count.

| Change to the Deployment | New rollout? | What happens to the ReplicaSets |
| --- | --- | --- |
| Scale from 3 to 5 replicas | No | The current one grows to 5 |
| New container image | Yes | A new one grows, the old one shrinks to 0 |
| Roll back | Yes | The earlier template comes back; the count stays |

Deployments are one of several workload kinds; the [Workload Management](https://kubernetes.io/docs/concepts/workloads/) page lists the others. A **StatefulSet** runs Pods that "do track state somehow". A **DaemonSet** "defines Pods that provide facilities that are local to nodes". A **Job** defines "a task that runs to completion, just once".

## Try It: Watching the Chain

The output below comes from a local, single-node [kind](https://kind.sigs.k8s.io/) cluster, with every command run in a namespace of its own (`-n post2`, left out below). The random suffixes, IP addresses and ages are generated by the cluster and will differ on yours, and the hashes may too.

A three-replica Deployment named `web`, using the official `nginx` image:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: web
        image: nginx:stable-alpine
        ports:
        - containerPort: 80
```

After `kubectl apply -f web.yaml`, the three objects appear:

```text
$ kubectl get deployments
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    3/3     3            3           18s
$ kubectl get rs
NAME             DESIRED   CURRENT   READY   AGE
web-55fbf6bc44   3         3         3       18s
$ kubectl get pods --show-labels
NAME                   READY   STATUS    RESTARTS   AGE   LABELS
web-55fbf6bc44-l42g5   1/1     Running   0          18s   app=web,pod-template-hash=55fbf6bc44
web-55fbf6bc44-l94lj   1/1     Running   0          18s   app=web,pod-template-hash=55fbf6bc44
web-55fbf6bc44-pw6vq   1/1     Running   0          18s   app=web,pod-template-hash=55fbf6bc44
```

`READY` reads as ready over desired. The ReplicaSet is `web` plus a hash, each Pod adds a suffix, and the hash also appears as the `pod-template-hash` label. Each Pod's `ownerReferences` names the ReplicaSet, and the ReplicaSet's names the Deployment.

**A Pod is replaced, not repaired.** Deleting one Pod:

```text
$ kubectl delete pod web-55fbf6bc44-l42g5
pod "web-55fbf6bc44-l42g5" deleted from post2 namespace
$ kubectl get pods -o wide
NAME                   READY   STATUS    RESTARTS   AGE   IP            NODE                       NOMINATED NODE   READINESS GATES
web-55fbf6bc44-hhdsf   1/1     Running   0          1s    10.244.0.14   k8s101-lab-control-plane   <none>           <none>
web-55fbf6bc44-l94lj   1/1     Running   0          26s   10.244.0.9    k8s101-lab-control-plane   <none>           <none>
web-55fbf6bc44-pw6vq   1/1     Running   0          26s   10.244.0.8    k8s101-lab-control-plane   <none>           <none>
```

The ReplicaSet saw two Pods where it wanted three and made a new one, with a new name and a new IP address. Before the delete, the removed Pod had a different address (10.244.0.10 in this run).

**Scaling is not a rollout.** After `kubectl scale deployment/web --replicas=5`:

```text
$ kubectl get rs
NAME             DESIRED   CURRENT   READY   AGE
web-55fbf6bc44   5         5         5       27s
$ kubectl rollout history deployment/web
deployment.apps/web
REVISION  CHANGE-CAUSE
1         <none>
```

The same ReplicaSet grew, and there is still one revision.

**A new image is.** After `kubectl set image deployment/web web=nginx:mainline-alpine` and waiting for `kubectl rollout status` to finish:

```text
$ kubectl get rs
NAME             DESIRED   CURRENT   READY   AGE
web-55fbf6bc44   0         0         0       37s
web-77848b4dc6   5         5         5       10s
$ kubectl rollout history deployment/web
deployment.apps/web
REVISION  CHANGE-CAUSE
1         <none>
2         <none>
```

A second ReplicaSet with a new hash holds all five Pods, and the first was scaled to zero rather than deleted.

**A rollback restores the template, not the count.** Scaling to 4 and then rolling back:

```text
$ kubectl scale deployment/web --replicas=4
deployment.apps/web scaled
$ kubectl rollout undo deployment/web
Warning: resource deployments/web was previously managed with 'kubectl apply'. Rolling back will not update the kubectl.kubernetes.io/last-applied-configuration annotation, which may cause unexpected behavior on future 'kubectl apply' operations. Consider using 'kubectl apply' with your previous configuration file instead.
deployment.apps/web rolled back
$ kubectl get deployment web
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    4/4     4            4           38s
$ kubectl get rs
NAME             DESIRED   CURRENT   READY   AGE
web-55fbf6bc44   4         4         4       39s
web-77848b4dc6   0         0         0       12s
```

The Deployment kept 4 replicas, not the 3 it started with, and its image is `nginx:stable-alpine` again. In this run, the first ReplicaSet (the same hash) took the Pods back, and the rollout history then listed revisions 2 and 3. kubectl's warning is a reminder that `rollout undo` changes the live object, not the YAML file it came from: if the Deployment is managed with `kubectl apply`, the file needs the same change.

Cleaning up is one command, `kubectl delete namespace post2`, which removes the Deployment, its ReplicaSets and their Pods with it.

> [!WARNING]
> Run experiments like these on a throwaway local cluster. Check `kubectl config current-context` before each session: a command meant for a test cluster can just as easily reach a real one.

## What to Take Away

- A Pod wraps one or more containers that share a node, an IP address and a lifecycle. Most Pods hold one container; things that scale separately go in separate Pods.
- A Pod is scheduled once and never moves. If its node fails, a controller replaces it with a new Pod, with a new name and IP address.
- A ReplicaSet keeps a set number of Pods matching its label selector, creating them from its Pod template.
- A Deployment manages ReplicaSets. Change the Deployment, never a ReplicaSet it owns.
- Only a change to the Pod template starts a rollout; scaling does not. A rollback restores the template, not the replica count.

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has practice questions on Kubernetes and containers. To harden the Pods a Deployment creates, see [Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/).

**Next in this series:** [*Kubernetes 101: Services, Ingress and Cluster Networking*](/blog/2026/12/09/kubernetes-101-services-ingress-networking/), on how other Pods and the outside world reach Pods whose names and addresses keep changing.
