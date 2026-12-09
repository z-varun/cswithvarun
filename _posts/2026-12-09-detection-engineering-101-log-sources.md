---
layout: post
title: "Detection Engineering 101: Log Sources and What They Can Show"
date: 2026-12-09 06:34:00 +0530
tags: [Detection Engineering, Detection Engineering 101, Logging, Security Monitoring, MITRE ATT&CK]
description: "The main kinds of logs (security tools, operating systems, applications and network devices), what each one can and can't show, why some useful fields are off by default, how ATT&CK's data components help choose sources, and why clocks and log protection matter before any rule is written."
excerpt: "The main kinds of logs (security tools, operating systems, applications and network devices), what each one can and can't show, why some useful fields are off by default, how ATT&CK's data components help choose sources, and why clocks and log protection matter before any rule is written."
series: detection-engineering-101
---

*Previously in this series: [Detection Engineering 101: From Logs to Alerts](/blog/2026/12/09/detection-engineering-101-from-logs-to-alerts/), on how an event becomes a log entry and then an alert, and the two basic ways of detecting.*

A rule can only match what was written down. If the log that would show a behavior is never collected, or the field a rule depends on is always empty, the rule stays quiet, and a quiet rule looks the same as a healthy one.

So before writing rules, it pays to know what each kind of log records, where it is recorded, and what it leaves out. This post walks through the main families of logs, shows how MITRE ATT&CK links behaviors to the data that can reveal them, and ends with three things every source needs first: correct clocks, reliable delivery and protection.

## Three Families of Logs

NIST's guide to log management, [SP 800-92 §2.1](https://doi.org/10.6028/NIST.SP.800-92), sorts logs by where they come from: "Security software logs primarily contain computer security-related information." By contrast, "Operating system logs (described in Section 2.1.2) and application logs (described in Section 2.1.3) typically contain a variety of information, including computer security-related data."

Security tools come first for a reason. Section 2.1.1: "security software is a major source of computer security log data." The same guide lists firewalls, intrusion detection systems and antimalware software in that group.

Other logs matter too. Section 2.1 adds that "logs from network devices such as switches and wireless access points, and from programs such as network monitoring software, might record data" of use to security. Modern environments add another kind: sign-in logs from an identity provider and audit logs from cloud services. [AWS Cloud Security 101: Logging and Detection](/blog/2026/12/08/aws-security-101-logging-and-detection/) works through one cloud provider's audit and flow logs.

| Family | Examples | The question it answers best |
| --- | --- | --- |
| Security software | Antimalware, intrusion detection, firewalls | What did a security tool see, block or flag? |
| Operating systems | Logons, process starts, service changes | Who logged on to this host, and what ran on it? |
| Applications | Sign-ins to the app, access-control failures, errors | What did a user do inside this application? |
| Network devices | Switches, wireless access points, flow records | Which hosts talked to which, when and how much? |
| Identity and cloud services | Sign-in logs, cloud audit logs | Who signed in, and which actions did they take? |

No family answers every question. The rest of this post is about the gaps.

## Operating System Logs: Logons and Processes

Windows shows how much depends on *where* an event is recorded. Microsoft's reference for [event 4625, "An account failed to log on"](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625) says: "This event is logged for any logon failure." And: "It generates on the computer where logon attempt was made, for example, if logon attempt was made on user's workstation, then event will be logged on this workstation."

So the 4625 event for a failed logon at a workstation is in that workstation's log. A rule for failed logons on staff laptops that reads this event only from the domain controllers misses those failures. The event ID is an example; the lesson is to collect from the place where the event is generated.

Process creation has a second trap. Microsoft's page for [event 4688, "A new process has been created"](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4688) describes the Process Command Line field, which holds the program's arguments, and notes: "By default Process Command Line field is empty." A group policy setting has to be turned on before it is filled in.

> [!WARNING]
> "Windows logs every command" is wrong. Many useful fields and events are off until someone turns them on. Check that a field is actually filled in before writing a rule that depends on it. SP 800-92 §2.1.2 makes the general point: "OSs typically permit system administrators to specify which types of events should be audited".

Extra telemetry can fill some gaps. [Sysmon](https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon), a Microsoft tool, writes its own events to the Windows event log; Microsoft says "It provides detailed information about process creations, network connections, and changes to file creation time." It collects; it doesn't judge: "Note that Sysmon does not provide analysis of the events it generates, nor does it attempt to hide itself from attackers."

Other systems have their own logs. On Linux, ATT&CK's detection guidance (below) looks for failed logons in syslog. macOS keeps a unified log; the manual page of its `log` command says the command can "access system wide log messages created by os_log(3), os_trace(3), and other logging systems".

## Application Logs: Only What the Developer Wrote Down

An operating system knows that a program ran. Only the application knows that a user changed an email address, exported a report or failed a permission check, and it records only what its developers chose to log.

The [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) sets the bar under "Event attributes": "The application logs must record "when, where, who and what" for each event." Under "Which events to log", it lists authentication successes and failures, and explains why the failures matter to detection: "Failed authentication attempts provide critical early indicators of credential‑based attacks such as brute‑force, credential‑stuffing, and password‑spraying."

The same cheat sheet is just as clear about what stays out. Under "Data to exclude", items such as "Session identification values", "Access tokens" and "Authentication passwords" "should usually not be recorded directly in the logs, but instead should be removed, masked, sanitized, hashed, or encrypted". For sessions, it suggests "replacing with a hashed value if needed to track session specific events".

> [!NOTE]
> "Log everything" is wrong twice over. Logs need the fields that answer who, what, when and where, and never the secrets themselves. A log full of tokens becomes the thing an attacker wants to read.

## Network Logs: Metadata, Not Content

Network monitoring is an outcome of its own in the NIST Cybersecurity Framework 2.0 ([CSWP 29](https://doi.org/10.6028/NIST.CSWP.29), Appendix A): "DE.CM-01: Networks and network services are monitored to find potentially adverse events".

Flow records describe a conversation rather than its contents: which addresses and ports, which protocol, when, and how many packets and bytes. The AWS post's section [VPC Flow Logs: Metadata, Not Contents](/blog/2026/12/08/aws-security-101-logging-and-detection/#vpc-flow-logs-metadata-not-contents) shows one provider's version field by field.

That limit decides what a network rule can say. A network log names addresses and ports. Tying a connection to a user or a program needs an endpoint log too, such as a process and network event recorded on the host that opened the connection. Firewalls sit between the two: SP 800-92 §2.1.1 notes that firewalls "tend to have more complex policies and generate more detailed logs of activity than routers", but what a given firewall writes depends on how it is set up.

## Choosing Sources From the Behavior You Want to See

Starting from whatever logs happen to be available leaves gaps nobody chose. ATT&CK offers another starting point: for each technique, it lists the data that could reveal it. Its [Data Components](https://attack.mitre.org/datacomponents/) page explains: "Data Components identify the specific properties/values relevant to detecting a given ATT&CK technique or sub-technique."

Take [password spraying (T1110.003)](https://attack.mitre.org/techniques/T1110/003/), which ATT&CK describes as using "a single or small list of commonly used passwords against many different accounts". The relevant data component is [User Account Authentication (DC0002)](https://attack.mitre.org/datacomponents/DC0002/): "An attempt (successful and failed login attempts) by a user, service, or application to gain access to a network, system, or cloud-based resource."

ATT&CK's detection strategy for spraying, [DET0487](https://attack.mitre.org/detectionstrategies/DET0487/), then lists an analytic per platform, each reading that same data component from a different place: the Windows Security event log (including event 4625 from above), syslog on Linux, the unified log on macOS, an identity provider's sign-in logs, network devices' authentication logs, and others. One behavior, many sources, and a rule for any platform needs that platform's log.

So the question is not "which logs do we have?" but "which behavior matters to us, and which source would show it?" Working from behaviors also keeps collection focused. The OWASP cheat sheet warns that "a blind checklist approach can lead to unnecessary "alarm fog" that means real problems go undetected."

## Before Any Rule: Clocks, Delivery and Protection

**Clocks.** Correlating events across hosts assumes their times agree. SP 800-92 §2.3: "If a host's clock is inaccurate, the timestamps in its logs will also be inaccurate." Time zones add to the problem. A note in §3.2 says that "Organizations with systems in multiple time zones often need to convert all logged times to a single time zone", and gives the fix: "Organizations should use time synchronization technologies such as Network Time Protocol (NTP) servers whenever possible to keep log sources' clocks consistent with each other." NIST's control catalog, [SP 800-53 Rev. 5](https://doi.org/10.6028/NIST.SP.800-53r5) control AU-8, asks for time stamps that "use Coordinated Universal Time, have a fixed local time offset from Coordinated Universal Time, or that include the local time offset as part of the time stamp." If two servers disagree by several minutes, a rule that looks for one event followed by another can't be trusted until their clocks are fixed.

**Delivery.** Logs travel, and the trip can fail. The syslog protocol, [RFC 5424 §8.5](https://www.rfc-editor.org/rfc/rfc5424.html#section-8.5), says plainly: "Because there is no mechanism described within this document to ensure delivery, and the underlying transport may be unreliable (e.g., UDP), some messages may be lost." A source that stops sending looks just like a quiet source, which is why the last post in this series checks that logs keep arriving.

**Protection.** SP 800-53 control AU-9 asks organizations to "Protect audit information and audit logging tools from unauthorized access, modification, and deletion". A log an intruder can edit can't be relied on to show what the intruder did.

## Try It: One Log Source on macOS

macOS's unified log can be exported as one JSON object per line. On a Mac, read two minutes of it into a scratch file:

```bash
log show --last 2m --style ndjson > recent.ndjson
wc -l < recent.ndjson
```

On one laptop, one run held over a hundred thousand entries, more than half of them from a handful of processes; the count changes with the machine and the moment. Grouping by the `processImagePath` field with `jq` (any JSON tool will do) shows which:

```bash
jq -r .processImagePath recent.ndjson | sort \
  | uniq -c | sort -rn | head -5
```

Volume is not the same as value: most of those entries say nothing about security. Before a rule depends on a field, check that the field exists. The keys of the first entry (other kinds of entry can carry a few more):

```bash
head -1 recent.ndjson | jq -c keys
```

```text
["activityIdentifier","backtrace","bootUUID","category","eventMessage","eventType","formatString","launchPersonaID","launchPersonaName","launchPersonaType","machTimestamp","messageType","parentActivityIdentifier","personaID","personaName","personaType","processID","processImagePath","processImageUUID","senderImagePath","senderImageUUID","senderProgramCounter","source","subsystem","threadID","timestamp","timezoneName","traceID","userID"]
```

The time zone travels with every entry (`timezoneName`), which matters for the clock problem above.

A second source shows the other limit, what a log can't show:

```bash
last -5
```

`last` lists recent sessions: the user name, the terminal, any host name, and when each session started and ended. It lists sessions, so an attempt that failed and never became a session doesn't appear: a rule about failed logons needs a different source. Delete `recent.ndjson` when you're done; it holds details of your own machine.

## What to Take Away

- Logs come from security tools, operating systems, applications, network devices, and identity and cloud services; each answers different questions.
- An event is recorded where it happens: collect from that place, or the rule can't see it.
- Many useful fields are off by default. Check that a field is filled in before a rule depends on it.
- Application logs hold only what developers wrote down: who, what, when and where, never tokens or passwords.
- Network logs show who talked to whom, not which program or user did it.
- Start from the behavior: ATT&CK's data components name the data that would show it.
- Synchronized clocks, reliable delivery and protected logs come before any rule.

The free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic includes reading a password-spraying pattern from logs. **Go deeper** (part of a paid plan): the [AWS Cloud Security 101: Logging and detection on AWS](https://quiz.cswithvarun.com/#/blog/aws-logging-detection) quiz has practice questions on one cloud provider's audit and flow logs.

**Next in this series:** [*Detection Engineering 101: Writing Detection Rules With Sigma and MITRE ATT&CK*](/blog/2026/12/09/detection-engineering-101-writing-detection-rules/), on what a detection rule has to say and how a small Sigma rule says it.
