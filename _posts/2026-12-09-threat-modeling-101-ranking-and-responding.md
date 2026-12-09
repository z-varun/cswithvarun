---
layout: post
title: "Threat Modeling 101: Ranking Threats and Deciding What to Do"
date: 2026-12-09 06:18:00 +0530
tags: [Cybersecurity, Threat Modeling, Threat Modeling 101, Risk Management, DevSecOps]
description: "How to answer 'what are we going to do about it?' and 'did we do a good enough job?': ranking threats by likelihood and impact without false precision, the four responses (mitigate, eliminate, transfer, accept), who owns each decision, and how to check the work."
excerpt: "How to answer 'what are we going to do about it?' and 'did we do a good enough job?': ranking threats by likelihood and impact without false precision, the four responses (mitigate, eliminate, transfer, accept), who owns each decision, and how to check the work."
series: threat-modeling-101
---

*Previously in this series: [Threat Modeling 101: Finding Threats With STRIDE](/blog/2026/12/09/threat-modeling-101-stride/), on walking a data flow diagram with six prompts to list what can go wrong.*

The last post ended with a list: six threats to the reset-password feature, one for each STRIDE letter. A list is not yet a plan. Some threats matter more than others, and each one needs a decision about what to do with it.

That is the work of the last two of the [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/)'s four questions: "What are we going to do about it?" and "Did we do a good enough job?" This post covers how to put threats in order without pretending to more precision than the team has, the four ways to respond to a threat, why each response needs an owner and a ticket, and how to check the work before calling it done.

## Likelihood and Impact

The usual way to rank a threat is by two things: how likely it is to happen and how bad it would be. The [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html) puts it this way: "In theory, ranking should be based on the mathematical product of an identified threat's likelihood and its impact." It adds the catch straight away: "However, these both can be challenging to calculate, and they ignore the work to fix a problem. Some advocate for including that in a single prioritization."

The [OWASP Risk Rating Methodology](https://community.owasp.org/OWASP_Risk_Rating_Methodology) starts from the same model, "Risk = Likelihood * Impact", and is just as modest about the inputs: "It is not necessary to be over-precise in this estimate. Generally, identifying whether the likelihood is low, medium, or high is sufficient."

For a deliberate attacker, likelihood depends on people, not on dice. [NIST SP 800-30 Rev. 1](https://doi.org/10.6028/NIST.SP.800-30r1), §2.3.1, says: "For adversarial threats, an assessment of likelihood of occurrence is typically based on: (i) adversary intent; (ii) adversary capability; and (iii) adversary targeting." In a design review, that becomes three plain questions: who would want to do this, who could, and would they aim at this system?

> [!NOTE]
> "It hasn't happened yet, so it's unlikely" is not how likelihood works. Likelihood is about who would want to and who could. A flaw that is easy to reach and pays off well is likely even if no one has used it yet.

A precise-looking number doesn't help either. A score of 6.42 out of 10 looks exact but rests on guesses. Low, medium and high, agreed by the team, is usually enough to put threats in order. Where two threats land close together, the cost of fixing each one (the part OWASP says the product leaves out) is a fair way to break the tie.

## Severity Is Not Priority

Teams that already handle vulnerability reports may reach for a CVSS score. The [CVSS specification](https://www.first.org/cvss/v4.0/specification-document) from FIRST describes CVSS as "an open framework for communicating the characteristics and severity of software vulnerabilities", and says consumers "may use CVSS information as input to an organizational vulnerability management process that also considers factors that are not part of CVSS". Severity is one input to priority, not the priority itself. [Penetration Testing 101: Writing a Report That Gets Things Fixed](/blog/2026/12/08/pen-testing-101-writing-the-report/) covers what a score does and does not say.

A threat in a design is a step earlier still. Nothing has been built, so there is no vulnerability to score. Ranking it is a team judgment of likelihood and impact, made with the people who know the system. Ranking findings in systems that are already running is a different job, covered in [Continuous Threat Exposure Management (CTEM): Prioritizing Exploitability Over CVSS](/blog/2026/12/03/continuous-threat-exposure-management-ctem/).

## Four Ways to Respond

The OWASP Cheat Sheet is firm on one point: "Each threat identified earlier must have a response." It notes that "Threat responses are similar, but not identical, to risk responses", and gives the four responses Adam Shostack lists:

- **Mitigate:** "Take action to reduce the likelihood that the threat will materialize."
- **Eliminate:** "Simply remove the feature or component that is causing the threat."
- **Transfer:** "Allocate contractual or financial responsibility to another party."
- **Accept:** "Do not mitigate, eliminate, or transfer the risk because none of the above options are acceptable given business requirements or constraints."

Other sources use other names. [NIST SP 800-39](https://doi.org/10.6028/NIST.SP.800-39), §3.3, speaks of risk acceptance, avoidance, mitigation, and sharing or transfer. Microsoft's training unit ["Step 3 - Fix"](https://learn.microsoft.com/en-us/training/modules/tm-introduction-to-threat-modeling/4-step-3-fix-phase) uses Reduce, Transfer, Avoid and Accept. The words differ; the choices line up closely. One difference is worth knowing: Microsoft's Transfer is "Assign issue to another system or team", which is broader than OWASP's contractual or financial sense.

Each response has a common misreading.

**Accepting a risk is not ignoring it.** Accepting is a decision, made by someone with the authority to make it, and written down. Microsoft says of Accept: "This resolution requires approval of an authorized risk decision maker." The [OWASP Threat Modeling Process](https://community.owasp.org/Threat_Modeling_Process) page says the same in its own words: "Accept: decide that the business impact is acceptable, and document who has chosen to accept the risk". SP 800-39 adds when it fits: "Risk acceptance is the appropriate risk response when the identified risk is within the organizational risk tolerance."

**Transferring a risk doesn't make it go away.** Transfer moves who pays or who is responsible, not the chance that it happens. SP 800-39 is explicit: "risk transfer reduces neither the likelihood of harmful events occurring nor the consequences in terms of harm to organizational operations and assets, individuals, other organizations, or the Nation." The OWASP Cheat Sheet says: "Risk transfer does not itself reduce the likelihood or harmful consequences of an event".

**Mitigated doesn't mean solved.** A mitigation lowers the likelihood or the impact. What is left is **residual risk**, and someone still owns it.

One more point makes the list shorter than it looks. Microsoft's unit has a tip: "You might come across security controls that reduce or completely eliminate multiple threats at once." Its example is TLS, which protects data in transit against both changes and disclosure. When one control answers two threats, record it once and list both threats against it.

> [!WARNING]
> "Eliminate" is easy to overlook because it isn't a security control at all. It is a design change: a feature that nobody needs, or a field the client never had to send, can simply go. Nothing left means nothing to defend.

## Turn Each Response Into Work

A threat list that lives only in a meeting's notes is a common way for this work to end. A threat with no ticket and no owner will not be fixed. Each one needs a response, an owner and a place in the team's normal work tracker.

The sources agree on this. The OWASP Cheat Sheet: "Document each threat's response and turn agreed mitigations into actionable security requirements. Record how the team will implement each mitigation and why it accepts any remaining risk." NIST's Secure Software Development Framework, [SP 800-218](https://doi.org/10.6028/NIST.SP.800-218), task PW.1.2, Example 1: "Record the response to each risk, including how mitigations are to be achieved and what the rationales are for any approved exceptions to the security requirements. Add any mitigations to the software’s security requirements." And Microsoft's "Step 3 - Fix": "Track each threat as a task or work item in a bug-management service."

Two things follow. A mitigation becomes a requirement, so it gets built and tested like any other. And an accepted risk carries its reason and its approver with it, so the next person to read the threat model knows it was a decision, not an oversight.

## Did We Do a Good Enough Job?

The fourth question is a check, and the OWASP Cheat Sheet's "Review and Validation" section says who does it: "The threat model must be reviewed by all stakeholders, not just the development or security teams." Among the areas it lists:

- Does the diagram "accurately reflect the system"?
- For each threat, has a response strategy "been agreed upon"?
- "Can the agreed upon mitigations be tested?"

Microsoft's unit ["Step 4 - Verify"](https://learn.microsoft.com/en-us/training/modules/tm-introduction-to-threat-modeling/5-step-4-verify-phase) describes the same step from the other side: "It involves ensuring requirements are met, assumptions are validated, and security controls are in place."

"Good enough" can't mean "every possible threat found". OWASP's list does ask "Have all threats been identified?", but as the last post showed, STRIDE prompts questions rather than listing every possible threat, so that answer is a judgment, not a proof. The fourth question checks the work against the system as built: the diagram is right, every listed threat has an agreed response, and each fix can be tested. A mitigation that nobody can say how to check fails this question, even if everyone agreed to it.

## Try It: Rank the Reset-Password Threats

Here are the six threats from the last post, ranked and given a response each. The ratings, owners and ticket ids are an illustration of the shape, not a rule; another team could rate the same threats differently and still be right.

| Threat | Element | Likelihood | Impact | Response | Owner | Ticket |
| --- | --- | --- | --- | --- | --- | --- |
| E: server accepts a role field sent by the browser | Web app | High | High | Eliminate | Web team lead | TM-1 |
| S: reset completed by someone who knows only the email | Browser to web app | Medium | High | Mitigate | Web team lead | TM-2 |
| T: reset request altered to apply a valid token to another account | Browser to web app flow | Medium | High | Mitigate (same control as S) | Web team lead | TM-2 |
| D: repeated requests flood an inbox or the sending limit | Web app to email flow | High | Medium | Mitigate, and transfer in part | Platform lead | TM-3 |
| R: no record of when a reset was requested or completed, or for which account | Web app | Medium | Medium | Mitigate | Web team lead | TM-4 |
| I: reset page reveals whether an address has an account | Web app | Medium | Low | Accept | Product owner | TM-5 |

What each decision means:

- **Eliminate (E):** the server sets roles itself and the request has no role field at all. There is nothing left to check, so nothing to get wrong.
- **Mitigate (S and T):** reset tokens are random, single-use and short-lived, and the server checks each one against its own record and takes the account from that record, never from the request. One control answers two threats, so they share one ticket.
- **Mitigate, and transfer in part (D):** the team limits how often reset emails can be requested. The contract with the email provider makes the provider responsible for its own sending service, which is the part transferred. The team still rate-limits its own requests, because transfer doesn't lower the chance of an inbox being flooded.
- **Mitigate (R):** each reset request and each password change is written to a log that ties it to the account, the time and the source, and that the app can add to but not edit.
- **Accept (I):** in this illustration, the sign-up form already says whether an address is taken, so the reset page adds no new exposure. The product owner approves, the reason is written in TM-5, and the decision is revisited if sign-up changes.

To try it on your own work, take one feature you know well, list three threats against it, and fill in the same seven columns. Where the team can't agree on a rating, write down why; that disagreement is often the most useful part of the session.

## What to Take Away

- Rank by likelihood and impact; low, medium and high is usually enough.
- Likelihood for an attacker is intent, capability and targeting, not past events.
- A CVSS score describes a vulnerability's severity; a design threat is ranked by team judgment.
- Every threat gets a response: mitigate, eliminate, transfer or accept.
- Accepting is a recorded decision by someone with the authority to make it.
- Transfer moves responsibility, not likelihood or harm.
- Mitigation leaves residual risk, and someone owns it.
- One control can answer several threats; record it once.
- Each threat needs an owner and a ticket in the normal tracker.
- "Good enough" means the diagram is right, every threat has an agreed response, and each fix can be tested.

**Go deeper** (part of a paid plan): the [Governance, risk and compliance](https://quiz.cswithvarun.com/#/cyber-security/governance-risk-compliance) topic covers risk responses, residual risk and risk registers, and the [Vulnerability management](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic covers ranking findings in a running system.

**Next in this series:** [*Threat Modeling 101: Making It Part of How a Team Builds Software*](/blog/2026/12/09/threat-modeling-101-in-development/), on fitting these four questions into everyday development.
