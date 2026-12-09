---
layout: post
title: "Incident Response 101: From an Alert to a Declared Incident"
date: 2026-12-09 06:20:00 +0530
tags: [Incident Response, Incident Response 101, Detection, Triage, Logging]
description: "Where signs of an incident come from, why an alert isn't yet an incident, how a responder validates an alert by correlating sources, declares an incident against criteria, estimates its scope and prioritizes it by impact rather than arrival time, and why a timestamp without a time zone is a trap."
excerpt: "Where signs of an incident come from, why an alert isn't yet an incident, how a responder validates an alert by correlating sources, declares an incident against criteria, estimates its scope and prioritizes it by impact rather than arrival time, and why a timestamp without a time zone is a trap."
series: incident-response-101
---

*Previously in this series: [Incident Response 101: Preparing Before Anything Happens](/blog/2026/12/09/incident-response-101-preparation/), on the inventories, logs, clocks, backups, contacts and exercises that have to exist before anything goes wrong.*

Preparation leaves an organization with logs being kept, a way for people to report problems and a team that knows who to call. Sooner or later something shows up: an alert, an odd log entry, a message from a customer. The second classic phase, **detection and analysis**, is what happens between that first sign and a decision that there is an incident, how far it reaches and how urgent it is.

In NIST's current guidance, [SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3) (Table 1), this phase maps to the CSF 2.0 **Detect** Function, plus the Improvement Category of **Identify**.

This post covers where the signs come from, why an accurate sign can still be harmless, how a responder checks one against other sources, and how a confirmed incident is scoped, prioritized and written down from the first minute.

## Where the Signs Come From

Rev. 3 (Table 3) describes the Detect Function this way: "The Detect Function encompasses all of the monitoring and analysis activities performed to find and characterize potentially adverse events and, in turn, find cybersecurity incidents."

The earlier guide, now withdrawn, [SP 800-61 Rev. 2](https://doi.org/10.6028/NIST.SP.800-61r2) §3.2.2, splits the signs into two kinds:

| Sign | Definition (Rev. 2 §3.2.2) |
| --- | --- |
| **Precursor** | "a sign that an incident may occur in the future" |
| **Indicator** | "a sign that an incident may have occurred or may be occurring now" |

A precursor gives a chance to act before anything happens, but the same section warns: "Most attacks do not have any identifiable or detectable precursors from the target's perspective."

The earlier guide (§3.2.3) lists the common sources as "computer security software alerts, logs, publicly available information, and people". Rev. 3 (RS.MA-02) asks organizations to "Have mechanisms in place for third parties to report possible incidents that involve the organization", and gives an example: "the organization might be contacted by a party claiming that its systems are being attacked by a system at the organization."

An incident may first be noticed by a person: a user, a customer, a partner or a provider. A report from outside is a source like any alert, and it goes through the same checks.

## An Alert Is Not Yet an Incident

A sign can be accurate and still harmless. The earlier guide, now withdrawn (§3.2.4): "Even if an indicator is accurate, it does not necessarily mean that an incident has occurred. Some indicators, such as a server crash or modification of critical files, could happen for several reasons other than a security incident, including human error." Rev. 3 (DE.AE) puts it more briefly: "Anomalies may have benign or malicious foundations."

There are also far more signs than people to look at them. Rev. 3 (DE.AE): "The volume of potentially adverse events to be analyzed is generally quite high, so organizations should rely on technical solutions that filter large event datasets down to a subset that is suitable for human viewing and analysis."

Every detection tool raises some alerts on harmless activity. The responder's job is to check each one; tuning the tool to raise fewer is a separate, ongoing job, the subject of the planned Detection Engineering 101 series.

The step from "something odd happened" to "this is an incident" is a decision, made against criteria written in advance. The CSF 2.0 outcome (DE.AE-08) is "Incidents are declared when adverse events meet the defined incident criteria", and Rev. 3's recommendation for it is to "Apply incident criteria to known and assumed characteristics of analyzed activity, and consider known false positives to determine whether an incident should be declared."

```text
sign ──> check against other sources ──> meets the criteria?
                                               │
                     no: record and close <────┤
                                               │
     yes: declare, then scope, prioritize <────┘
          and keep the record
```

## Validate by Correlating

One source rarely tells the whole story. The CSF 2.0 outcome DE.AE-03 is "Information is correlated from multiple sources", and the earlier guide, now withdrawn (§3.2.4), shows why with an example: "a firewall log may have the source IP address that was used, whereas an application log may contain a username. A network IDPS may detect that an attack was launched against a particular host, but it may not know if the attack was successful."

Suppose an alert reports many failed sign-ins to `app.example.com` from `192.0.2.10`. On its own it says little. The application's log might show whether any of those attempts succeeded and for which account; a later sign-in from the same address to another system would change the picture again. Each source answers a question the others can't.

Correlating only works if the responder knows what normal looks like. The same section: "Incident response team members should study networks, systems, and applications to understand what their normal behavior is so that abnormal behavior can be recognized more easily."

It also depends on the clocks agreeing. The earlier guide, now withdrawn, again: "it is preferable to have consistent timestamps in logs—for example, to have three logs that show an attack occurred at 12:07:01 a.m., rather than logs that list the attack as occurring at 12:07:01, 12:10:35, and 11:07:06." Clocks that drift apart are one problem; time zones are another, and the Try It section below shows how easily they hide.

## How Big Is It? Scope Before Action

Once an incident is declared, the next question is how far it reaches. The earlier guide, now withdrawn (§3.2.4), says the initial analysis should determine "the incident's scope, such as which networks, systems, or applications are affected; who or what originated the incident; and how the incident is occurring".

Rev. 3 (RS.AN-08) is frank about the difficulty: "Determining the incident's magnitude is often one of the most challenging aspects of incident response." Its recommendation: "Look for indicators of compromise, evidence of persistence, and other signs of an incident on both the assets known to be targeted and other potential targets."

> [!WARNING]
> The first affected system is where the investigation starts, not where it ends. Rev. 3 (RS.AN-08) on skipping the search, or doing it superficially: it "may cause underestimation of the incident's magnitude, thus allowing the incident to continue indefinitely on other targets without the organization's knowledge or monitoring."

Scope also shapes the next phase: containment that covers one machine while the same access exists on three others stops nothing. Post 4 picks up from here.

## Prioritize by Impact, Not by Arrival

Incidents can overlap, and the people to handle them are limited. Rev. 3 (RS.MA): "Because of resource limitations, incidents should not be handled on a first-come, first-served basis." Triage, prioritization, escalation and elevation should instead follow a set of risk evaluation factors, and Rev. 3 gives examples: "asset criticality, functional impact of the incident, data impact of the incident, stage of observed activity, threat actor characterization, and recoverability."

So a report that arrives second can go first. A minor problem on a test system reported at 09:00 can wait behind a report at 09:10 that involves the system customers pay through.

Two words that sound alike mean different things here. Rev. 3 (RS.MA-04): "Escalation generally refers to increasing resources or time frames, while elevation usually indicates involving a higher level of management in the response efforts." Adding analysts is escalation; briefing senior management is elevation. Rev. 3 (RS.MA-01) also suggests: "Consider designating an incident lead for each incident."

**Start the record now.** The earlier guide, now withdrawn (§3.2.5): "An incident response team that suspects that an incident has occurred should immediately start recording all facts regarding the incident." Its footnote sets the tone of that record: "Incident handlers should log only the facts regarding the incident, not personal opinions or conclusions." An entry such as "10:42 UTC: account disabled by the on-call analyst" belongs there; a guess about why someone acted belongs, if anywhere, in the report written afterward (post 5).

## Try It: Timestamps That Can't Be Lined Up

Different sources write time differently, even on one machine. These commands ran on a Mac; the output below is from one run, so your times will differ, and the output shapes can differ between macOS versions. First, the same moment in UTC and in local time:

```bash
date -u +%Y-%m-%dT%H:%M:%SZ
date +%Y-%m-%dT%H:%M:%S%z
```

```text
2026-12-08T17:52:48Z
2026-12-08T23:22:48+0530
```

The `Z` means UTC, and `+0530` says local time is five and a half hours ahead of it. Both lines are unambiguous because each carries its zone.

The system log carries one too. After a header line, each line of `log show --last 1m --style syslog` begins like this (shortened here):

```text
2026-12-08 23:21:49.062722+0530  localhost kernel[0]: …
```

Date, time to the microsecond and the UTC offset. The login history from `last -3` is different (the user name is replaced here with a placeholder):

```text
<user>      ttys008                         Sun  6 Dec 22:03 - 22:03  (00:00)
```

No year and no time zone. Read on its own, "22:03" could be any of several moments depending on the zone it was written in.

Before two sources can be lined up, each timestamp is converted to one zone, usually UTC. With the offset known, macOS's `date` can do it:

```bash
TZ=UTC date -j -f '%Y-%m-%d %H:%M:%S%z' \
  '2026-12-08 23:21:49+0530' '+%Y-%m-%dT%H:%M:%SZ'
```

```text
2026-12-08T17:51:49Z
```

For a source like the login history, the responder has to establish the zone and year from how the system is configured, and write down in the incident record that the source omits them and how they were worked out.

> [!NOTE]
> Converting to one zone doesn't fix a clock that was simply wrong. That is why preparation (post 2) keeps clocks synchronized; during the incident, the most that can be done is to note any known offset in the record.

For what a cloud account's logs record, and how detections for stolen cloud sessions are written, see [AWS Cloud Security 101: Logging and Detection](/blog/2026/12/08/aws-security-101-logging-and-detection/) and [Identity-First Cloud Detection and Response](/blog/2026/12/06/identity-first-cloud-detection-and-response/).

## What to Take Away

- Signs come from tools, logs, public information and people; a report from outside is a source like any alert.
- An accurate indicator isn't yet an incident. An incident is declared when the activity meets criteria set in advance.
- Validate by correlating sources, against a known picture of normal, with timestamps converted to one zone.
- The first affected system is where scoping starts: look for the same signs on other likely targets.
- Prioritize by impact, not by arrival. Escalation adds resources; elevation brings in management.
- Start a factual, timed record as soon as an incident is suspected.

**Go deeper** (part of a paid plan): the [Security operations and monitoring](https://quiz.cswithvarun.com/#/cyber-security/security-operations) and [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response) topics, the [AWS Cloud Security 101: Logging and detection on AWS](https://quiz.cswithvarun.com/#/blog/aws-logging-detection) quiz, and the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach), which follows one incident through to its detection, containment and lessons learned.

**Next in this series:** [*Incident Response 101: Containment, Eradication and Recovery*](/blog/2026/12/09/incident-response-101-containment-eradication-recovery/), on stopping an incident from spreading without destroying the evidence, removing what the attacker left, and bringing systems back clean.
