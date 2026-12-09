---
layout: post
title: "Incident Response 101: Containment, Eradication and Recovery"
date: 2026-12-09 06:30:00 +0530
tags: [Cybersecurity, Incident Response, Incident Response 101, Containment, Recovery]
description: "How responders stop an incident from spreading without destroying the evidence they need, why containment choices are trade-offs decided in advance, what eradication has to remove, and how recovery checks that restored systems and backups are clean before they go back into service."
excerpt: "How responders stop an incident from spreading without destroying the evidence they need, why containment choices are trade-offs decided in advance, what eradication has to remove, and how recovery checks that restored systems and backups are clean before they go back into service."
series: incident-response-101
---

*Previously in this series: [Incident Response 101: From an Alert to a Declared Incident](/blog/2026/12/09/incident-response-101-detection-and-analysis/), on turning signs into a declared, scoped and prioritized incident.*

An incident has been declared, its scope is roughly known, and someone has started the record. Now the team has to act: stop the damage from spreading, remove what the attacker left behind, and bring systems back into service. The classic life cycle groups these as one phase, **containment, eradication and recovery**, because in practice they overlap and repeat.

Acting fast is not the whole job. Every step changes the systems involved, and some steps destroy the very evidence that explains what happened. This post covers how containment is chosen, why each choice is a trade-off, how to keep evidence while acting, what eradication has to remove, and how recovery checks that what comes back is clean.

In [NIST SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3), Table 1, this phase maps to the CSF 2.0 Functions **Respond** and **Recover**, plus the Improvement Category of **Identify**.

## Containment: Stop It Spreading

Rev. 3 (RS.MI-01) defines the goal: "Containment refers to preventing the expansion of an incident. Containment can prevent additional damage and avoid overwhelming the organization's resources. Most incidents require some form of containment."

Some containment can run automatically. Rev. 3 suggests configuring security tools and the security features of operating systems and network devices to perform actions "like quarantining malware, transferring a compromised endpoint to an isolated remediation network, or halting the execution of an infected container." It also recommends letting incident handlers "manually select and perform containment actions instead of or in addition to automated containment measures."

Choosing well under pressure is easier with criteria agreed beforehand. Rev. 3 (RS.MI) notes that manual containment and eradication "may be easier and faster if the organization has criteria and procedures in place." The earlier guide, [NIST SP 800-61 Rev. 2](https://doi.org/10.6028/NIST.SP.800-61r2) (now withdrawn), §3.3.1, listed the criteria:

| Criterion | The question it asks |
| --- | --- |
| "Potential damage to and theft of resources" | What more can the attacker do if nothing changes? |
| "Need for evidence preservation" | What record is needed, and could the action destroy it? |
| "Service availability" | What does the business lose while a system is off? |
| "Time and resources needed to implement the strategy" | Can the team actually carry it out now? |
| "Effectiveness of the strategy (e.g., partial containment, full containment)" | Does it stop the spread, or only slow it? |
| "Duration of the solution" | How long is the measure meant to stay in place? |

Rev. 3 keeps the last factor: the duration of a containment measure, "an emergency workaround that must be removed within hours, a temporary workaround to be removed within two weeks, or a permanent solution."

> [!NOTE]
> "Unplug it right away" is not a rule. Disconnecting a system is one containment option among several. Which one fits depends on criteria the team set beforehand: the damage still possible, the evidence needed, and what the business loses while the system is down.

## Every Containment Choice Is a Trade-off

Rev. 3 (RS.MA-03) recommends that teams "Select incident response strategies for active incidents by balancing the need to quickly recover from an incident with the need to observe the attacker or conduct a more thorough investigation." Its note is short: "Every response strategy decision has trade-offs."

Observing instead of containing is one such choice, and Rev. 3 treats it with caution. Some organizations redirect an attacker to a sandbox to watch what they do, which delays containment and eradication. Rev. 3 (RS.MI) says the team "should first discuss the feasibility of this strategy with the legal department before executing it. The intentional delay can be dangerous because an attacker could escalate unauthorized access or compromise other systems."

Timing cuts both ways. The [CISA incident and vulnerability response playbooks](https://www.cisa.gov/sites/default/files/publications/Federal_Government_Cybersecurity_Incident_and_Vulnerability_Response_Playbooks_508C.pdf) (p. 14): "Containment is challenging because defenders must be as complete as possible in identifying adversary activity, while considering the risk of allowing the adversary to persist until the full scope of the compromise can be determined." The same page asks defenders to "develop as complete a picture as possible of the attacker's capabilities and potential reactions to avoid 'tipping off' the adversary."

Disconnection is not a guarantee either. The earlier guide (§3.3.1): "Handlers should not assume that just because a host has been disconnected from the network, further damage to the host has been prevented." [RFC 3227](https://www.rfc-editor.org/rfc/rfc3227.html), the Best Current Practice on collecting evidence, warns in §2.2 that "simply disconnecting or filtering from the network may trigger "deadman switches" that detect when they're off the net and wipe evidence."

Finally, the goal is limiting harm, not catching the attacker. The earlier guide (§3.3.3): "Identifying an attacking host can be a time-consuming and futile process that can prevent a team from achieving its primary goal—minimizing the business impact."

Fast, reversible containment for stolen cloud sessions, with human approval kept for destructive steps, is discussed in [Defending Against Autonomous AI Attacks](/blog/2026/12/04/defending-against-autonomous-ai-driven-attacks/) and [Identity-First Cloud Detection and Response](/blog/2026/12/06/identity-first-cloud-detection-and-response/).

## Keep the Evidence While You Act

Not every incident ends in court, but the data still matters. Rev. 3 (RS.AN-07): "Formal evidence gathering and handling using chain-of-custody procedures might not be performed for every incident that occurs (e.g., most malware incidents will not result in prosecution). However, collected incident data is still considered evidence".

Record what is done, as it is done. The CSF 2.0 outcome RS.AN-06, as Rev. 3 lists it: "Actions performed during an investigation are recorded, and the records' integrity and provenance are preserved". The earlier guide (§3.2.5) gave a practical way to manage it: "Whenever possible, handlers should work in teams of at least two: one person can record and log events while the other person performs the technical tasks."

Collect in the right order. RFC 3227 §2.1: "When collecting evidence you should proceed from the volatile to the less volatile." Its example order:

```text
1. registers, cache
2. routing table, arp cache, process table,
   kernel statistics, memory
3. temporary file systems
4. disk
5. remote logging and monitoring data that is
   relevant to the system in question
6. physical configuration, network topology
7. archival media
```

Its guiding principles (§2): "When confronted with a choice between collection and analysis you should do collection first and analysis later." And §2.2: "Don't shutdown until you've completed evidence collection." Everything in the first two lines disappears when the machine powers off.

> [!WARNING]
> "Clean it up first, investigate later" loses the record. Deleting the malware or rebooting the machine destroys the record of what happened. Collect first, in order of volatility, then change the system.

Forensic technique itself is beyond this post; [NIST SP 800-86](https://doi.org/10.6028/NIST.SP.800-86) is NIST's guide to integrating forensic techniques into incident response.

## Eradication: Remove Every Foothold

Rev. 3 (RS.MI-02): "Eradication refers to mitigating an incident's effects. After containment, eradication may be necessary to eliminate persistence mechanisms and entry points, such as deleting malware, disabling breached user accounts, and identifying and mitigating all exploited vulnerabilities." Its recommendation is about breadth: "Identify all affected hosts and services within the organization so that all flaws and weaknesses can be remediated."

Removing the visible symptom is not enough. Rev. 3 (RS.AN-03) asks teams to "Analyze the incident to find the underlying or systemic root causes." Resetting one stolen password does not fix the weakness that exposed it, and patching a server does not undo access keys the attacker already copied.

Eradication isn't finished until the way in is closed and every account, key and backdoor the attacker could reuse is gone. Otherwise the same attacker returns by the same door.

## Recovery: Back to Normal, Carefully

Rev. 3 describes recovery in its notes on the Recover Function: "Recovery operations include restoring systems from clean backups, rebuilding systems, replacing compromised files with clean versions, installing patches, changing passwords, and tightening security controls."

The word "clean" carries the weight. A backup taken after the attacker got in may carry their tools back into production. The CSF 2.0 outcome RC.RP-03 reads: "The integrity of backups and other restoration assets is verified before using them for restoration", and Rev. 3's recommendation for it: "Check restoration assets for indicators of compromise, file corruption, and other integrity issues before use." The same applies to the result (RC.RP-05): "Check restored assets for indicators of compromise, and remediate the root causes of the incident before production use."

Order and ownership matter too. Rev. 3's recommendations for RC.RP-04:

- "Validate that essential services are restored in the appropriate order."
- "Work with system owners to confirm the successful restoration of systems and the return to normal operations."
- "Monitor the performance of restored systems to verify the adequacy of the restoration."

Timing is a decision of its own. Rev. 3 (RS.MA-05): "Take the possible operational disruption of incident recovery activities into account to determine when recovery should be initiated."

Large incidents recover in stages. The earlier guide (§3.3.4) suggested that early phases bring "relatively quick (days to weeks) high value changes" and later phases "longer-term changes". [NIST SP 800-184](https://doi.org/10.6028/NIST.SP.800-184), the guide to cybersecurity event recovery, likewise splits recovery into a tactical and a strategic phase.

Recovery ends on purpose, not by drifting back to normal. CSF 2.0 outcome RC.RP-06: "The end of incident recovery is declared based on criteria, and incident-related documentation is completed". That documentation is what the next post builds on.

## Try It: Volatile Data and an Evidence Log

On macOS, list a few running processes with their full start times. This is one run's output; yours will show your own processes and times:

```bash
ps -axo pid,ppid,user,lstart,comm | head -3
```

```text
  PID  PPID USER             STARTED                      COMM
    1     0 root             Sat Nov 21 19:42:48 2026     /sbin/launchd
  539     1 root             Sat Nov 21 19:43:59 2026     /usr/libexec/logd
```

This is the process table, near the top of RFC 3227's order of volatility. It exists only while the machine runs: power the machine off and it is gone. That is why it is captured before a shutdown, not after.

When something is collected, it is logged. The earlier guide (§3.3.2) lists what an evidence log should hold: identifying information about the system, who collected or handled the evidence, the time and date (including time zone) of each handling, and where the evidence was stored. A hypothetical entry, with placeholders:

```text
Item:       memory capture, laptop-17.example.com
            (serial and MAC address from the asset list)
Collected:  A. Responder, witnessed by B. Responder
When:       YYYY-MM-DD hh:mm UTC
Stored:     evidence locker 2, case folder 0004
SHA-256:    <digest recorded at collection>
```

A digest recorded at collection lets anyone check later that the file hasn't changed. Try it on a scratch file:

```bash
echo 'placeholder evidence file for a demo' \
  > memory-host-a.img.placeholder
shasum -a 256 memory-host-a.img.placeholder
```

This prints a 64-hex-digit SHA-256 digest followed by the file name. Running it again later and getting the same digest shows the file is unchanged.

## What to Take Away

- Containment stops the spread; most incidents need some.
- Pick containment by criteria agreed in advance, not by reflex.
- Every strategy trades speed of recovery against observing and investigating.
- Watching an attacker instead of containing: consult legal first; it carries risk.
- A disconnected host can still be damaged.
- Stay on limiting harm, not tracing the attacker.
- Record every action; collect evidence before analysis, most volatile first.
- Eradication removes every foothold and fixes the root cause.
- Verify backups before restoring and restored systems before production.
- Restore in order, with system owners, and declare the end of recovery by criteria.

**Go deeper** (part of a paid plan): the [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response) and [Digital forensics](https://quiz.cswithvarun.com/#/cyber-security/digital-forensics) topics, the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach), whose containment step keeps the evidence while containing, and the blog quiz on [Identity-First Cloud Detection and Response](https://quiz.cswithvarun.com/#/blog/identity-first-cdr).

**Next in this series:** [*Incident Response 101: After the Incident, Lessons Learned and Reporting*](/blog/2026/12/09/incident-response-101-after-the-incident/), on writing it up, learning from it and telling the right people.
