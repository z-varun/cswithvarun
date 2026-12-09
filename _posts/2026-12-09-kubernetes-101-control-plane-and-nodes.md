---
layout: post
title: "Kubernetes 101: What Kubernetes Does, the Control Plane and Nodes"
date: 2026-12-09 05:16:00 +0530
tags: [Kubernetes, Kubernetes 101, Containers, Cloud Native, Fundamentals]
description: "What Kubernetes is for and what it leaves to you, how a cluster splits into a control plane and worker nodes, what each component does, and the idea that runs through all of it: you declare a desired state and controllers keep working to reach it."
excerpt: "What Kubernetes is for and what it leaves to you, how a cluster splits into a control plane and worker nodes, what each component does, and the idea that runs through all of it: you declare a desired state and controllers keep working to reach it."
series: kubernetes-101
---

*This is the first post in Kubernetes 101, a five-part series for students and developers who are new to Kubernetes. It starts with what a cluster is made of; later posts cover Pods and Deployments, Services and networking, ConfigMaps, Secrets and namespaces, and RBAC.*

Running one container on one machine is simple. Running dozens of copies across many machines, replacing the ones that crash, and moving work off a machine that fails is not, and doing it by hand doesn't scale. Kubernetes exists to take over that work.

This post explains what Kubernetes does and what it leaves to other tools, names the parts of a cluster and what each one is responsible for, and introduces the idea behind all of them: you describe the state you want, and a set of independent control loops keeps working to make it true. It ends with a small local cluster, where you can watch each part do its job.

## What Kubernetes Is For

The [Kubernetes overview](https://kubernetes.io/docs/concepts/overview/) defines it as "a portable, extensible, open source platform for managing containerized workloads and services that facilitate both declarative configuration and automation."

The same page names the problem it solves. In production, "if a container goes down, another container needs to start. Wouldn't it be easier if this behavior was handled by a system?" That system is Kubernetes, and the docs list self-healing among what it provides: "Kubernetes restarts containers that fail, replaces containers, kills containers that don't respond to your user-defined health check, and doesn't advertise them to clients until they are ready to serve."

It helps just as much to know what Kubernetes is not. The overview says it "is not a traditional, all-inclusive PaaS (Platform as a Service) system", and that it "Does not deploy source code and does not build your application." Kubernetes runs container images that something else has built. Building, testing and deciding when to ship are a CI/CD pipeline's job; Kubernetes takes over once an image and a description of how to run it exist.

Kubernetes doesn't run containers itself, either. On each node a **container runtime** runs them, and Kubernetes tells it what to run. The [cluster architecture page](https://kubernetes.io/docs/concepts/architecture/) says "Kubernetes supports container runtimes such as containerd, CRI-O, and any other implementation of the Kubernetes CRI (Container Runtime Interface)."

## A Cluster: One Control Plane, Many Nodes

The architecture page describes the whole shape in two sentences: "A Kubernetes cluster consists of a control plane plus a set of worker machines, called nodes, that run containerized applications. Every cluster needs at least one worker node in order to run Pods."

A **node** "may be a virtual or physical machine, depending on the cluster" ([Nodes](https://kubernetes.io/docs/concepts/architecture/nodes/)). A **Pod** is the unit Kubernetes runs, one or more containers together; post 2 covers it in detail.

"The control plane manages the worker nodes and the Pods in the cluster." It is not one server. The control plane is a set of components. A small test cluster may run them all on one machine; in production, the architecture page says, the control plane "usually runs across multiple computers", along with multiple nodes, "providing fault-tolerance and high availability".

```text
+-------------------- control plane --------------------+
|                                                       |
|  scheduler   controller-manager   (cloud-controller-  |
|      \               |              manager, if any)  |
|       \              |              /                 |
|        +-------- API server ------+                   |
|                      |                                |
|                    etcd                               |
+----------------------|--------------------------------+
                       |
          +------------+------------+
          |                         |
+------- node 1 -------+  +------- node 2 -------+
| kubelet   kube-proxy |  | kubelet   kube-proxy |
| container runtime    |  | container runtime    |
| [Pod] [Pod]          |  | [Pod] [Pod] [Pod]    |
+----------------------+  +----------------------+
```

Apart from the API server's own link to etcd, every line between components in the diagram meets at the API server. The next section shows why.

## The Control Plane, Piece by Piece

**kube-apiserver.** "The API server is the front end for the Kubernetes control plane." [The Kubernetes API](https://kubernetes.io/docs/concepts/overview/kubernetes-api/) page explains why it sits in the middle of the diagram: "Users, the different parts of your cluster, and external components all communicate with one another through the API server." `kubectl` talks only to the API server; the [objects page](https://kubernetes.io/docs/concepts/overview/working-with-objects/) notes that when you use kubectl, "the CLI makes the necessary Kubernetes API calls for you." Nodes learn what to run from the API server too.

**etcd.** "Consistent and highly-available key value store used as Kubernetes' backing store for all cluster data." Every object you create ends up here, and the architecture page tells you to have a backup plan for it. Post 4 comes back to etcd, because Secrets are stored there.

**kube-scheduler.** It "watches for newly created Pods with no assigned node, and selects a node for them to run on." The [scheduler page](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) describes two steps. Filtering keeps the nodes that can take the Pod, called **feasible nodes**; scoring ranks them, and the Pod goes to the highest. If no node is feasible, "the pod remains unscheduled until the scheduler is able to place it." The scheduler only decides. It "notifies the API server about this decision in a process called binding", and the kubelet on that node starts the Pod.

**kube-controller-manager.** It runs the built-in **controllers**. The architecture page gives examples: the Node controller, "Responsible for noticing and responding when nodes go down", the Job controller, the EndpointSlice controller and the ServiceAccount controller. "Logically, each controller is a separate process, but to reduce complexity, they are all compiled into a single binary and run in a single process."

**cloud-controller-manager.** It links the cluster to a cloud provider's API, for things like load balancers. It only exists where there is a cloud: "If you are running Kubernetes on your own premises, or in a learning environment inside your own PC, the cluster does not have a cloud controller manager." A laptop cluster without one is not missing anything.

## What Runs on Every Node

**kubelet.** "An agent that runs on each node in the cluster. It makes sure that containers are running in a Pod." It takes the Pods assigned to its node and has the container runtime start them. It also "doesn't manage containers which were not created by Kubernetes": a container started some other way on a node is not its concern.

**kube-proxy** (optional). It "maintains network rules on nodes" so that traffic for a Service reaches the right Pods. The architecture page notes that some network plugins implement this themselves, and then "the node does not need to run kube-proxy." Post 3 explains Services and what those rules do.

**Container runtime.** It is "responsible for managing the execution and lifecycle of containers within the Kubernetes environment."

Some cluster features are **add-ons** rather than core components. The most important is cluster DNS, listed in [Kubernetes Components](https://kubernetes.io/docs/concepts/overview/components/) as an add-on "For cluster-wide DNS resolution". Post 3 uses it.

## Desired State and Control Loops

Everything you create in Kubernetes is an **object**, and the objects page calls an object "a "record of intent"--once you create the object, the Kubernetes system will constantly work to ensure that the object exists."

Most objects have two parts. The **spec** is yours: you set it to describe "its desired state". The **status** is the cluster's: "The status describes the current state of the object, supplied and updated by the Kubernetes system and its components."

Closing the gap between the two is the job of [controllers](https://kubernetes.io/docs/concepts/architecture/controller/): "In Kubernetes, controllers are control loops that watch the state of your cluster, then make or request changes where needed." The docs compare one to a thermostat. You set the temperature (desired state), the room has a temperature (current state), and the thermostat switches equipment on or off to bring them closer.

Controllers usually act through the API server rather than doing the work themselves. The Job controller "does not run any Pods or containers itself. Instead, the Job controller tells the API server to create or remove Pods." Other components see the new Pods and act on them.

The overview contrasts this with a workflow of "first do A, then B, then C". Instead, Kubernetes "comprises a set of independent, composable control processes that continuously drive the current state towards the provided desired state."

> [!NOTE]
> `kubectl apply` doesn't run containers. It stores the desired state through the API server and returns. The controllers, the scheduler and the kubelets then work, each on its own, to make that state true, and they keep doing so afterwards: if a Pod disappears an hour later, it is replaced without anyone running `kubectl` again.

## A Manifest Is a Request

You usually describe an object in a **manifest**. "By convention, manifests are YAML (you could also use JSON format)." This one asks for three copies of an nginx container:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: post1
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
      - name: nginx
        image: nginx:stable
        ports:
        - containerPort: 80
```

The objects page lists four fields every manifest needs: `apiVersion` ("Which version of the Kubernetes API you're using to create this object"), `kind` ("What kind of object you want to create"), `metadata` (its name, and here its namespace) and `spec` ("What state you desire for the object"). Here `spec.replicas: 3` is the desired state; the `template` describes each Pod. Post 2 explains what a Deployment creates and why.

## Try It: Watch the Parts Work

The output below is from a local [kind](https://kind.sigs.k8s.io/) cluster, "a tool for running local Kubernetes clusters using Docker container "nodes"", with `kubectl` pointed at that cluster's own kubeconfig file. Names, ages, IP addresses and version numbers differ on every cluster; yours will not match.

This cluster has a single node, which runs both the control plane and the workloads. The architecture page allows for that: "In smaller or development clusters, control plane components and user workloads might run on the same nodes."

```text
$ kubectl get nodes
NAME                       STATUS   ROLES           AGE    VERSION
k8s101-lab-control-plane   Ready    control-plane   5m7s   v1.37.0
```

kind "bootstraps each "node" with kubeadm", and the architecture page notes that tools like kubeadm commonly run the control plane components as static Pods, "managed by the kubelet". So they show up as Pods in the `kube-system` namespace:

```text
$ kubectl get pods -n kube-system
NAME                                               READY   STATUS    RESTARTS   AGE
coredns-559f6c778d-gxstp                           1/1     Running   0          4m58s
coredns-559f6c778d-jn72f                           1/1     Running   0          4m58s
etcd-k8s101-lab-control-plane                      1/1     Running   0          5m5s
kindnet-h62n9                                      1/1     Running   0          4m58s
kube-apiserver-k8s101-lab-control-plane            1/1     Running   0          5m5s
kube-controller-manager-k8s101-lab-control-plane   1/1     Running   0          5m6s
kube-proxy-7tkvx                                   1/1     Running   0          4m58s
kube-scheduler-k8s101-lab-control-plane            1/1     Running   0          5m6s
```

The API server, etcd, the scheduler and the controller manager are all there, plus kube-proxy, the DNS add-on (`coredns`) and `kindnet`, the "simple networking implementation" that [kind ships with](https://kind.sigs.k8s.io/docs/user/configuration/). There is no cloud-controller-manager, as expected on a laptop.

Apply the manifest above (after `kubectl create namespace post1`), then delete one of its Pods and look at the events the components recorded for its replacement:

```text
$ kubectl apply -f web.yaml
deployment.apps/web created
$ kubectl -n post1 delete pod web-6cbdc5c6-h4kvv
pod "web-6cbdc5c6-h4kvv" deleted from post1 namespace
$ kubectl -n post1 get events \
    --field-selector involvedObject.name=web-6cbdc5c6-7scqg \
    -o custom-columns=REASON:.reason,\
FROM:.source.component,MESSAGE:.message
REASON      FROM                MESSAGE
Scheduled   default-scheduler   Successfully assigned post1/web-6cbdc5c6-7scqg to k8s101-lab-control-plane
Pulled      kubelet             Container image "nginx:stable" already present on machine and can be accessed by the pod
Created     kubelet             Container created
Started     kubelet             Container started
$ kubectl -n post1 get deploy web
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    3/3     3            3           55s
```

Read the `FROM` column. Before these events, a controller (the ReplicaSet controller, which records its `Created pod` event on the ReplicaSet rather than on the Pod) noticed that two Pods were running where three were wanted, and asked the API server for a new one. The scheduler assigned it to a node. The kubelet on that node had the runtime start the container. Nobody ran `kubectl apply` again, and no component gave another an order: each one watched the API server and reported back to it. `3/3` is the status catching up with the spec.

Now ask for a Pod no node can hold: `big.yaml` describes a single Pod named `too-big` whose container requests 1000 GiB of memory (`resources.requests.memory: 1000Gi`).

```text
$ kubectl apply -f big.yaml
pod/too-big created
$ kubectl -n post1 get pod too-big
NAME      READY   STATUS    RESTARTS   AGE
too-big   0/1     Pending   0          3s
$ kubectl -n post1 get events \
    --field-selector involvedObject.name=too-big \
    -o custom-columns=REASON:.reason,\
FROM:.source.component,MESSAGE:.message
REASON             FROM                MESSAGE
FailedScheduling   default-scheduler   0/1 nodes are available: 1 Insufficient memory. preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
```

The Pod is stored, but filtering left no feasible node, so it stays `Pending`. Nothing is wrong with the kubelet: no kubelet was ever asked to run it. The fix is a smaller request or more capacity. Clean up with `kubectl delete namespace post1`.

> [!WARNING]
> Every change to a cluster goes through the API server, so who may call it, and what each caller may do, decides who controls the workloads. Post 5 covers authentication and RBAC.

## What to Take Away

- Kubernetes runs and keeps running containers that something else built; it doesn't build or ship your code, and a container runtime on each node does the actual running.
- A cluster is a control plane (API server, etcd, scheduler, controller manager, and a cloud controller manager only on a cloud) plus nodes (kubelet, kube-proxy, container runtime).
- Everything talks through the API server, `kubectl` included. Cluster state lives in etcd.
- The scheduler only picks a node; the kubelet starts the Pod. A Pod no node can fit stays Pending.
- You declare a desired state in an object's spec; controllers keep moving the status toward it, again and again, not once.

**Go deeper** (part of a paid plan): the topic [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) on the quiz site, which includes Kubernetes questions. For what runs on a node from a defender's point of view, see [Cloud Runtime Security with eBPF](/blog/2026/12/01/cloud-runtime-security-ebpf-and-attack-paths/).

**Next in this series:** [*Kubernetes 101: Pods, Deployments and ReplicaSets*](/blog/2026/12/09/kubernetes-101-pods-deployments-replicasets/), on why Kubernetes runs Pods rather than bare containers, and how a Deployment keeps the right number running and rolls out a new version.
