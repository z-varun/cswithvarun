---
layout: post
title: "Kubernetes 101: Services, Ingress and Cluster Networking"
date: 2026-12-09 05:36:00 +0530
tags: [Kubernetes, Kubernetes 101, Networking, Ingress, NetworkPolicy]
description: "How Pods talk to each other in a cluster, why a Service gives changing Pods one stable name and address, the Service types, how cluster DNS finds a Service, and how Ingress or Gateway brings outside HTTP traffic in. Plus what NetworkPolicy does, and why it needs a plugin that supports it."
excerpt: "How Pods talk to each other in a cluster, why a Service gives changing Pods one stable name and address, the Service types, how cluster DNS finds a Service, and how Ingress or Gateway brings outside HTTP traffic in. Plus what NetworkPolicy does, and why it needs a plugin that supports it."
series: kubernetes-101
---

*Previously in this series: [Kubernetes 101: Pods, Deployments and ReplicaSets](/blog/2026/12/09/kubernetes-101-pods-deployments-replicasets/), on how a Deployment keeps the right number of Pods running and replaces them as needed.*

A Deployment keeps Pods running, but it also keeps replacing them: on a rollout, after a crash, when a node goes away. Every replacement Pod is a new Pod with a new address. Something has to give clients a fixed place to send requests while the Pods behind it come and go.

This post covers how Pods reach each other at all, how a **Service** gives a changing set of Pods one stable name and address, how cluster DNS turns that name into the address, how **Ingress** and **Gateway** bring HTTP traffic in from outside, and how **NetworkPolicy** limits who may talk to whom. The examples come from a local kind cluster.

## The Kubernetes Network Model

The [Services, Load Balancing, and Networking](https://kubernetes.io/docs/concepts/services-networking/) page sets out the model. "Each pod in a cluster gets its own unique cluster-wide IP address." And: "All pods can communicate with all other pods, whether they are on the same node or on different nodes. Pods can communicate with each other directly, without the use of proxies or address translation (NAT)." The page adds one qualifier, "(barring intentional network segmentation)".

Kubernetes defines this model but mostly doesn't build it: "Only a few parts of this model are implemented by Kubernetes itself." The Pod network is managed by a pod network implementation, usually called a **network plugin** or CNI plugin. [Cluster Networking](https://kubernetes.io/docs/concepts/cluster-administration/networking/) adds that clusters "require to allocate non-overlapping IP addresses for Pods, Services and Nodes": three separate ranges. For private ranges and NAT in general, see [Networking 101: IP Addresses, Subnets and NAT](/blog/2026/12/08/networking-101-ip-addresses-subnets-nat/).

> [!NOTE]
> "Pods in different namespaces can't reach each other" is wrong. By default any Pod can open a connection to any other Pod, in any namespace. Namespaces group names; they don't block traffic. Blocking traffic takes a NetworkPolicy, covered below.

## Services: One Stable Address for Changing Pods

The [Service](https://kubernetes.io/docs/concepts/services-networking/service/) page states the problem: "Pods are ephemeral resources (you should not expect that an individual Pod is reliable and durable). Each Pod gets its own IP address", and the set of Pods running an application now could be different a moment later.

The answer: "The Service API, part of Kubernetes, is an abstraction to help you expose groups of Pods over a network." Which Pods belong to a Service is usually decided by a **selector**, a label match. Kubernetes keeps **EndpointSlice** objects listing the Pods currently behind each Service, and a service proxy such as kube-proxy watches them and "programs the data plane to route service traffic to its backends".

A Service has two ports. **`port`** is the one clients use; **`targetPort`** is the one the Pods listen on. The docs' example is a Service on port 80 that sends traffic to TCP port 9376 on Pods labeled `app.kubernetes.io/name: MyApp`. The example below does the same with a Deployment of two small web servers listening on 8080:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: post3
spec:
  replicas: 2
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
        image: busybox:1.37
        command: ["sh", "-c"]
        args:
        - echo "hello from $(hostname)" > /tmp/index.html;
          exec httpd -f -p 8080 -h /tmp
        ports:
        - containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: post3
spec:
  selector:
    app: web
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8080
```

Read it in words: the Service selects every Pod labeled `app: web` in namespace `post3`, clients connect to port 80, and traffic goes on to port 8080 on one of those Pods. There is no `type`, so it is a ClusterIP Service.

On a local kind cluster, after `kubectl apply`, the Service got one address and the EndpointSlice listed the two Pods. The output looked like this (addresses, names and ages differ on every cluster and every run):

```text
$ kubectl -n post3 get svc web
NAME   TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE
web    ClusterIP   10.96.23.189   <none>        80/TCP    4m18s
```

Deleting one Pod shows why clients should never keep a Pod's address. The Deployment replaced it within seconds, at a new address; the Service's address stayed the same, and the EndpointSlice followed the change:

```text
$ kubectl -n post3 get pods -l app=web \
    -o custom-columns=NAME:.metadata.name,IP:.status.podIP
NAME                   IP
web-5bc4b45845-jvqmk   10.244.0.6
web-5bc4b45845-m9tsk   10.244.0.29

$ kubectl -n post3 delete pod web-5bc4b45845-jvqmk

(the same get pods command again)
NAME                   IP
web-5bc4b45845-m9tsk   10.244.0.29
web-5bc4b45845-z4k9t   10.244.0.31

$ kubectl -n post3 get endpointslices \
    -l kubernetes.io/service-name=web
NAME        ADDRESSTYPE   PORTS   ENDPOINTS                 AGE
web-tw8cs   IPv4          8080    10.244.0.29,10.244.0.31   4m18s
```

> [!WARNING]
> Hard-coding a Pod's IP address in a client's configuration works until the first rollout. Clients should use the Service's name: Pod addresses change every time a Pod is replaced.

## Service Types

The Service page lists four types, and notes that for the first three "each level adds to the previous":

| Type | What the docs say it does |
| --- | --- |
| ClusterIP | "Exposes the Service on a cluster-internal IP. Choosing this value makes the Service only reachable from within the cluster. This is the default" |
| NodePort | "Exposes the Service on each Node's IP at a static port" |
| LoadBalancer | "Exposes the Service externally using an external load balancer" |
| ExternalName | Answers with a DNS CNAME record for an outside host name. "No proxying of any kind is set up." |

The LoadBalancer entry goes on: "Kubernetes does not directly offer a load balancing component; you must provide one, or you can integrate your Kubernetes cluster with a cloud provider." A LoadBalancer Service doesn't work on any cluster as is. It needs something outside Kubernetes, usually a cloud provider's integration, to create the load balancer.

In practice: a backend only other Pods call is a ClusterIP Service; a TCP service that must be reachable from outside, on a cloud provider, is a LoadBalancer Service; a name inside the cluster that should point at a database hosted elsewhere is an ExternalName Service.

## Finding a Service by Name: Cluster DNS

[DNS for Services and Pods](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/): "Kubernetes creates DNS records for Services and Pods. You can contact Services with consistent DNS names instead of IP addresses." A Service's full name has the form `<service>.<namespace>.svc.<cluster domain>`.

Namespaces matter in lookups: "DNS queries that don't specify a namespace are limited to the Pod's namespace." The docs' case is a Pod in namespace `test` and a Service `data` in namespace `prod`. A lookup for `data` finds nothing; the Pod "can successfully resolve either data.prod or data.prod.svc.cluster.local."

This works through the Pod's `/etc/resolv.conf`, which the kubelet writes for each Pod, with a list of search domains. Here is the file in a client Pod in `post3` on the kind cluster:

```text
$ kubectl -n post3 exec client -- cat /etc/resolv.conf
search post3.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
```

A short name such as `web` is tried with each search domain in turn, so it becomes `web.post3.svc.cluster.local`. From that Pod, `wget -qO- http://web` reached both web Pods through the Service. Six requests in a row gave:

```text
hello from web-5bc4b45845-z4k9t
hello from web-5bc4b45845-m9tsk
hello from web-5bc4b45845-m9tsk
hello from web-5bc4b45845-z4k9t
hello from web-5bc4b45845-m9tsk
hello from web-5bc4b45845-m9tsk
```

To see the namespace rule without creating anything outside `post3`, the same Pod can look up the `kubernetes` Service, which on this cluster sits in the `default` namespace. BusyBox's `ping` prints the address a name resolved to on its first line, and only that line matters here:

```text
$ kubectl -n post3 exec client -- ping -c1 -W1 kubernetes
ping: bad address 'kubernetes'

$ kubectl -n post3 exec client -- ping -c1 -W1 \
    kubernetes.default
PING kubernetes.default (10.96.0.1): 56 data bytes
```

The short name failed because the search domains only expanded it within `post3` and the bare cluster domain; adding the namespace found it. `cluster.local` is the usual cluster domain in examples, but a cluster can be set up with another, so code should not assume it. For resolvers and search lists in general, see [Networking 101: DNS, From a Name to an Address](/blog/2026/12/08/networking-101-dns-from-name-to-address/).

## From Outside: Ingress and Gateway

A Service of type ClusterIP is reachable only inside the cluster. [Ingress](https://kubernetes.io/docs/concepts/services-networking/ingress/) is the object most clusters and tutorials use to bring web traffic in: "Ingress exposes HTTP and HTTPS routes from outside the cluster to services within the cluster. Traffic routing is controlled by rules defined on the Ingress resource." The rules route by host name and path to Services.

```text
 Client outside the cluster
          |
          v
 Ingress controller   (reads the Ingress rules)
          |   host web.example.com, path /
          v
 Service "web"        (stable name and address)
       /     \
      v       v
   Pod A     Pod B    (on any node)
```

An Ingress is only a set of rules. "You must have an Ingress controller to satisfy an Ingress. Only creating an Ingress resource has no effect." The kind cluster shows this: it has no controller installed and no IngressClass, and an Ingress for `web.example.com` was accepted but never got an address:

```text
$ kubectl get ingressclass
No resources found

$ kubectl -n post3 get ingress web
NAME   CLASS    HOSTS             ADDRESS   PORTS   AGE
web    <none>   web.example.com             80      5s
```

Ingress is also limited to the web: "An Ingress does not expose arbitrary ports or protocols." Other protocols typically use a NodePort or LoadBalancer Service, as the same page says. The same page says an Ingress "may provide load balancing, SSL termination and name-based virtual hosting"; certificates themselves are the subject of Cryptography 101's post on certificates and TLS.

The Ingress page also says "The Kubernetes project recommends using Gateway instead of Ingress." It describes the Ingress API as frozen but generally available, with "no plans to remove Ingress". [Gateway API](https://kubernetes.io/docs/concepts/services-networking/gateway/) "is a family of API kinds that provide dynamic infrastructure provisioning and advanced traffic routing". Where an Ingress is one object, Gateway API splits the job along "organizational roles": a GatewayClass (the kind of gateway, run by a controller), a Gateway (one instance of traffic handling infrastructure, such as a load balancer) and routes such as HTTPRoute that attach to a Gateway. Like Ingress, it needs a controller that implements it.

> [!NOTE]
> Ingress is not a kind of Service. A Service gives Pods a stable address inside the cluster. Ingress (or Gateway) sits in front of Services and routes outside HTTP requests to them by host name and path.

## Who May Talk to Whom: NetworkPolicy

"NetworkPolicy is a built-in Kubernetes API that allows you to control traffic between pods, or between pods and the outside world." The defaults, from [Network Policies](https://kubernetes.io/docs/concepts/services-networking/network-policies/): "By default, a pod is non-isolated for ingress; all inbound connections are allowed", and the same holds for egress. Once a policy selects a Pod for a direction, only connections some policy allows get through in that direction, and the allow lists "combine additively".

On the kind cluster, one policy selecting the `web` Pods for ingress, with no allow list, cut the client off:

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: web-deny-ingress
  namespace: post3
spec:
  podSelector:
    matchLabels:
      app: web
  policyTypes:
  - Ingress
```

```text
$ kubectl -n post3 exec client -- wget -qO- -T 3 http://web
wget: download timed out
```

A second policy allowed TCP port 8080 from Pods labeled `role: client`. The request still timed out until the client Pod got that label (`kubectl -n post3 label pod client role=client`); then it answered again. The two policies added up: the first isolated the Pods, the second opened one path. The rule names 8080, the port on the Pods, and the request through the Service's port 80 got through.

That result depends on the network plugin. "Creating a NetworkPolicy resource without a controller that implements it will have no effect." This kind cluster's plugin enforced the policy. On a cluster whose plugin doesn't, the same policy is accepted and does nothing, so after applying one, test that the traffic it should block is really blocked. Rolling out default deny across a cluster, and policies based on workload identity or HTTP details, are covered in [Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/).

## Try It

On a throwaway local cluster (never one that matters), with `KUBECONFIG` pointing at it:

- Apply the Deployment and Service above in a namespace of your own, and run a client Pod in it:

  ```bash
  kubectl -n post3 run client --image=busybox:1.37 \
    --restart=Never --command -- sleep 3600
  ```

- Call `http://web` from the client a few times, delete one web Pod, and call it again. Compare `kubectl get pods -o wide` and `kubectl get svc` before and after.
- Look up a Service in another namespace by its short name and with the namespace added.
- Apply the deny policy, check that the request fails, then delete the namespace to clean up.

## What to Take Away

- Every Pod gets its own cluster-wide address, and by default any Pod can reach any other, across namespaces.
- A Service gives a changing set of Pods, chosen by a selector, one stable name and address. Clients use the name, never a Pod's address.
- `port` is what clients use; `targetPort` is what the Pods listen on.
- ClusterIP is the default and internal only; a LoadBalancer Service needs something outside Kubernetes to create the load balancer.
- A short DNS name only finds Services in the Pod's own namespace; add the namespace for others.
- An Ingress or a Gateway does nothing without a controller. The Kubernetes docs recommend Gateway; Ingress is still widely used.
- A NetworkPolicy is enforced by the network plugin, and does nothing on a plugin that doesn't support it. Test it.

**Go deeper** (part of a paid plan): the story [A request through a load balancer](https://quiz.cswithvarun.com/#/story/load-balancer-request) follows how a load balancer spreads requests, and the [Zero-trust Kubernetes](https://quiz.cswithvarun.com/#/blog/zero-trust-kubernetes) quiz covers network policy and identity in more depth. For ports and protocols, see [Networking 101: TCP, UDP and Ports](/blog/2026/12/08/networking-101-tcp-udp-ports/).

**Next in this series:** [*Kubernetes 101: ConfigMaps, Secrets and Namespaces*](/blog/2026/12/09/kubernetes-101-configmaps-secrets-namespaces/), on how Pods get their configuration and credentials, and what a Namespace really separates.
