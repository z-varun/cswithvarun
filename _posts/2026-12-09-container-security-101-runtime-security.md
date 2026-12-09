---
layout: post
title: "Containers and Docker Security 101: Runtime Security and the Limits of Isolation"
date: 2026-12-09 06:12:00 +0530
tags: [Containers, Containers and Docker Security 101, Docker, Runtime Security, Isolation]
description: "Why a container is a weaker boundary than a virtual machine, the usual causes of a container escape (privileged settings, host mounts and sockets, kernel and runtime flaws), what runtime monitoring watches for, and when to add a sandbox, a VM or a separate host instead."
excerpt: "Why a container is a weaker boundary than a virtual machine, the usual causes of a container escape (privileged settings, host mounts and sockets, kernel and runtime flaws), what runtime monitoring watches for, and when to add a sandbox, a VM or a separate host instead."
series: container-security-101
---

*Previously in this series: [Containers and Docker Security 101: Image Scanning, SBOMs and Signing](/blog/2026/12/09/container-security-101-scanning-sboms-signing/), on what a scan, an SBOM and a signature each answer about an image before it runs.*

The first four posts built up the controls a container gets before and as it starts: a small image, a non-root user, dropped capabilities, seccomp, a read-only root filesystem, and checks on what the image contains and who produced it. This last post is about what happens after the container is running, and about where all of that stops.

It returns to the fact post 1 started with: every container on a host shares one kernel. From there it explains what a container escape is, by its causes rather than by any method, what runtime monitoring looks for, and when a workload needs a stronger boundary than a container gives.

## One Kernel, Many Containers

A virtual machine brings its own kernel; a container doesn't. NIST [SP 800-190](https://doi.org/10.6028/NIST.SP.800-190), the *Application Container Security Guide*, puts the consequence plainly in §3.5.2: "although containers provide strong software-level isolation of resources, the use of a shared kernel invariably results in a larger inter-object attack surface than seen with hypervisors, even for container-specific OSs." Its next sentence: "In other words, the level of isolation provided by container runtimes is not as high as that provided by hypervisors."

So a kernel flaw that a process inside one container can reach is a flaw for every container on that host, and for the host itself.

Seccomp, from post 3, shrinks what a container can ask of the kernel. It doesn't make the kernel a wall. The kernel's own [seccomp documentation](https://docs.kernel.org/userspace-api/seccomp_filter.html) says so: "System call filtering isn't a sandbox. It provides a clearly defined mechanism for minimizing the exposed kernel surface." Kubernetes' page on [Linux kernel security constraints](https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/) lists the same limit among the risks of seccomp: "Attackers can still use allowed syscalls to exploit vulnerabilities".

> [!NOTE]
> Seccomp, capabilities and namespaces each reduce what a containerized process can reach. None of them changes the fact that the kernel answering its system calls is the host's kernel.

## How Containers Escape, Conceptually

MITRE ATT&CK names this technique [Escape to Host (T1611)](https://attack.mitre.org/techniques/T1611/): "Adversaries may break out of a container or virtualized environment to gain access to the underlying host."

The causes fall into a few categories. Each one lines up with a control from earlier in this series:

| Cause | What it undoes | Defense |
| --- | --- | --- |
| A privileged container | Most of the isolation post 3 added | Never `--privileged`; add one capability instead |
| A host directory mounted in | The filesystem boundary | Mount no sensitive host paths |
| The daemon socket mounted in | The line between a container and its manager | Never mount the socket; treat access as root |
| A kernel flaw | The shared kernel's own checks | Patch the host kernel; narrow syscalls |
| A container-runtime flaw | The runtime that sets up isolation | Patch the runtime |

The first three are **configuration**. Docker's `docker container run` [reference](https://docs.docker.com/reference/cli/docker/container/run/) lists what `--privileged` does, starting with "Enables all Linux kernel capabilities" and "Disables the default seccomp profile", and sums it up: "In other words, the container can then do almost everything that the host can do." A mounted host directory gives the container whatever files are in it. The daemon socket gives it the power to manage containers, which is why Docker's [security page](https://docs.docker.com/engine/security/) says "only trusted users should be allowed to control your Docker daemon."

> [!IMPORTANT]
> Many escape routes are settings someone chose: privileged mode, a host mount, the Docker socket. Removing them closes those routes without waiting for any patch.

The last two are **flaws in shared software**. SP 800-190 §3.4.1 calls runtime flaws "particularly dangerous if they allow 'container escape' scenarios in which malicious software can attack resources in other containers and the host OS itself." Their defense is patching: §4.4.1 asks organizations to watch the runtime for vulnerabilities and upgrade at-risk instances, and §4.5.1 says updates apply "not just to the container runtime but also to lower-level components such as the kernel".

MITRE's mitigations for T1611 read like a summary of this series. Under Privileged Account Management: "Ensure containers are not running as root by default and do not use unnecessary privileges or mounted components." Under Execution Prevention: "Use read-only containers, read-only file systems, and minimal images when possible to prevent the running of commands." And under Update Software: "Ensure that hosts are kept up-to-date with security patches."

## Watching Containers While They Run

Every control so far works before or at start-up. Once a container runs, something has to notice when it does what it shouldn't. Ordinary host tools are a poor fit. SP 800-190 §4.4.4: "Existing host-based intrusion detection processes and tools are often unable to detect and prevent attacks within containers". It asks for container-aware tools that learn each app's normal behavior and flag events such as:

- "Invalid or unexpected process execution,"
- "Invalid or unexpected system calls,"
- "Writes to unexpected locations and file types,"
- "Creation of unexpected network listeners,"
- "Traffic sent to unexpected network destinations".

Containers make this easier than it is on a general server, because a container is built to do one thing and its image doesn't change while it runs. SP 800-190 §6.2 gives an example: "if a container launched to run a web server suddenly starts a mail relay, it is very clear that the new process was not part of the original image used to create the container." A read-only root filesystem (post 3) sharpens the signal further: §4.4.4 notes that it "isolates writes to specifically defined directories, which can then be more easily monitored".

One open-source tool of this kind is Falco. Its [documentation](https://falco.org/docs/) describes it as "a cloud native security tool that provides runtime security across hosts, containers, Kubernetes, and cloud environments", and says that "Falco uses syscalls to monitor a system's activity", checking that stream against rules and alerting when one is violated. How such agents collect events, and what their rules look like, is the subject of [Cloud Runtime Security with eBPF: Cutting Alert Noise with Real Execution Context](/blog/2026/12/01/cloud-runtime-security-ebpf-and-attack-paths/).

Detecting and stopping are different jobs. SP 800-190 asks for tools that can "prevent and detect anomalies at runtime"; Falco's documentation says it is "designed to detect and alert on abnormal behavior". A blocking rule that is wrong stops legitimate work in production, so a new rule is safer to run in alert-only mode first, until its alerts show that it matches only what it should.

## When a Container Isn't Enough

Some workloads shouldn't share a kernel at all. SP 800-190 §4.3.4 uses the example of a host running both a financial database and a public blog, and concludes: "a best practice is to group containers together by relative sensitivity and to ensure that a given host kernel only runs containers of a single sensitivity level." The separation can come from separate physical servers, separate VMs or separate clusters. §4.5.2 adds that a host running containers should not also run other apps outside them.

Between "one shared kernel" and "one host per level" there are runtimes that put more between the container and the host kernel. Kubernetes' [RuntimeClass](https://kubernetes.io/docs/concepts/containers/runtime-class/) page describes choosing, for a sensitive workload, "a container runtime that uses hardware virtualization", for "the extra isolation of the alternative runtime, at the expense of some additional overhead." Its kernel-constraints page says: "If you need a more isolated environment, consider using a sandbox, such as gVisor." The [Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/) name both kinds: "a sandboxed runtime (such as gVisor or Kata Containers), but there is no standard definition of what a sandboxed runtime is." Neither is free: the kernel-constraints page notes that sandboxes "require more compute resources on your nodes and might have compatibility issues with GPUs and other specialized hardware."

Containers and VMs aren't a choice of one or the other. They combine: the hypervisor can be the boundary between tenants or sensitivity levels, and containers the boundary between apps inside one of them. SP 800-190 §2.2: "Containers and hardware virtualization not only can, but very frequently do, coexist well", and "Organizations do not need to make a choice between containers and VMs."

Whatever the layout, the host still needs care: keep the kernel and the runtime patched (§4.5.3 calls this "particularly important for the kernel and container runtime components"), and keep the host for containers only.

In Kubernetes, the matching tools are RuntimeClass for choosing a sandboxed or VM-backed runtime per Pod, and the Pod Security Standards, whose Baseline policy says "Sharing the host namespaces must be disallowed." [Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/) shows the Pod Security Standards enforced at admission.

## The Series in One Checklist

The five posts walk one path, from what a container is to where it runs. Each layer has one question to ask:

| Layer (post) | The question |
| --- | --- |
| Shared kernel (1) | Which other workloads share this host's kernel? |
| Image (2) | Does it hold only what the app needs, and no secrets? |
| Run settings (3) | Non-root, capabilities dropped, seccomp on, read-only? |
| Dangerous flags (3) | Any `--privileged`, host mount or daemon socket? |
| Supply chain (4) | Scanned, described by an SBOM, signed, run by digest? |
| Runtime (5) | Would an unexpected process or connection be seen? |
| Placement (5) | Is the boundary right for how sensitive this is? |

## Try It: One Kernel, and What Two Flags Remove

These commands use the official `debian` and `alpine` images and `--network none`. They were run with Docker Desktop on macOS, where containers run inside a Linux VM, so "the host" below is that VM and the exact values on your machine will differ.

First, two different distributions:

```bash
docker run --rm --network none debian:stable-slim \
  sh -c 'uname -r; grep PRETTY_NAME /etc/os-release'
docker run --rm --network none alpine \
  sh -c 'uname -r; grep PRETTY_NAME /etc/os-release'
```

The two `PRETTY_NAME` lines name Debian and Alpine. The two `uname -r` lines are identical: both containers report the same kernel, the host's.

Next, what `--privileged` removes. This only reads the process's own status; it does nothing with the access:

```bash
docker run --rm --network none alpine \
  grep -E 'CapEff|Seccomp:' /proc/self/status
docker run --rm --network none --privileged alpine \
  grep -E 'CapEff|Seccomp:' /proc/self/status
```

`CapEff` is the effective capability mask, in hex. By default it was a partial mask and `Seccomp` was `2`, which [proc_pid_status(5)](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html) defines as `SECCOMP_MODE_FILTER`. With `--privileged`, the mask had a bit set for every capability the kernel knows, and `Seccomp` was `0`, `SECCOMP_MODE_DISABLED`: all capabilities, no system call filter.

Last, what `--pid=host` removes. By default the container sees only its own processes:

```bash
docker run --rm --network none alpine ps
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 ps
```

With `--pid=host` added, the same `ps` listed every process in the VM, other containers' included (about 300 in this run). Docker's reference describes what the namespace does: "The PID Namespace removes the view of the system processes". One flag gives that view back.

## What to Take Away

- Every container on a host shares its kernel, so a container is a weaker boundary than a VM.
- Seccomp narrows the kernel surface a container can reach; it isn't a sandbox.
- Escapes come from configuration (privileged mode, host mounts, the daemon socket) or from kernel and runtime flaws. Settings close the first; patching closes the second.
- Containers run from fixed images, so an unexpected process, write or connection stands out. Runtime tools watch for that and raise alerts.
- Group workloads by sensitivity, one level per host kernel; for untrusted code, use a sandboxed or VM-backed runtime, or a separate VM.

**Go deeper** (part of a paid plan): the [Cloud Runtime Security with eBPF](https://quiz.cswithvarun.com/#/blog/ebpf-runtime-security) quiz tests runtime detection in containers, and the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic covers container images, privileged pods and workload protection.

**Next:** this is the last post in Containers and Docker Security 101. The series box above lists all five posts, to go back over any of them.
