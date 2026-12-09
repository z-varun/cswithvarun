---
layout: post
title: "Containers and Docker Security 101: Running Containers With Least Privilege"
date: 2026-12-09 05:52:00 +0530
tags: [Cybersecurity, Containers, Docker, Containers and Docker Security 101, Least Privilege]
description: "Root in a container is the host's root with some powers removed. How a non-root user, dropped capabilities, no-new-privileges, the default seccomp profile, a read-only root filesystem and resource limits each take away a different power, and which flags give them all back."
excerpt: "Root in a container is the host's root with some powers removed. How a non-root user, dropped capabilities, no-new-privileges, the default seccomp profile, a read-only root filesystem and resource limits each take away a different power, and which flags give them all back."
series: container-security-101
---

*Previously in this series: [Containers and Docker Security 101: Building Safer Images](/blog/2026/12/09/container-security-101-building-safer-images/), on what goes into an image and how to pin it by digest.*

A well-built image is half the job. The other half is how it runs. The same image can start as a process that can barely touch its own files, or as one that can do almost anything the host can. The difference is a handful of `docker run` options.

**Least privilege** for a container means giving the process only the powers its job needs. Linux offers several separate controls for this, and each removes a different power: the user ID, capabilities, the no_new_privs bit, seccomp, a read-only filesystem and resource limits. This post covers what each one takes away, shows the effect in a container's own status file, and ends with the flags that give everything back at once.

## Root in a Container Is Still Root

Unless an image or the `docker run` command says otherwise, the process in a container runs as root, user ID 0. Docker's [Docker Engine security](https://docs.docker.com/engine/security/) page puts the difference from the host this way: ""root" within a container has much less privileges than the real "root"". Less, not none. The same page warns that "the default set of capabilities and mounts given to a container may provide incomplete isolation, either independently, or when used in combination with kernel vulnerabilities."

> [!NOTE]
> By default, root in a container is the same user ID as root on the host, with fewer capabilities. If isolation fails, it fails as root. A non-root user, or a user namespace that maps root to an unprivileged ID, limits that.

So the first fix is the user. Docker's page on [isolating containers with a user namespace](https://docs.docker.com/engine/security/userns-remap/) is direct: "The best way to prevent privilege-escalation attacks from within a container is to configure your container's applications to run as unprivileged users." A `USER` line in the Dockerfile sets this at build time; `--user` sets it at run time.

Two further steps exist for when that isn't enough. User namespace remapping makes root inside the container an unprivileged user ID on the host. [Rootless mode](https://docs.docker.com/engine/security/rootless/) goes further: it "lets you run the Docker daemon and containers as a non-root user to mitigate potential vulnerabilities in the daemon and the container runtime."

## Capabilities: Root Split Into Pieces

Root's power isn't one switch. The [capabilities(7)](https://man7.org/linux/man-pages/man7/capabilities.7.html) man page explains: "Linux divides the privileges traditionally associated with superuser into distinct units, known as capabilities, which can be independently enabled and disabled." `CAP_CHOWN` changes file owners; `CAP_KILL` bypasses the permission checks for sending signals; and so on.

Docker starts each container with a reduced set of capabilities, which is why its root is weaker than the host's. Its security page advises going further: "The best practice for users would be to remove all capabilities except those explicitly required for their processes." In practice that means `--cap-drop ALL`, then `--cap-add` for the one capability a failing operation names. A start-up script that only changes file owners needs `CHOWN` and nothing more, as the example below shows.

One capability deserves its own warning. Many unrelated kernel checks rely on `CAP_SYS_ADMIN`, and capabilities(7) says it "can plausibly be called "the new root"".

> [!WARNING]
> Don't add capabilities until an error goes away. Start from none (`--cap-drop ALL`) and add back only the one a failing operation names. Adding `SYS_ADMIN` to fix an error gives back most of root.

## No New Privileges and Seccomp

Dropping capabilities at start isn't the end of the story if a process can gain them back later, for example by running a setuid program. The **no_new_privs** bit closes that path. The kernel's [No New Privileges Flag](https://docs.kernel.org/userspace-api/no_new_privs.html) document: "With no_new_privs set, execve() promises not to grant the privilege to do anything that could not have been done without the execve call." And it sticks: "Once the bit is set, it is inherited across fork, clone, and execve and cannot be unset." In Docker, `--security-opt no-new-privileges=true` sets it.

**Seccomp** limits something different: which system calls the process may make at all. The kernel's [Seccomp BPF](https://docs.kernel.org/userspace-api/seccomp_filter.html) document says filtering "provides a clearly defined mechanism for minimizing the exposed kernel surface." Every container shares the host's kernel, so fewer reachable system calls means fewer places a kernel bug can be reached from. Docker applies a default profile, an allowlist, to every container, and its [seccomp page](https://docs.docker.com/engine/security/seccomp/) says "seccomp is instrumental for running Docker containers with least privilege." [NIST SP 800-190](https://doi.org/10.6028/NIST.SP.800-190), the Application Container Security Guide, sets the floor in §4.4.3: "At a minimum, organizations should ensure that containers are run with the default profiles provided by their runtime".

The usual way to undo this is `--security-opt seccomp=unconfined`, often added to make one strange error go away. Turning seccomp off reopens every system call the default profile closed. Find the one call the app needs instead.

The same section of SP 800-190 names a third layer: mandatory access control on the host, such as SELinux and AppArmor, which can confine a container to specific files, processes and network sockets. Writing those profiles is beyond this series; on hosts with AppArmor, Docker's [AppArmor page](https://docs.docker.com/engine/security/apparmor/) says its `docker-default` profile "is the default for running containers."

## A Read-Only Root Filesystem

An attacker who gets code running in a container usually wants to write something: a tool, a changed config file, a script that runs later. SP 800-190 §4.4.4: "Containers should also be run with their root filesystems in read-only mode." In Docker, [`docker run`](https://docs.docker.com/reference/cli/docker/container/run/) explains the flag: "The --read-only flag mounts the container's root filesystem as read only prohibiting writes to locations other than the specified volumes for the container."

Read-only doesn't mean the app can write nothing. It covers the image's files. Give the app one writable place for temporary data, a `--tmpfs` mount or a volume for that one directory; everything else stays as built.

## Limits, Mounts and the Flags That Undo Everything

**Resource limits** belong here too. Post 1 showed `--memory`, and `--pids-limit` caps the number of processes the same way: a container gets a budget, not the whole host, so one runaway or compromised container can't starve the others of memory or processes.

**The network** is a privilege as well. SP 800-190 §3.4.2: "By default in most container runtimes, individual containers are able to access each other and the host OS over the network." A batch job that needs no network can run with `--network none`. For the rest, §4.4.2 says "Organizations should control the egress network traffic sent by containers."

Then there are the options that undo the rest.

**Privileged mode.** The `docker run` reference lists what `--privileged` does: it enables all Linux kernel capabilities, disables the default seccomp profile, the default AppArmor profile and the SELinux process label, and grants access to all host devices, among other changes. Its warning: "A container with --privileged is not a securely sandboxed process." SP 800-190 §3.4.3 describes the result: such a container "has access to all the devices on the host, thus allowing it to essentially act as part of the host OS and impact all other containers running on it."

**Host mounts.** A bind mount of a host directory puts that directory inside the container. SP 800-190 §4.5.5: "In no case should containers be able to mount sensitive directories on a host's file system".

**The Docker socket.** Docker's security page notes that the daemon that starts containers "requires root privileges unless you opt-in to Rootless mode", and says "only trusted users should be allowed to control your Docker daemon." Its [Linux post-installation steps](https://docs.docker.com/engine/install/linux-postinstall/) say the same about the `docker` group: "The docker group grants root-level privileges to the user." Anyone who can run `docker` commands, or any container given the Docker socket, can start a privileged container. Treat that access like root.

| Control | Docker option | What it takes away |
| --- | --- | --- |
| Non-root user | `--user` | Root's user ID |
| Fewer capabilities | `--cap-drop ALL`, `--cap-add` | Root's individual powers |
| No new privileges | `--security-opt no-new-privileges=true` | Gaining privileges through setuid programs |
| Seccomp | Default profile (on unless turned off) | Reachable system calls |
| Read-only root | `--read-only`, `--tmpfs` | Writes to the image's files |
| Resource limits | `--memory`, `--pids-limit` | Unlimited memory and processes |
| No network | `--network none` | Network access |
| Undoes them | `--privileged`, host mounts, the Docker socket | The isolation above |

In Kubernetes, the same controls are fields of a Pod's or container's `securityContext`: `runAsNonRoot`, `capabilities`, `allowPrivilegeEscalation`, `seccompProfile` and `readOnlyRootFilesystem`. [Zero-Trust Kubernetes: SPIFFE Workload Identity, Cilium Policies, and Admission Guardrails](/blog/2026/12/05/kubernetes-zero-trust-in-2026-workload-identity/) shows how a cluster can require most of them.

## Try It: A Container's Own Status

These examples were run with Docker Desktop on macOS, where containers run in a Linux virtual machine, using the `alpine` image from Docker Hub. The runs also set `--name` and `--pull=never`, which don't change the output. Each container is removed when it exits (`--rm`) and has no network.

First, the user:

```bash
docker run --rm --network none alpine id
docker run --rm --network none --user 10001:10001 \
  alpine id
```

```text
uid=0(root) gid=0(root) groups=0(root),0(root),1(bin),2(daemon),3(sys),4(adm),6(disk),10(wheel),11(floppy),20(dialout),26(tape),27(video)
uid=10001 gid=10001 groups=10001
```

Root by default; any user ID you choose with `--user`, even one the image doesn't list.

Next, the kernel's view. Every process has a status file in `/proc`; its `CapPrm`, `CapEff` and `CapBnd` lines are capability masks in hexadecimal, `NoNewPrivs` is the no_new_privs bit, and `Seccomp: 2` means a seccomp filter is active ([proc_pid_status(5)](https://man7.org/linux/man-pages/man5/proc_pid_status.5.html)):

```bash
docker run --rm --network none alpine \
  grep -E 'Cap(Prm|Eff|Bnd)|NoNewPrivs|Seccomp:' \
  /proc/self/status
```

```text
CapPrm:	00000000a80425fb
CapEff:	00000000a80425fb
CapBnd:	00000000a80425fb
NoNewPrivs:	0
Seccomp:	2
```

The exact mask depends on the runtime's defaults; what matters is that it is nonzero. Now drop every capability and set no_new_privs:

```bash
docker run --rm --network none --cap-drop ALL \
  --security-opt no-new-privileges=true alpine \
  grep -E 'Cap(Prm|Eff|Bnd)|NoNewPrivs|Seccomp:' \
  /proc/self/status
```

```text
CapPrm:	0000000000000000
CapEff:	0000000000000000
CapBnd:	0000000000000000
NoNewPrivs:	1
Seccomp:	2
```

The process is still user ID 0, but with every mask at zero it holds none of root's capabilities; what it keeps is ownership of the files that belong to user 0. Try changing a file's owner, which needs `CAP_CHOWN`, first with the default set, then with none, then with only that one added back:

```bash
C='touch /tmp/f && chown nobody /tmp/f && echo changed'
docker run --rm --network none alpine sh -c "$C"
docker run --rm --network none --cap-drop ALL \
  alpine sh -c "$C"
docker run --rm --network none --cap-drop ALL \
  --cap-add CHOWN alpine sh -c "$C"
```

```text
changed
chown: /tmp/f: Operation not permitted
changed
```

Last, a read-only root filesystem, without and with a `tmpfs` at `/tmp`:

```bash
docker run --rm --network none --read-only \
  alpine touch /etc/x
docker run --rm --network none --read-only \
  --tmpfs /tmp alpine \
  sh -c 'touch /tmp/x && echo wrote /tmp/x; touch /etc/x'
```

```text
touch: /etc/x: Read-only file system
wrote /tmp/x
touch: /etc/x: Read-only file system
```

The app gets `/tmp`; the image's files stay as built.

## What to Take Away

- Root in a container is root with fewer capabilities, not a harmless user.
- Run as a non-root user first; user namespaces and rootless mode go further.
- Drop all capabilities and add back only what a failing operation names.
- `SYS_ADMIN` gives back most of root.
- no-new-privileges stops setuid programs from raising privileges.
- Keep the default seccomp profile; `unconfined` reopens every system call it closed.
- Read-only root filesystem, plus one writable place for temporary data.
- Memory, process and network limits are privileges too.
- `--privileged`, sensitive host mounts and the Docker socket undo all of it. Treat Docker access like root.

The free [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) topic has practice questions on least privilege. **Go deeper** (part of a paid plan): the [Endpoint and OS hardening](https://quiz.cswithvarun.com/#/cyber-security/endpoint-hardening) topic covers setuid programs and `sudo` on hosts, and the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on running containers and Pods safely.

**Next in this series:** [*Containers and Docker Security 101: Image Scanning, SBOMs and Signing*](/blog/2026/12/09/container-security-101-scanning-sboms-signing/), on checking an image between build and run.
