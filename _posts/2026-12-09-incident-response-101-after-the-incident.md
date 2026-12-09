---
layout: post
title: "Incident Response 101: After the Incident, Lessons Learned and Reporting"
date: 2026-12-09 06:40:00 +0530
tags: [Cybersecurity, Incident Response 101, Incident Response, Security Operations, Fundamentals]
description: "What happens once systems are back: the after-action report, a lessons-learned review that asks what happened and what to change, why NIST now treats improvement as continuous rather than a final phase, who has to be told, and how incident data should feed back into risk decisions."
excerpt: "What happens once systems are back: the after-action report, a lessons-learned review that asks what happened and what to change, why NIST now treats improvement as continuous rather than a final phase, who has to be told, and how incident data should feed back into risk decisions."
series: incident-response-101
---

*Previously in this series: [Incident Response 101: Containment, Eradication and Recovery](/blog/2026/12/09/incident-response-101-containment-eradication-recovery/), on stopping an incident from spreading without destroying the evidence, removing what the attacker left, and checking that restored systems are clean.*

Systems are back in service and the alerts have gone quiet. The incident isn't finished yet. What the team learned is still scattered across chat threads, tickets, notes and people's memories, and the weakness that let the incident happen may still be there for the next one.

This last post covers what turns an incident into an improvement: the after-action report, the lessons-learned review, the people outside the team who need to hear about it, and what the collected data is for. It ends where post 1 began, with the life cycle, and shows how the loop closes.

In NIST's current guidance, [SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3), the classic post-incident phase maps to one place: the **Improvement Category (ID.IM)** of the Identify Function (Table 1).

## The After-Action Report

Rev. 3 makes the report part of declaring recovery finished (RC.RP-06, R1): "Prepare an after-action report that documents the incident itself, the response and recovery actions taken, and lessons learned."

The earlier guide, now withdrawn ([SP 800-61 Rev. 2](https://doi.org/10.6028/NIST.SP.800-61r2), §3.4.1), said what the report is for: "The report provides a reference that can be used to assist in handling similar incidents. Creating a formal chronology of events (including timestamped information such as log data from systems) is important for legal reasons".

That chronology starts during the analysis, not after it. Rev. 3 (RS.AN-03, R1) asks responders to "Determine the sequence of events that have occurred during the incident and which assets and resources were involved in each of those events." If the incident record started in post 3 was kept up as the incident went on, most of the timeline is already written.

The report is the team's memory: the next responder facing a similar incident starts from it. It is also not a document to share widely.

> [!WARNING]
> Rev. 3 (RS.AN-06, N2) notes that "Incident response records can contain sensitive information, such as data on exploited vulnerabilities, recent data breaches, and users who may have performed inappropriate actions." Its recommendation (R1) is to "ensure that only authorized personnel have access", and it adds that "The incident lead is often responsible for ensuring that incident response records are properly safeguarded."

## The Lessons-Learned Review

The earlier guide opened its post-incident section with a warning: "One of the most important parts of incident response is also the most often omitted: learning and improving." (Rev. 2 §3.4.1).

Rev. 3 describes the review this way (ID.IM-03, N3): improvements "are often identified when creating follow-up reports for incidents or holding 'lessons learned' meetings when an incident's recovery efforts are concluding, especially if the incident was major. This provides an opportunity to review what happened, what actions were taken, and how effective those actions were, as well as hear from all parties involved in the incident."

The earlier guide listed questions for that meeting. Five of them:

- "Exactly what happened, and at what times?"
- "What information was needed sooner?"
- "Were any steps or actions taken that might have inhibited the recovery?"
- "What corrective actions can prevent similar incidents in the future?"
- "What precursors or indicators should be watched for in the future to detect similar incidents?"

The questions point at what happened, what was missing and what to change. The same section notes that analyzing how an incident was handled "will often reveal a missing step or an inaccuracy in a procedure, providing impetus for change", and Rev. 3 (RS.AN-03, R3) asks responders to "find the underlying or systemic root causes."

A finding can improve one of two things. Rev. 3 (ID.IM-03, N2) says improvements can go to "the incident response program itself (e.g., plan, policy, processes, procedures) or to other aspects of the organization's cybersecurity risk management activities (e.g., identifying TTPs that are not currently being blocked by safeguards or flagged by detection technologies)." A hosting provider's support number missing from the contact list is a fix to the plan. A log source that would have shown the attack earlier is a fix to detection, outside the plan.

> [!NOTE]
> NIST's current guidance treats improvement as continuous: a lesson found on the first day of an incident should be shared then, not saved for a meeting at the end. Rev. 3 §2.1: "The lessons learned during incident response should often be shared as soon as they are identified, not delayed until after recovery concludes." The review at the end collects and prioritizes lessons; it isn't the first time anyone hears them.

## Who Has to Be Told

Rev. 3 (RS.CO, N1) sorts incident communication into four kinds:

| Kind | What it is (Rev. 3) |
| --- | --- |
| Incident coordination | Current and planned response activities, shared among the parties with response roles |
| Incident notification | Formally informing those affected about a breach or other incident |
| Public communication | The status of an incident, told to the public, such as answers to media inquiries |
| Information sharing | Threat information shared with others, "usually voluntarily" |

Who must be notified, and when, depends on the organization, its sector and where it and its customers are, so the plan should say who decides and who makes the contact. Working that out is part of preparation, not something to research mid-incident.

Information sharing helps others too. Rev. 3 (RS.CO-03, N1): "Voluntary incident information sharing is often mutually beneficial because the same threats and attacks simultaneously affect multiple organizations."

Public updates have a purpose beyond reassurance. For updates on recovery, Rev. 3 (RC.CO-04, R2) says: "Explain the steps being taken to recover from the incident and to prevent a recurrence."

## Using What You Collected

A response produces data: how the incident was found, how long each stage took, what it touched. The earlier guide warned against counting for its own sake (Rev. 2 §3.4.2): "Absolute numbers are not informative—understanding how they represent threats to the business processes of the organization is what matters."

Its example was the plainest number of all, the incident count: "The number of incidents handled is best taken as a measure of the relative amount of work that the incident response team had to perform, not as a measure of the quality of the team". Fewer incidents this year might mean better controls, or detection that misses more. The count alone can't say which.

The data should reach the people who set priorities. Rev. 3 (GV.OV-01, R1): "Take past cybersecurity incidents into account when adjusting the organization's cybersecurity risk management strategy and direction." An incident that reached an unprotected system can inform the next decision about where protection is needed.

Keeping evidence is a decision too. Rev. 3 (RS.AN-07, R1) says to retain evidence "in accordance with the organization's evidence preservation procedures and data retention policies". How long is a decision for those policies, made in advance.

## Closing the Loop

Post 1 drew the classic cycle, with post-incident activity feeding back into preparation, and mapped its phases onto the CSF 2.0 Functions. In Rev. 3's own life cycle figure, "the need for continuous improvement is indicated as the middle level with the Improvement Category (ID.IM)" (§2.1), and: "Lessons learned from performing all activities in all Functions are fed into Improvement, and those lessons are analyzed, prioritized, and used to inform all of the Functions."

Improvement also reaches plans outside security. Rev. 3 (ID.IM-04, R1): "Synchronize business continuity plans with incident response plans since incidents can undermine business resilience." And R2: "Review and update all cybersecurity plans periodically or when a need for significant improvements is identified."

The whole series, in one table. The Functions are from Rev. 3 Table 1; the last column is the main document each post described:

| Phase (post) | CSF 2.0 Functions | Main document |
| --- | --- | --- |
| Preparation (2) | Govern, Identify (all), Protect | Policy and plan |
| Detection and analysis (3) | Detect, Identify (Improvement) | Incident record, declaration |
| Containment, eradication, recovery (4) | Respond, Recover, Identify (Improvement) | Evidence and action log |
| Post-incident activity (5) | Identify (Improvement) | After-action report |

Improvement appears in every row, and its findings feed back into every Function, preparation included. That is the loop.

## Try It: Map a Write-Up onto a Report

A real, published incident write-up on this blog is [How a Dangling DNS Record Let an Attacker Verify My Domain in Google Search Console](/blog/2026/08/08/dangling-dns-attack/). Read it with the after-action report in mind. Its parts line up with what Rev. 3 asks a report to document:

```text
Report part            Where the write-up covers it
---------------------  ---------------------------------
How it was found       The opening: two automated alerts
The incident itself    What happened, and how the
                       attacker used it
Root cause             How the cause was traced
Actions taken          The three fixes
Lessons learned        The closing section
```

For your own team's report, a skeleton like this one covers RC.RP-06's three parts and the review's questions:

```text
After-action report: <incident name>
1. Summary
2. Timeline (one time zone throughout)
3. Impact: systems, data, people affected
4. Actions taken: containment, eradication,
   recovery
5. Root cause, including systemic causes
6. What went well
7. What to change: each item with an owner
8. Open items
Access: incident team and named readers only
```

Two things to check against any report, yours or someone else's: can the next responder rebuild the sequence of events from it, and does each change have someone responsible for it?

Another kind of security report, written before an incident rather than after one, is the subject of [Penetration Testing 101: Writing a Report That Gets Things Fixed](/blog/2026/12/08/pen-testing-101-writing-the-report/).

## What to Take Away

- The after-action report documents the incident, the actions taken and the lessons learned; its timeline is built during the analysis.
- Incident records hold sensitive details, so access is limited to those who need them.
- A lessons-learned review asks what happened, what was missing and what to change, and looks for systemic root causes.
- A finding improves either the response plan and procedures or the wider security program.
- Improvement is continuous: share a lesson when it is found, not only at the final meeting.
- Communication comes in four kinds: coordination, notification, public communication and information sharing. Who decides on notification is settled in the plan, in advance.
- Incident counts measure workload, not quality; past incidents should feed the organization's risk strategy.

The free quiz [How a dangling DNS record was exploited](https://quiz.cswithvarun.com/#/blog/dangling-dns-takeover) tests the incident behind the example. **Go deeper** (part of a paid plan): the [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response) topic covers the whole life cycle, and the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach) follows one attack from the first email to detection, containment and a lessons-learned review.

**Next:** this is the last post in Incident Response 101. The series box above lists all five posts, to go back over any of them.
