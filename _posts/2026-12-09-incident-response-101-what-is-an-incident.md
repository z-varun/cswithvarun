---
layout: post
title: "Incident Response 101: What Counts as an Incident, and Who Responds"
date: 2026-12-09 06:00:00 +0530
tags: [Incident Response, Incident Response 101, Security, Fundamentals]
description: "The difference between an event, an adverse event and an incident, the four classic phases of incident response and how NIST's current guidance maps them onto the CSF 2.0 Functions, who takes part in a response, and the policy, plan and playbooks that organize it."
excerpt: "The difference between an event, an adverse event and an incident, the four classic phases of incident response and how NIST's current guidance maps them onto the CSF 2.0 Functions, who takes part in a response, and the policy, plan and playbooks that organize it."
series: incident-response-101
---

*This is the first post in Incident Response 101, a five-part series for students and engineers who are new to handling security incidents. It starts with what an incident is and how a response is organized; later posts follow the four classic phases: preparation, detection and analysis, containment, eradication and recovery, and what happens after the incident.*

Every system produces a constant stream of things that happen: logins, updates, requests, errors. Almost none of them matter. Incident response starts with telling the few that do apart from the rest, and then with knowing who does what once one of them turns out to be real.

This post defines event, adverse event and incident as NIST's incident response guidance does, introduces the four classic phases and the way that guidance now maps them onto the six Functions of the NIST Cybersecurity Framework (CSF) 2.0, and names the people and documents a response relies on.

**In CSF 2.0 terms:** this post introduces all six Functions and how the classic phases map onto them; each later post names the Functions its phase belongs to.

## Events, Adverse Events and Incidents

NIST's current guidance, [SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3), starts with three terms. In its §1, "an event is any observable occurrence that involves computing assets, including physical and virtual platforms, networks, services, and cloud environments. Examples of events are user login attempts, the installation of software updates, and an application responding to a transaction request."

Some events are bad news. "Adverse events are any events associated with a negative consequence regardless of cause, including natural disasters, power failures, or cybersecurity attacks." The guide then narrows its scope: "This guide addresses only adverse cybersecurity events." A power cut is an adverse event, but not the kind this series is about.

An adverse event is not yet an incident: "Additional analysis is often needed to determine whether adverse cybersecurity events indicate that a cybersecurity incident has occurred." Rev. 3 then quotes its definition of an **incident**:

> "an occurrence that actually or imminently jeopardizes, without lawful authority, the integrity, confidentiality, or availability of information or an information system; or constitutes a violation or imminent threat of violation of law, security policies, security procedures, or acceptable use policies."

That definition has two halves, and it helps to keep them apart:

- **Harm, or a real threat of harm, to confidentiality, integrity or availability.** Rev. 3's examples include an attacker using a botnet to flood an internet-facing service until legitimate users can't reach it, and an attacker using phishing emails to take over user accounts and commit financial fraud with them.
- **A violation of policy**, even when nothing visibly breaks. An employee who sends company data somewhere the acceptable use policy forbids has caused an incident, whether or not the data goes any further.

An incident doesn't have to involve stolen data. A data breach is one kind of incident; an outage caused by an attack, or a broken policy, is another.

> [!NOTE]
> An alert is an event that a tool thinks is worth a look. It becomes an incident only when someone checks it against the organization's incident criteria and declares one. Rev. 3 puts this as a CSF outcome, DE.AE-08: "Incidents are declared when adverse events meet the defined incident criteria". Post 3 covers how that check is done.

## The Four Classic Phases

The earlier guide, now withdrawn, [SP 800-61 Rev. 2](https://doi.org/10.6028/NIST.SP.800-61r2), described "the major phases of the incident response process—preparation, detection and analysis, containment, eradication and recovery, and post-incident activity" (§3). They form a loop:

```text
+-------------+        +------------------------+
| Preparation | -----> | Detection and analysis |
+-------------+        +------------------------+
       ^                           |
       |                           v
+-------------+        +------------------------+
|    Post-    | <----- | Containment,           |
|  incident   |        | eradication and        |
|  activity   |        | recovery               |
+-------------+        +------------------------+
```

Rev. 3 §2.1 explains when that picture fit: "At that time, incidents were relatively rare, the scope of most incidents was narrow and well-defined, and incident response and recovery was usually completed within a day or two." Post-incident work "would identify needed improvements and feed them into the preparation stage, thus starting the cycle again."

The four phases still appear in playbooks. The [Cybersecurity Incident & Vulnerability Response Playbooks](https://www.cisa.gov/sites/default/files/publications/Federal_Government_Cybersecurity_Incident_and_Vulnerability_Response_Playbooks_508C.pdf), for example, which Rev. 3 itself points to, follow "the incident response phases as defined in National Institute of Standards and Technology (NIST) Special Publication (SP) 800-61 Rev. 2, including preparation, detection and analysis, containment, eradication and recovery, and post-incident activities." This series uses them as its post order for the same reason.

## How NIST's Current Guidance Reframes Them

Rev. 3 §2.1 says why the picture changed: "Today, incidents occur frequently and cause far more damage. Recovering from them often takes weeks or months due to their breadth, complexity, and dynamic nature. Incident response is now considered a critical part of cybersecurity risk management that should be integrated across organizational operations."

So Rev. 3 builds its model on the six Functions of the [CSF 2.0](https://doi.org/10.6028/NIST.CSWP.29). In Rev. 3's words, they are:

- **Govern (GV):** "The organization's cybersecurity risk management strategy, expectations, and policy are established, communicated, and monitored."
- **Identify (ID):** "The organization's current cybersecurity risks are understood."
- **Protect (PR):** "Safeguards to manage the organization's cybersecurity risks are used."
- **Detect (DE):** "Possible cybersecurity attacks and compromises are found and analyzed."
- **Respond (RS):** "Actions regarding a detected cybersecurity incident are taken."
- **Recover (RC):** "Assets and operations affected by a cybersecurity incident are restored."

Only three of them are the response itself: "Incident response is shown in the top level of the figure: Detect, Respond, and Recover." The others prepare for it: "the preparation activities of Govern, Identify, and Protect are not part of the incident response itself. Rather, they are much broader cybersecurity risk management activities that also support incident response."

Rev. 3's Table 1 maps the old phases onto the Functions:

| Classic phase | CSF 2.0 Functions |
| --- | --- |
| Preparation | Govern; Identify (all Categories); Protect |
| Detection and analysis | Detect; Identify (Improvement Category) |
| Containment, eradication and recovery | Respond; Recover; Identify (Improvement Category) |
| Post-incident activity | Identify (Improvement Category) |

Notice that Identify's Improvement Category is named in three rows, not only the last, and Preparation's "all Categories" includes it too. That reflects a central change: learning no longer waits for the end. "Lessons learned from performing all activities in all Functions are fed into Improvement, and those lessons are analyzed, prioritized, and used to inform all of the Functions." And: "The lessons learned during incident response should often be shared as soon as they are identified, not delayed until after recovery concludes."

NIST's current guidance doesn't throw the four phases away. It maps them onto the CSF 2.0 Functions and stresses that improvement happens all the time, not only at the end. It also leaves the choice open: "Organizations should use the incident response life cycle framework or model that suits them best."

## Who Takes Part

Incident response is not only a security team's job. Rev. 3 §2.2 notes that "most organizations increasingly recognize that the success of their incident response efforts depend on the participation of many internal and external parties". The roles it lists:

- **Leadership** oversees incident response, funds it, and "may have decision-making authority on high-impact response actions, such as shutting down or rebuilding critical services."
- **Incident handlers** "verify that an incident has occurred, collect and analyze data and evidence, prioritize incident response activities, and act appropriately to limit damage, find root causes, and restore operations." They may be on staff, on contract (for example, a managed security services provider), or available when needed.
- **Technology professionals**: architects, engineers, administrators and developers, who may be involved in response and recovery.
- **Legal**, for plans and contracts, and for incidents that may have legal consequences.
- **Public affairs and media relations**, when the public may need to be told.
- **Human resources**, including when an employee is suspected of causing an incident on purpose.
- **Physical security and facilities**, for incidents with a physical side, or to get responders into a locked office.
- **Asset owners** (system, data and business process owners), who may have valuable insights on response and recovery priorities for their assets.

**Third parties** may take part too, such as a cloud or internet service provider. Rev. 3 calls this "a shared responsibility model in which the organization transfers some of its responsibilities to a provider. These responsibilities should be clearly defined in a contract". The [AWS Cloud Security 101 post on the shared responsibility model](/blog/2026/12/08/aws-security-101-shared-responsibility-model/) shows that split for one cloud provider.

A team whose job is incident response is often called a **CSIRT** (computer security incident response team). The Internet Security Glossary, [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html), quoting RFC 2350, defines it as an organization "that coordinates and supports the response to security incidents that involve sites within a defined constituency."

Someone also has to coordinate each incident. Rev. 3's consideration under RS.MA-01 is short: "Consider designating an incident lead for each incident."

> [!WARNING]
> Security staff handle the technical work, but decisions in a real incident also need leadership, legal, communications, HR and the owners of the affected systems. Finding them for the first time during an incident costs time the response doesn't have.

## Policy, Plan, Procedures and Playbooks

Four kinds of document organize a response, and they are easy to mix up.

**The policy.** Rev. 3 §2.3 lists the elements most incident response policies share: a statement of management commitment, purpose and objectives, scope, definitions of events, incidents and related terms, guidelines for prioritizing incidents and estimating their severity, performance measures, and "Roles, responsibilities, and authorities, such as which roles have the authority to confiscate, disconnect, or shut down technology assets".

**The plan.** Under ID.IM-04, Rev. 3 describes incident response plans as documents that "provide the roadmap for implementing the incident response capability".

**Procedures.** "Processes and procedures should be based on the incident response policy and plan." (§2.3). They say how the technical work is done.

**Playbooks.** "Playbooks provide actionable steps or tasks for people to perform during various scenarios or situations." (§2.3). Rev. 3 points to the playbooks linked above as examples.

In short: the policy says who may do what. The plan says how the organization runs its response capability. A playbook gives the steps for one kind of incident.

## Try It: Event, Adverse Event or Incident?

Three hypothetical cases at a company with the placeholder domain `example.com`:

```text
1. 09:02  alice@example.com mistypes her password once,
          then signs in.
2. 09:10  The account bob@example.com sees hundreds of
          failed sign-ins from many different addresses
          within minutes. No sign-in succeeds.
3. 09:40  A sign-in to carol@example.com succeeds from an
          address Carol has never used. Carol confirms
          it wasn't her: her password was stolen.
```

1. **An event.** An observable occurrence, with nothing negative about it.
2. **An adverse event.** Something bad may be going on, and it needs analysis. Whether it becomes an incident depends on the organization's incident criteria and on what the analysis finds.
3. **An incident.** An outsider used Carol's account without authorization, which jeopardizes the confidentiality and integrity of whatever that account can reach. Someone checks it against the criteria and declares it, and the response begins.

For one real incident, written up by the person who handled it, see [How a Dangling DNS Record Let an Attacker Verify My Domain in Google Search Console](/blog/2026/08/08/dangling-dns-attack/) on this site. It covers what happened, how the root cause was found, the fix and what was learned.

## What to Take Away

- An event is anything observable; an adverse event has a negative consequence; an incident jeopardizes confidentiality, integrity or availability, or violates policy.
- An incident need not involve stolen data, and an alert is not an incident until it is checked against the criteria and declared.
- The four classic phases are preparation, detection and analysis, containment, eradication and recovery, and post-incident activity.
- NIST's current guidance maps them onto the CSF 2.0 Functions; Detect, Respond and Recover are the response itself, and improvement happens throughout.
- A response needs leadership, legal, communications, HR, facilities and asset owners, not only security staff, and an incident lead for each incident.
- The policy sets authority, the plan sets up the capability, procedures and playbooks give the steps.

For the basic security goals and types of control, try the free topic [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) on the quiz site. **Go deeper** (part of a paid plan): the topic [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response), and the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach), which follows one incident from start to finish.

**Next in this series:** [*Incident Response 101: Preparing Before Anything Happens*](/blog/2026/12/09/incident-response-101-preparation/), on what has to exist before an incident for the response to work.
