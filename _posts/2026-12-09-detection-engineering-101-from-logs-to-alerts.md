---
layout: post
title: "Detection Engineering 101: From Logs to Alerts"
date: 2026-12-09 06:24:00 +0530
tags: [Detection Engineering, Detection Engineering 101, Security, Logging, Fundamentals]
description: "What detection engineering is, how an event becomes a log entry, a correlated finding and finally an alert, why an alert is a question rather than an incident, and the two basic ways of detecting: matching known patterns and spotting departures from normal."
excerpt: "What detection engineering is, how an event becomes a log entry, a correlated finding and finally an alert, why an alert is a question rather than an incident, and the two basic ways of detecting: matching known patterns and spotting departures from normal."
series: detection-engineering-101
---

*This is the first post in Detection Engineering 101, a five-part series for students and developers who are new to security monitoring. It starts with the path from a log entry to an alert; later posts cover log sources, writing rules, tuning them, and testing and maintaining them as code.*

Every system writes down what happens on it: a user signs in, a program starts, a request is answered. Almost all of it is routine. Somewhere in that stream, an attacker's actions are written down too, in the same format and often in the same file.

Detection is the work of finding those few entries and raising them to a person who can act. This post follows one event from the moment it happens to the moment it becomes an alert, explains why an alert is the start of an investigation rather than its conclusion, and names the two basic ways a rule can decide that something is worth a look.

## What Detection Engineering Is

NIST's Cybersecurity Framework, [CSF 2.0](https://doi.org/10.6028/NIST.CSWP.29), gives detection a function of its own: "DETECT (DE) — Possible cybersecurity attacks and compromises are found and analyzed. DETECT enables the timely discovery and analysis of anomalies, indicators of compromise, and other potentially adverse events that may indicate that cybersecurity attacks and incidents are occurring."

Its two categories split the job in two, and this series follows the same split:

- **Continuous Monitoring (DE.CM):** "Assets are monitored to find anomalies, indicators of compromise, and other potentially adverse events".
- **Adverse Event Analysis (DE.AE):** "Anomalies, indicators of compromise, and other potentially adverse events are analyzed to characterize the events and detect cybersecurity incidents".

The framework doesn't define "detection engineering" itself. In plain words, it is the work of deciding what to look for, writing that down as a rule that runs over logs, and keeping the rule accurate over time.

> [!NOTE]
> Detection is not a product that is bought and switched on. A monitoring tool runs rules. Someone still has to decide what each rule looks for, check that the logs it needs exist, and fix it when it misfires.

## Events, Logs and Log Entries

NIST's incident response guide, [SP 800-61 Rev. 3 §1](https://doi.org/10.6028/NIST.SP.800-61r3), defines the raw material: "an event is any observable occurrence that involves computing assets, including physical and virtual platforms, networks, services, and cloud environments. Examples of events are user login attempts, the installation of software updates, and an application responding to a transaction request."

NIST's guide to log management, [SP 800-92 §2](https://doi.org/10.6028/NIST.SP.800-92), says where events are kept: "A log is a record of the events occurring within an organization's systems and networks. Logs are composed of log entries; each entry contains information related to a specific event that has occurred within a system or network."

Some events matter more than others. SP 800-61 Rev. 3 calls them **adverse events**: "Adverse events are any events associated with a negative consequence regardless of cause". Most log entries record nothing of the kind. Every login is an event, including the thousands that are fine. Detection is the work of finding the few that matter among them.

## The Path From an Event to an Alert

SP 800-92 §3.1 describes a log management infrastructure in three tiers: log generation (the hosts that produce log data), log analysis and storage, and log monitoring. Of the middle tier it says: "The second tier is composed of one or more log servers that receive log data or copies of log data from the hosts in the first tier." Servers that receive logs from many hosts "are sometimes called collectors or aggregators."

```text
 Tier 1: log generation
   [ hosts ]  [ applications ]  [ firewalls ]
        |            |               |
        +------------+---------------+
                     |
                     v
 Tier 2: log analysis and storage
   [ collector ]  normalize, store
        |
        v
   [ rules ]      correlate, raise alerts
        |
        v
 Tier 3: log monitoring
   [ console ]    an analyst reviews
```

Two steps in the middle turn a pile of entries into something a rule can use. Both are defined in SP 800-92 §3.2.

**Normalization** makes entries from different sources look alike: "In log normalization, each log data field is converted to a particular data representation and categorized consistently." Once every source writes its time and user name the same way, one rule can read them all.

**Correlation** joins entries that belong together: "Event correlation is finding relationships between two or more log entries." The same section explains where alerts come from: "If correlation is performed through automated methods, generally the result of successful correlation is a new log entry that brings together the pieces of information into a single place. Depending on the nature of that information, the infrastructure might also generate an alert to indicate that the identified event needs further investigation."

Correlating across sources is an outcome in its own right in CSF 2.0: "DE.AE-03: Information is correlated from multiple sources". For the tools that do this work, SP 800-61 Rev. 3 recommends that organizations "Use tools (e.g., security information and event management [SIEM]; security orchestration, automation, and response [SOAR]) to continuously monitor log events for known malicious and suspicious activity and to generate reports on their findings."

## An Alert Is a Question, Not an Answer

Read SP 800-92's wording again: an alert indicates that an event "needs further investigation." It doesn't say an attack took place.

Declaring an incident is a separate decision, made later and by different criteria. SP 800-61 Rev. 3 (Table 3) lists it as its own outcome, "DE.AE-08 Incidents are declared when adverse events meet the defined incident criteria", and recommends that teams "Apply incident criteria to known and assumed characteristics of analyzed activity, and consider known false positives to determine whether an incident should be declared."

> [!WARNING]
> "The alert fired, so we were attacked" skips a step. An alert means a rule matched. Whether anything bad happened is what the analyst finds out next.

What happens once an incident is declared (triage, containment, recovery) belongs to the Incident Response 101 series. This series stays on the detection side: making sure the right questions get asked.

## Two Ways to Detect: Known Patterns and Departures From Normal

NIST's guide to intrusion detection and prevention systems, [SP 800-94](https://doi.org/10.6028/NIST.SP.800-94), names two basic methods. It is written about intrusion detection products, but its definitions describe rules over logs just as well; among its own examples of a signature is "An operating system log entry with a status code value of 645, which indicates that the host's auditing has been disabled."

**Signature-based detection** (§2.3.1): "A signature is a pattern that corresponds to a known threat. Signature-based detection is the process of comparing signatures against observed events to identify possible incidents." Its limit is the other side of that strength. It is "very effective at detecting known threats but largely ineffective at detecting previously unknown threats, threats disguised by the use of evasion techniques, and many variants of known threats." A rule that looks for one file name misses the same program under another name.

**Anomaly-based detection** (§2.3.2): "Anomaly-based detection is the process of comparing definitions of what activity is considered normal against observed events to identify significant deviations." It can catch what no one has written a signature for; SP 800-94 says these methods "can be very effective at detecting previously unknown threats." The cost is noise: "Anomaly-based IDPS products often produce many false positives because of benign activity that deviates significantly from profiles, especially in more diverse or dynamic environments."

| Method | Compares events with | Good at | Weak at |
| --- | --- | --- | --- |
| Signature-based | Patterns of known threats | Known threats | Unknown threats and variants |
| Anomaly-based | A profile of normal activity | Previously unknown threats | Benign activity that looks unusual |

Most rules in this series are of the first kind, but written about behaviors (a scheduled task created, many accounts failing with one password) rather than about a single file name. Post 3 writes one.

## What a Missing Log Can't Tell You

No rule can match an event that was never logged. The OWASP Top 10 entry [A09:2025 Security Logging & Alerting Failures](https://owasp.org/Top10/2025/A09_2025-Security_Logging_and_Alerting_Failures/) puts it directly: "Without logging and monitoring, attacks and breaches cannot be detected". Among the failures it lists: "Auditable events, such as logins, failed logins, and high-value transactions, are not logged or logged inconsistently (for instance, only logging successful logins, but not failed attempts)."

A rule that counts failed logins in such an application never fires, however many passwords are guessed. It isn't wrong; it is blind.

That changes how a quiet console should be read. A quiet console can mean nothing happened, or that the rule never saw the log it needed. Post 5 shows how to tell the two apart. For one cloud platform's audit and network logs, and what each records, see [AWS Cloud Security 101: Logging and Detection](/blog/2026/12/08/aws-security-101-logging-and-detection/).

## Try It: One Event, One Log Entry, One Search

On a Mac, the built-in `logger` command writes a message to the system log, and `log show` searches it. Nothing needs installing, and the entry is harmless.

Write an entry:

```bash
logger "demo: test event for log search"
```

Then search the last minute of the log for it. The search condition goes in a shell variable to keep the line short:

```bash
q='eventMessage CONTAINS "test event for log search"'
log show --last 1m --predicate "$q" --style syslog
```

The output starts with a header line, then gives one line per matching entry: a timestamp, the host name, the process name with its process ID in brackets (`logger[…]`), and the message, `demo: test event for log search`. If other matching entries were written in that minute, they appear too; post 4 returns to that.

Change `--style syslog` to `--style json` and the same entry comes back as named fields. An excerpt, with the timestamps, IDs and other fields left out:

```text
  "messageType" : "Default",
  "eventType" : "logEvent",
  "subsystem" : "",
  "category" : "",
  "processImagePath" : "\/usr\/bin\/logger",
  "eventMessage" : "demo: test event for log search",
```

That is the whole path in miniature. The `logger` command was the event; the JSON object is the log entry, with fields a rule can read; and the `--predicate` condition is the smallest possible rule, a pattern compared against one field. Everything later in this series builds on that last idea.

## What to Take Away

- Detection engineering is deciding what to look for, writing it as a rule over logs, and keeping that rule accurate.
- An event is anything observable; a log entry records one. Most events are harmless.
- Logs are collected, normalized and correlated; an alert marks something that "needs further investigation."
- An alert means a rule matched. Declaring an incident is a separate decision.
- Signature-based rules catch known patterns and miss variants; anomaly-based ones catch the unusual and raise false positives.
- No log, no detection: a quiet console is not proof that nothing happened.

**Go deeper** (part of a paid plan): the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach), whose detection step correlates two sign-ins and a mailbox rule into one alert, and the topic [Security operations and monitoring](https://quiz.cswithvarun.com/#/cyber-security/security-operations).

**Next in this series:** [*Detection Engineering 101: Log Sources and What They Can Show*](/blog/2026/12/09/detection-engineering-101-log-sources/), on the main kinds of logs, what each can and can't show, and why clocks and log protection matter before any rule is written.
