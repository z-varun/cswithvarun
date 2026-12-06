---
layout: post
title: "Cloud Runtime Security with eBPF: Cutting Alert Noise with Real Execution Context"
date: 2026-12-01 09:00:00 +0530
tags: [Cybersecurity, Cloud Security, Kubernetes, eBPF, Runtime Security]
description: "Why static container scans drown security teams in thousands of unexploitable CVEs, and how eBPF-based runtime observability and attack-path correlation turn visibility into surgical action."
excerpt: "Why static container scans drown security teams in thousands of unexploitable CVEs, and how eBPF-based runtime observability and attack-path correlation turn visibility into surgical action."
---

Open any enterprise container vulnerability dashboard and you will see the same demoralizing number: **14,000 high and critical CVEs** across production images. Most security teams know the uncomfortable truth—85% to 90% of those vulnerable packages are never even loaded into memory at runtime, or sit inside non-routable internal containers behind strict network policies.

Static scanning at build time is still necessary, but by itself it creates **alert fatigue without risk reduction**. That is why cloud-native security has shifted heavily toward **runtime context powered by eBPF**—correlating what is *actually executing in the kernel* with cloud identity and network exposure to surface the handful of attack paths that genuinely matter.

## Why eBPF Replaced Kernel Modules and Sidecar Agents

Historically, runtime security agents forced an ugly choice:
- **Loadable kernel modules (LKMs):** Deep visibility, but a single bug in a vendor kernel module could kernel-panic your production Kubernetes nodes—and every Linux kernel upgrade risked breaking compatibility.
- **Userspace `LD_PRELOAD` or sidecars:** Safer for the kernel, but easy for an attacker using static binaries or direct syscalls to bypass, and heavy on per-pod memory overhead.

**eBPF (extended Berkeley Packet Filter)** lets security tooling attach verifier-checked, sandboxed bytecode directly to Linux kernel tracepoints, kprobes, and LSM (Linux Security Module) hooks—with CO-RE (Compile Once – Run Everywhere) portability across modern kernels, negligible CPU overhead (~1–3%), and zero risk of crashing the kernel.

```text
User Space:   [Pod A: api-server]   [Pod B: worker]    [eBPF Agent (DaemonSet)]
                     │                     │                     ▲
─────────────────────┼─────────────────────┼─────────────────────┼──────── Kernel Boundary
Kernel Space:  [Syscalls / Sockets / File Open / Process Exec]   │
                     └──────────► [eBPF Programs + Ring Buffer] ─┘
```

Because eBPF observes directly inside the kernel, it sees **every process execution, file read, DNS lookup, TCP connection, and privilege change** across every container on the node—even for distroless images, statically linked Go binaries, or containers spawned five seconds ago.

## Using Runtime Context to Eliminate 90% of CVE Noise

The biggest quick win from runtime eBPF telemetry isn't even threat detection—it is **vulnerability reachability**:

1. Build-time SBOM says `payments-api:3.4.1` contains 42 High/Critical CVEs across OS libraries and language packages.
2. Runtime eBPF tracks which shared libraries (`.so`), JARs, Python modules, and binaries are actually `open()`ed and mapped into memory over a 7-day observation window.
3. Cloud posture metadata (CNAPP) overlays whether the workload is internet-facing and what IAM permissions its service account holds.

Suddenly, 42 theoretical CVEs collapse down to **3 actively loaded, internet-reachable vulnerabilities on workloads holding sensitive IAM roles**. Developers stop ignoring security tickets because every ticket they receive is demonstrably real and exploitable.

> [!TIP]
> Never delete build-time scanning when you add runtime reachability—keep build gates for newly introduced critical CVEs and supply chain checks, and use runtime reachability to prioritize your existing backlog without burning out engineering teams.

## Detecting and Blocking Active Intrusions with Tetragon / Falco

Beyond reachability, eBPF shines at catching post-exploitation behavior that static scanners can never see: reverse shells, container escapes, credential harvesting, and unexpected binary execution inside immutable containers.

With **Cilium Tetragon**, you can go beyond passive alerting to **in-kernel enforcement** using `TracingPolicy` resources—terminating a malicious process synchronously before the syscall even returns:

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
                - "/usr/bin/curl"
                - "/usr/bin/wget"
          matchArgs:
            - index: 0
              operator: "Prefix"
              values:
                - "/var/run/secrets/kubernetes.io/serviceaccount/"
                - "/etc/shadow"
          matchActions:
            - action: Sigkill
```

Look how surgical that is: a legitimate application binary written in Go or Java can still read its own projected service account token if needed, while an attacker who pops a shell or runs `curl` inside the container gets killed immediately when attempting to read the Kubernetes service account token or `/etc/shadow`.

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

A single runtime alert ("`curl` executed in pod `worker-7f9b`") becomes 10× more actionable when enriched automatically with Kubernetes and cloud context before hitting the SOC:
- **Pod & Image:** `namespace=billing`, `image=registry.internal/billing/worker@sha256:...`
- **Identity:** `ServiceAccount=billing-worker` → IAM Role `arn:aws:iam::...:role/billing-s3-read`
- **Network Exposure:** Internal only, egress allowed to `s3.amazonaws.com`
- **Process Tree:** `java (PID 1)` → `sh (PID 412)` → `curl http://169.254.169.254/... (PID 413)`

That single enriched event tells an on-call responder *everything*: probable RCE inside the JVM, immediate credential-theft attempt, exact IAM role to revoke, and exact container image to isolate.

Cloud security doesn't suffer from a shortage of findings anymore—it suffers from a shortage of context. Pairing eBPF runtime telemetry with cloud identity and exposure graphs turns thousands of noisy alerts into a short list of surgical actions.
