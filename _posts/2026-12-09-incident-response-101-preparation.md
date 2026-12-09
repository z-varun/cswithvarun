---
layout: post
title: "Incident Response 101: Preparing Before Anything Happens"
date: 2026-12-09 06:10:00 +0530
tags: [Incident Response, Incident Response 101, NIST, Backups, Tabletop Exercises]
description: "What has to exist before an incident for the response to work: an inventory of what you own, logs that are already being kept, backups that have been tested, contacts and an out-of-band channel, a way for outsiders to report problems, and exercises that find the gaps."
excerpt: "What has to exist before an incident for the response to work: an inventory of what you own, logs that are already being kept, backups that have been tested, contacts and an out-of-band channel, a way for outsiders to report problems, and exercises that find the gaps."
series: incident-response-101
---

*Previously in this series: [Incident Response 101: What Counts as an Incident, and Who Responds](/blog/2026/12/09/incident-response-101-what-is-an-incident/), on the difference between an event and an incident, the four classic phases of a response, and the people and documents that organize it.*

The first of the four phases is preparation. It is the only one that happens before anything has gone wrong, and it decides how much the other three can do. A responder can't search logs that were never kept, restore a backup that doesn't work, or call a provider whose number nobody wrote down.

In the CSF 2.0 view of NIST's current guidance, [SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3), preparation maps to the Govern, Identify (all Categories) and Protect Functions (Table 1).

This post covers what has to exist beforehand: an inventory, logs, backups, contacts and a safe channel, a way for outsiders to report problems, and the exercises that show what is still missing.

## Preparation Sits Outside the Response

Rev. 3 §2.1 draws the line clearly: "the preparation activities of Govern, Identify, and Protect are not part of the incident response itself. Rather, they are much broader cybersecurity risk management activities that also support incident response."

The guide's table for this part of its profile says the same from another side (§3.1): "Most of the CSF elements in this part of the Profile are not specific to executing incident response activities, so they have lower priorities with respect to incident response". The same note adds that this "does not imply that they are unnecessary for organizations to achieve".

So preparation is mostly ordinary security and IT work that a response will later depend on. The earlier guide, now withdrawn ([SP 800-61 Rev. 2](https://doi.org/10.6028/NIST.SP.800-61r2) §3.1), split it in two: being ready to respond, and "preventing incidents by ensuring that systems, networks, and applications are sufficiently secure".

Most of preparation is knowing what you have, writing down who decides what, and checking that logs and backups really exist before they are needed. Buying tools is a small part of it.

## Know What You Have

Early in an incident, responders need to answer "what is this system?" and "what else could be affected?". Rev. 3 (ID.AM, N1): "All asset management information can be helpful to incident responders in many ways, such as understanding the impact of an incident, identifying other assets that may be targeted, and prioritizing response and recovery efforts."

Three kinds of record help:

- **A data inventory.** Rev. 3 (ID.AM-07, R1): "Having data inventories that include data classifications, owners, and logical and physical locations should provide valuable information on what data may have been involved in an incident." Without one, "did the attacker reach customer data?" is hard to answer.
- **Dependencies on outside providers.** Rev. 3 (GV.OC-05, N1): "Understanding critical dependencies on external resources (e.g., cloud-based hosting providers and managed service providers) can aid in prioritizing response and recovery efforts." Knowing which provider runs what, and how to reach its support, belongs here.
- **Requirements known in advance.** Rev. 3 (GV.OC-03, R1): "Cybersecurity requirements should include all requirements related to incident notifications, data breach reporting, and other aspects of incident response."

Notification rules exist in many places and sectors, and they differ from one to the next. Contracts can add more. The time to find out which ones apply is before an incident, not in the middle of one.

## Logs and Backups, Before They Are Needed

Rev. 3 (PR.PS-04, N1): "Logs are particularly important for recording and preserving information that is vital to incident detection, response, and recovery activities."

Two details from the earlier guide, now withdrawn (Rev. 2 §3.2.4), explain why logs have to be set up well ahead of time:

- **Retention.** Logs must be kept long enough, because "incidents may not be discovered until days, weeks, or even months later". How long depends on the organization; the guide gives no single figure.
- **Clocks.** "Event correlation will be more complicated if the devices reporting events have inconsistent clock settings." Keeping clocks in sync is a preparation task. The next post shows why it matters.

For what a cloud account can record, see [AWS Cloud Security 101: Logging and Detection](/blog/2026/12/08/aws-security-101-logging-and-detection/).

Backups are the other half. The CSF 2.0 outcome, [CSWP 29](https://doi.org/10.6028/NIST.CSWP.29) PR.DS-11, reads "Backups of data are created, protected, maintained, and tested". Rev. 3 rates it High for incident response, with the note "Backups can be particularly important for recovery purposes when data integrity or availability is affected." (N1).

Each of the four verbs is a separate check. A backup that was created but never tested may not restore. A backup that isn't protected may be lost along with everything else.

> [!WARNING]
> A backup counts only if it has been restored in a test, and if an attacker who reaches the network can't delete or encrypt it.

## People, Contacts and a Channel the Attacker Can't Read

When an incident starts, nobody should be searching for phone numbers. The earlier guide's preparation list (Rev. 2 §3.1.1) starts with "Contact information for team members and others within and outside the organization (primary and backup contacts)".

A contact sheet can be as simple as this sample, with roles only and placeholder entries:

```text
Role                 Primary              Backup
Incident lead        name, phone          name, phone
Technical lead       name, phone          name, phone
Legal                name, phone          name, phone
Communications       name, phone          name, phone
Hosting provider     support route        account ID
Out-of-band bridge   phone bridge number, agreed in advance
Reporting inbox      whoever reads it, and their backup
```

Authority belongs on the same list. Rev. 3 (GV.RR-02, R2): "All appropriate individuals or parties should be designated the authority necessary to fulfill their incident response-related responsibilities." A responder who has to ask permission before taking a server offline loses time the incident may not allow.

Then there is the question of how the team talks. The same Rev. 2 section: "An organization should have multiple (separate and different) communication and coordination mechanisms in case of failure of one mechanism."

That matters most when the attacker may be inside the organization's own email or chat. CISA's [Cybersecurity Incident & Vulnerability Response Playbooks](https://www.cisa.gov/sites/default/files/publications/Federal_Government_Cybersecurity_Incident_and_Vulnerability_Response_Playbooks_508C.pdf), written for US federal agencies, give general operational-security advice that applies widely. Their "Operational Security" section tells responders to avoid tipping off an attacker: for example, not submitting malware samples to a public analysis service, and not telling users about compromised machines by email. Their preparation checklist (Appendix C, item 7b) puts it as a task: "Develop method to notify users of compromised systems via phone rather than email."

If the attacker may be inside email or chat, the response needs a channel agreed in advance that doesn't run through the compromised systems.

## A Way for Others to Tell You

The first sign of an incident can come from outside: a customer, a partner, another organization's security team. Rev. 3 (RS.MA-02, R2): "Have mechanisms in place for third parties to report possible incidents that involve the organization. Reports should be carefully monitored and taken seriously."

The earlier guide, now withdrawn (Rev. 2 §3.1.1), also wanted several reporting mechanisms for users, and "at least one mechanism should permit people to report incidents anonymously".

One public channel is a `security.txt` file. [RFC 9116](https://www.rfc-editor.org/rfc/rfc9116.html) (Abstract) defines "a machine-parsable format ("security.txt") to help organizations describe their vulnerability disclosure practices to make it easier for researchers to report vulnerabilities." It lives at `/.well-known/security.txt` on a website (§3). Two fields are required: `Contact`, which "MUST always be present" (§2.5.3), and `Expires` (§2.5.5), the date after which the file should be treated as stale. The RFC recommends that date be "less than a year into the future", so renewing it is a recurring task.

> [!NOTE]
> A `security.txt` file tells outsiders where to send a security report. Someone still has to read that inbox and route what arrives into the response process.

## Exercises Find the Gaps

A plan that has never been tried has gaps nobody has seen yet. Rev. 3 (ID.IM-02, N1): "Incident response exercises and tests may provide helpful information for program evaluation and prepare staff and involved third parties (e.g., critical service providers and product suppliers) for future incident response activities."

NIST's guide to exercises, [SP 800-84](https://doi.org/10.6028/NIST.SP.800-84) (Executive Summary), describes two widely used types:

| Type | SP 800-84's description |
| --- | --- |
| Tabletop | "discussion-based exercises where personnel meet in a classroom setting or in breakout groups to discuss their roles during an emergency and their responses to a particular emergency situation" |
| Functional | "allow personnel to validate their operational readiness for emergencies by performing their duties in a simulated operational environment" |

A tabletop asks "who would do what?" and can find missing decisions: nobody knew who could approve taking a service down, or which provider to call. A functional exercise has people actually carry out their duties, so it finds things that only fail when tried, such as a phone bridge nobody can join or a restore that takes far longer than expected.

What an exercise finds should change the plan. Rev. 3 (ID.IM-04, R2): "Review and update all cybersecurity plans periodically or when a need for significant improvements is identified."

## Try It: Check for a security.txt File

You can check whether a site publishes a `security.txt` file with `curl`. This request asks only for the status code and content type:

```bash
curl -sS -o /dev/null \
  -w "%{http_code} %{content_type}\n" \
  https://www.cswithvarun.com/.well-known/security.txt
```

```text
200 text/plain; charset=utf-8
```

The file exists, with the `text/plain` type the RFC requires. To list only the field names, without printing any values:

```bash
curl -sS \
  https://www.cswithvarun.com/.well-known/security.txt \
  | cut -d: -f1
```

```text
Canonical
Canonical
Contact
Expires
Preferred-Languages
```

The two required fields are there. `Contact` holds a `mailto:` address, `Canonical` lists the addresses where the file is meant to be found (two here), and `Expires` holds the file's own expiry date, not a recommendation for yours.

The same request for the documentation domain example.com:

```bash
curl -sS -o /dev/null -w "%{http_code}\n" \
  https://example.com/.well-known/security.txt
```

```text
404
```

No file there. For your own sites, a `404` means an outsider who finds a problem has no published place to report it.

## What to Take Away

- Preparation is mostly ordinary security and IT work: in the CSF 2.0 view it sits in Govern, Identify and Protect, outside the response itself.
- Inventories of assets, data and outside providers answer the first questions in an incident. Notification requirements belong on the list before anything happens.
- Logs help only if they were kept long enough and their clocks agree.
- A backup counts once it has been restored in a test and an attacker on the network can't reach it.
- Write down contacts, backups and who has authority, and agree a channel that doesn't run through the systems that may be compromised.
- Give outsiders a way to report, such as `security.txt`, and make sure someone reads it.
- Tabletop exercises talk through roles; functional exercises carry them out. Both should change the plan.

**Go deeper** (part of a paid plan): the [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response) topic has practice questions on preparation, exercises and backups, and [Security operations](https://quiz.cswithvarun.com/#/cyber-security/security-operations) covers log retention and clocks.

**Next in this series:** [*Incident Response 101: From an Alert to a Declared Incident*](/blog/2026/12/09/incident-response-101-detection-and-analysis/), on how a responder turns a sign of trouble into a declared, scoped and prioritized incident.
