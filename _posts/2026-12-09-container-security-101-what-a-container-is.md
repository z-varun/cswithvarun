---
layout: post
title: "Containers and Docker Security 101: What a Container Really Is"
date: 2026-12-09 05:32:00 +0530
tags: [Containers, Docker, Containers and Docker Security 101, Security, Fundamentals]
description: "A container is an ordinary Linux process that the kernel shows a narrowed view of the system (namespaces) and holds to a resource budget (cgroups), started from an image of stacked file layers. What that means for security, and why a container is not a small virtual machine."
excerpt: "A container is an ordinary Linux process that the kernel shows a narrowed view of the system (namespaces) and holds to a resource budget (cgroups), started from an image of stacked file layers. What that means for security, and why a container is not a small virtual machine."
series: container-security-101
---

*This is the first post in Containers and Docker Security 101, a five-part series for developers and students who are new to container security. It starts with what a container is made of; later posts cover building safer images, running containers with least privilege, scanning, SBOMs and signing, and runtime security.*

A container is often described as a lightweight virtual machine. That picture is wrong in the one place security cares about most. A virtual machine has its own kernel; a container doesn't. Every container on a host runs on that host's kernel, and the walls around it are settings in that kernel.

This post takes a container apart into its three pieces: namespaces, which decide what it can see; cgroups, which decide how much it can use; and an image, the stack of files it starts from. Then it shows what those pieces mean for security, and maps the rest of the series onto the risks they leave open.

The examples were run with Docker Desktop on macOS, where containers run in Docker Desktop's Linux VM, so "the host" in their output is that VM; on a Linux host the commands work the same.

## A Process With a Narrowed View

NIST's container security guide, [SP 800-190](https://doi.org/10.6028/NIST.SP.800-190), puts the difference in §2.2. On one side: "VMs use a hypervisor that provides hardware-level isolation of resources across VMs. Each VM sees its own virtual hardware and includes a complete guest OS in addition to the app and its data." On the other: "With containers, multiple apps share the same OS kernel instance but are segregated from each other."

So a container is not a small machine. It is a group of ordinary processes on the host's kernel, which the kernel shows a restricted view of the system. That also explains why containers are tied to an operating system family: SP 800-190 notes that "a Linux host can only run containers built for Linux". Windows containers exist and use Windows' own kernel features; this series covers Linux containers only.

Containers are also meant to be replaced rather than repaired. SP 800-190 §2.1: "When a running container needs to be upgraded or have its contents changed, it is simply destroyed and replaced with a new container that has the updates." Post 2 builds on that: a fix goes into the image, not into the running container.

## Namespaces: What a Container Can See

The Linux manual page [namespaces(7)](https://man7.org/linux/man-pages/man7/namespaces.7.html) defines the feature: "A namespace wraps a global system resource in an abstraction that makes it appear to the processes within the namespace that they have their own isolated instance of the global resource." It adds, plainly: "One use of namespaces is to implement containers."

The same page lists the namespace types and what each isolates:

| Namespace | Isolates |
| --- | --- |
| Mount | Mount points: which filesystems the process sees |
| PID | Process IDs: which processes it sees |
| Network | Network devices, stacks, ports |
| UTS | Hostname and NIS domain name |
| IPC | System V IPC, POSIX message queues |
| User | User and group IDs |
| Cgroup | The cgroup root directory |
| Time | Boot and monotonic clocks |

Two of them do most of the visible work. In a new **PID namespace**, the first process "has the PID 1, and is the "init" process for the namespace", as [pid_namespaces(7)](https://man7.org/linux/man-pages/man7/pid_namespaces.7.html) puts it. Run `ps` in a fresh container and it is the only process there:

```bash
docker run --rm --name c101-p1-ps alpine ps
```

```text
PID   USER     TIME  COMMAND
    1 root      0:00 ps
```

The host is running many other processes at that moment; the container can't see them. A **network namespace** gives the container its own interfaces, addresses and ports, which is why two containers can each listen on the same port number.

Every process can list its namespaces under `/proc/self/ns`, one entry per type:

```bash
docker run --rm --name c101-p1-ns alpine ls /proc/self/ns
```

```text
cgroup
ipc
mnt
net
pid
pid_for_children
time
time_for_children
user
uts
```

SP 800-190 §2.2 describes the same feature from the security side: "Namespace isolation limits which resources a container may interact with."

The **user namespace** deserves a note now, because post 3 depends on it. [user_namespaces(7)](https://man7.org/linux/man-pages/man7/user_namespaces.7.html) explains that "a process can have a normal unprivileged user ID outside a user namespace while at the same time having a user ID of 0 inside the namespace". That is how root inside a container can be an ordinary user on the host. Docker's [Engine security](https://docs.docker.com/engine/security/) page says of this mapping: "This facility is available but not enabled by default." The "Try It" section below shows what that means.

## Cgroups: How Much a Container Can Use

Namespaces limit what a process sees, not how much it consumes. That is the job of control groups. [cgroups(7)](https://man7.org/linux/man-pages/man7/cgroups.7.html): "Control groups, usually referred to as cgroups, are a Linux kernel feature which allow processes to be organized into hierarchical groups whose usage of various types of resources can then be limited and monitored." The kernel's [cgroup v2 guide](https://docs.kernel.org/admin-guide/cgroup-v2.html) says the same in other words: "cgroup is a mechanism to organize processes hierarchically and distribute system resources along the hierarchy in a controlled and configurable manner."

Docker's [Engine security](https://docs.docker.com/engine/security/) page is precise about what cgroups do for security, and what they don't: "So while they do not play a role in preventing one container from accessing or affecting the data and processes of another container, they are essential to fend off some denial-of-service attacks."

Limits are not set for you. Docker's page on [resource constraints](https://docs.docker.com/engine/containers/resource_constraints/) states: "By default, a container has no resource constraints and can use as much of a given resource as the host's kernel scheduler allows."

You can see the limit from inside the container. Under cgroup v2, `memory.max` is the "Memory usage hard limit", and its default is "max", according to the kernel guide:

```bash
docker run --rm --name c101-p1-m alpine \
  cat /sys/fs/cgroup/memory.max
docker run --rm --name c101-p1-m --memory 64m alpine \
  cat /sys/fs/cgroup/memory.max
```

```text
max
67108864
```

Without `--memory`, the container's memory is unbounded (`max`); with `--memory 64m`, the kernel holds it to 64 MiB (67,108,864 bytes).

> [!NOTE]
> Namespaces decide what a container can see. Cgroups decide how much it can use. Neither, on its own, decides what it is allowed to do; that is post 3.

## Images: Files in Layers

A container starts from an image. SP 800-190 §2.3.1 defines it: "An image is a package that contains all the files required to run a container." Images are built in layers, and the bottom one is the base layer: "Base layers are typically minimalistic distributions of common OSs like Ubuntu and Windows Nano Server with the OS kernel omitted."

*With the OS kernel omitted* is the part to remember. An image holds a distribution's files (a shell, libraries, a package manager) but no kernel. Every container on a host uses the host's kernel, whatever distribution its image is based on. This short script compares the kernel version that an Alpine container and a Debian container report with the one Docker reports for the host:

{% raw %}
```bash
host=$(docker info --format '{{.KernelVersion}}')
for img in alpine debian:stable-slim; do
  id=$(docker run --rm --name c101-p1-k $img \
    grep '^ID=' /etc/os-release)
  k=$(docker run --rm --name c101-p1-k $img uname -r)
  if [ "$k" = "$host" ]; then
    echo "$id: same kernel as the host"
  else
    echo "$id: different kernel"
  fi
done
```
{% endraw %}

```text
ID=alpine: same kernel as the host
ID=debian: same kernel as the host
```

Two distributions, one kernel. The version numbers are left out on purpose: they depend on the machine, but the comparison holds on any host.

**Layers** stack into a filesystem. The [OCI image layer specification](https://github.com/opencontainers/image-spec/blob/main/layer.md) says: "One or more layers are applied on top of each other to create a complete filesystem." Running an image doesn't change it. SP 800-190 §2.3.3: "When an image is deployed into a container, the image itself is not changed, but instead a copy of it is placed within the container". What a container changes stays with that container; in the words of §2.2, "those changes will only be visible to the container that executed them." They also go away with it:

```bash
docker run --name c101-p1-w alpine \
  sh -c 'echo hello > /root/note'
docker diff c101-p1-w
docker rm c101-p1-w
docker run --rm --name c101-p1-w alpine cat /root/note
```

```text
C /root
A /root/note
c101-p1-w
cat: can't open '/root/note': No such file or directory
```

[`docker diff`](https://docs.docker.com/reference/cli/docker/container/diff/) lists what the container changed: `A` for "A file or directory was added" and `C` for "A file or directory was changed". Once the container is removed, a new container from the same image starts without the file.

Docker is one implementation of all this. The Open Container Initiative (OCI) publishes the shared formats: an [image specification](https://github.com/opencontainers/image-spec/blob/main/spec.md), whose goal "is to enable the creation of interoperable tools for building, transporting, and preparing a container image to run", and a [runtime specification](https://github.com/opencontainers/runtime-spec/blob/main/spec.md), which "aims to specify the configuration, execution environment, and lifecycle of a container."

## What This Means for Security

Put the pieces together and the main security fact of containers follows. SP 800-190 §2.2:

> "While containers provide a strong degree of isolation, they do not offer as clear and concrete of a security boundary as a VM. Because containers share the same kernel and can be run with varying capabilities and privileges on a host, the degree of segmentation between them is far less than that provided to VMs by a hypervisor."

The same paragraph goes on: "Thus, carelessly configured environments can result in containers having the ability to interact with each other and the host far more easily and directly than multiple VMs on the same host."

> [!WARNING]
> "Docker isolates it, so it's safe" is not a security argument. Isolation is a set of kernel settings that can be weakened one flag at a time. Posts 3 and 5 show which flags and why.

SP 800-190 §3 organizes container risks around "the core components of container technologies—images, registries, orchestrators, containers, and host OSs." This series follows the same map:

| SP 800-190 risk area | Where it is covered |
| --- | --- |
| Images | Post 2 (building safer images) and post 4 (scanning, SBOMs, signing) |
| Registries | Post 4 |
| Orchestrators | Not covered in depth in this series |
| Containers | Post 3 (least privilege) and post 5 (runtime security) |
| Host OS and its shared kernel | Post 5 |

## Try It: Two Containers, Side by Side

Start two containers from the same image, then compare their namespaces. Each entry in `/proc/<pid>/ns` is a symbolic link whose content, according to namespaces(7), is "a string containing the namespace type and inode number"; two processes in the same namespace have the same one.

```bash
docker run -d --name c101-p1-a alpine sleep 300
docker run -d --name c101-p1-b alpine sleep 300
for ns in pid net mnt uts user; do
  a=$(docker exec c101-p1-a readlink /proc/1/ns/$ns)
  b=$(docker exec c101-p1-b readlink /proc/1/ns/$ns)
  if [ "$a" = "$b" ]; then echo "$ns: same"
  else echo "$ns: different"; fi
done
docker rm -f c101-p1-a c101-p1-b
```

```text
pid: different
net: different
mnt: different
uts: different
user: same
```

Read it line by line:

1. **pid, net, mnt, uts: different.** Each container has its own process list, network stack, mount points and hostname. That is the narrowed view.
2. **user: same.** The two containers share one user namespace, because Docker's user-namespace mapping is "not enabled by default". User 0 in either container is not remapped to an unprivileged user on the host. Post 3 explains what that means for running as root, and how to change it.

The script prints only "same" and "different" on purpose: the namespace numbers themselves differ from machine to machine and run to run.

## What to Take Away

- A container is a group of processes on the host's kernel, not a small VM with its own.
- Namespaces decide what a container can see; cgroups decide how much it can use; neither decides what it may do.
- Docker sets no resource limits by default; a container without `--memory` can use as much memory as the kernel allows.
- An image is stacked layers of files with no kernel. Running it doesn't change it; each container's changes live in a layer that goes away with it.
- Docker gives each container its own PID, network and mount namespaces by default, but not its own user namespace.
- Because the kernel is shared, a container is a weaker boundary than a VM, and its isolation depends on how it is configured.

For least privilege and defense in depth in general, try the free topic [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) on the quiz site. **Go deeper** (part of a paid plan): the topic [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security), which includes questions on images and containers.

**Next in this series:** [*Containers and Docker Security 101: Building Safer Images*](/blog/2026/12/09/container-security-101-building-safer-images/), on why every package in an image needs patching, how small base images and multi-stage builds cut that down, and why a deleted secret can still be in an image.
