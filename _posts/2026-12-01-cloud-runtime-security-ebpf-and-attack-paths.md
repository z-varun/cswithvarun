---
layout: post
title: "Cloud Runtime Security with eBPF: Cutting Alert Noise with Real Execution Context"
date: 2026-12-01 09:00:00 +0530
tags: [Cybersecurity, Cloud Security, Kubernetes, eBPF, Runtime Security]
description: "Why static container scans drown security teams in thousands of CVEs, most of them in packages never loaded at runtime, and how eBPF-based runtime observability and attack-path correlation turn visibility into surgical action."
excerpt: "Why static container scans drown security teams in thousands of CVEs, most of them in packages never loaded at runtime, and how eBPF-based runtime observability and attack-path correlation turn visibility into surgical action."
last_modified_at: 2026-12-08 10:10:00 +0530
---

Open any enterprise container vulnerability dashboard and you will see the same demoralizing picture: **thousands of high and critical CVEs** across production images. Most security teams know the uncomfortable truth—Sysdig's 2023 Cloud-Native Security and Usage Report found that only 15% of critical and high vulnerabilities with an available fix sit in packages actually loaded at runtime. Many of the rest may also sit in internal containers that can't be reached from outside.

Static scanning at build time is still necessary, but by itself it creates **alert fatigue without risk reduction**. That is why cloud-native security has shifted heavily toward **runtime context powered by eBPF**—correlating what is *actually executing in the kernel* with cloud identity and network exposure to surface the handful of attack paths that genuinely matter.

## Why eBPF Is Displacing Kernel Modules and Sidecar Agents

Historically, runtime security agents forced an ugly choice:
- **Loadable kernel modules (LKMs):** Deep visibility, but a single bug in a vendor kernel module could kernel-panic your production Kubernetes nodes—and every Linux kernel upgrade risked breaking compatibility.
- **Userspace `LD_PRELOAD` or sidecars:** Safer for the kernel, but easy for an attacker using static binaries or direct syscalls to bypass, and heavy on per-pod memory overhead.

**eBPF** (originally "extended Berkeley Packet Filter", now a standalone name) lets security tooling attach verifier-checked, sandboxed bytecode directly to Linux kernel tracepoints, kprobes, and LSM (Linux Security Module) hooks—with CO-RE (Compile Once – Run Everywhere) portability across BTF-enabled kernels, low overhead that depends on which hooks you attach and how many events they emit, and far lower crash risk than kernel modules, because the verifier rejects unsafe programs before they load.

```text
User Space:   [Pod A: api-server]   [Pod B: worker]    [eBPF Agent (DaemonSet)]
                     │                     │                     ▲
─────────────────────┼─────────────────────┼─────────────────────┼──────── Kernel Boundary
Kernel Space:  [Syscalls / Sockets / File Open / Process Exec]   │
                     └──────────► [eBPF Programs + Ring Buffer] ─┘
```

Because eBPF observes directly inside the kernel, it can see **process executions, file opens, DNS lookups, TCP connections, and privilege changes** across every container on the node, depending on which hooks the agent attaches—even for distroless images, statically linked Go binaries, or containers spawned five seconds ago.

## Using Runtime Context to Cut Most of the CVE Noise

The biggest quick win from runtime eBPF telemetry isn't even threat detection—it is **vulnerability reachability**:

1. Build-time SBOM says `payments-api:3.4.1` contains 42 High/Critical CVEs across OS libraries and language packages.
2. Runtime eBPF tracks which shared libraries (`.so`), JARs, Python modules, and binaries are actually `open()`ed and mapped into memory over a 7-day observation window.
3. Cloud posture metadata (CNAPP) overlays whether the workload is internet-facing and what IAM permissions its service account holds.

Suddenly, 42 theoretical CVEs collapse down to **3 actively loaded, internet-reachable vulnerabilities on workloads holding sensitive IAM roles**. Developers are more likely to act on security tickets because each one points at code that is actually loaded and reachable.

> [!TIP]
> Never delete build-time scanning when you add runtime reachability—keep build gates for newly introduced critical CVEs and supply chain checks, and use runtime reachability to prioritize your existing backlog without burning out engineering teams.

## Detecting and Blocking Active Intrusions with Tetragon / Falco

Beyond reachability, eBPF shines at catching post-exploitation behavior that static scanners can never see: reverse shells, container escapes, credential harvesting, and unexpected binary execution inside immutable containers.

With **Cilium Tetragon**, you can go beyond passive alerting to **in-kernel enforcement** using `TracingPolicy` resources—terminating the offending process synchronously from inside the kernel (pair `Sigkill` with an `Override` action if the call itself must also fail):

```yaml
apiVersion: cilium.io/v1alpha1
kind: TracingPolicy
metadata:
  name: block-sensitive-file-reads-from-shells
spec:
  kprobes:
    - call: "security_file_open"
      syscall: false
      args:
        - index: 0
          type: "file"
      selectors:
        - matchBinaries:
            - operator: "In"
              values:
                - "/bin/sh"
                - "/bin/bash"
                - "/usr/bin/sh"
                - "/usr/bin/dash"
                - "/usr/bin/bash"
                - "/bin/busybox"
                - "/usr/bin/curl"
                - "/usr/bin/wget"
          matchArgs:
            - index: 0
              operator: "Prefix"
              values:
                - "/var/run/secrets/kubernetes.io/serviceaccount/"
                - "/run/secrets/kubernetes.io/serviceaccount/"
                - "/etc/shadow"
          matchActions:
            - action: Sigkill
```

Look how targeted that is: a legitimate application binary written in Go or Java can still read its own projected service account token if needed, while a shell, `curl` or `wget` that tries to open the Kubernetes service account token or `/etc/shadow` is killed. That alone doesn't stop a shell from running `cat` or `python3` to read the file, because `matchBinaries` checks only the process that opens it. Add `followChildren: true` to the `matchBinaries` entry to cover programs the shell starts too, but first check that no legitimate process in the pod is started through `sh -c` (an entrypoint script, for example), or it will be killed too. One catch: Tetragon resolves symlinks, so list the real binary paths (`readlink -f /bin/sh`) for your base images—on Debian-based images `/bin/sh` is really `/usr/bin/dash`, and on Alpine it is `/bin/busybox`.

## Five High-Signal Runtime Detections Worth Starting With

Avoid turning on 200 noisy default rules on day one—you will drown your SOC in false positives from legitimate backup scripts and log shippers. Start with five ultra-high-signal behaviors inside immutable production containers:

1. **Interactive shell spawned in production (`sh`, `bash`, `dash`, `zsh`)** outside explicitly annotated debug namespaces.
2. **Unexpected binary execution from `/tmp`, `/dev/shm`, or writable memory (`memfd_create`)**—a classic fileless malware and dropper signature.
3. **Kubernetes API or cloud metadata (`169.254.169.254`) access from non-whitelisted binaries** (e.g., `curl`, `python3`, `nc`).
4. **Outbound connections to non-approved ports or newly observed external IPs** from backend pods that should only talk to internal services.
5. **Namespace or capability escalation (`setns`, `unshare`, `ptrace`, mounting host filesystems)** indicating a container escape attempt.

> [!WARNING]
> Always deploy new enforcement (`Sigkill` / LSM deny) policies in **audit / monitor mode first** for at least 7–14 days across staging and production. Verify zero legitimate hits (like liveness probes calling `/bin/sh -c`) before switching from alert to block—and migrate probes to native HTTP/gRPC or exec-without-shell probes first.

## Correlating Runtime Events with Cloud Attack Paths

A single runtime alert ("`curl` executed in pod `worker-7f9b`") becomes far more actionable when enriched automatically with Kubernetes and cloud context before hitting the SOC:
- **Pod & Image:** `namespace=billing`, `image=registry.internal/billing/worker@sha256:...`
- **Identity:** `ServiceAccount=billing-worker` → IAM Role `arn:aws:iam::...:role/billing-s3-read`
- **Network Exposure:** Internal only, egress allowed to `s3.amazonaws.com`
- **Process Tree:** `java (PID 1)` → `sh (PID 412)` → `curl http://169.254.169.254/... (PID 413)`

That single enriched event tells an on-call responder most of what they need: probable RCE inside the JVM, immediate credential-theft attempt, exact IAM role to revoke, and exact container image to isolate.

Cloud security doesn't suffer from a shortage of findings anymore—it suffers from a shortage of context. Pairing eBPF runtime telemetry with cloud identity and exposure graphs turns thousands of noisy alerts into a short list of surgical actions.
