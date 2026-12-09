---
layout: post
title: "Threat Modeling 101: Making It Part of How a Team Builds Software"
date: 2026-12-09 06:28:00 +0530
tags: [Threat Modeling, Threat Modeling 101, DevSecOps, Secure Development, AppSec]
description: "How threat modeling fits into development: where it sits in a secure development framework, small and frequent sessions instead of one big document, what should trigger an update, how threats become tests and review focus, and who takes part."
excerpt: "How threat modeling fits into development: where it sits in a secure development framework, small and frequent sessions instead of one big document, what should trigger an update, how threats become tests and review focus, and who takes part."
series: threat-modeling-101
---

*Previously in this series: [Threat Modeling 101: Ranking Threats and Deciding What to Do](/blog/2026/12/09/threat-modeling-101-ranking-and-responding/), on ranking the reset-password threats, choosing a response for each and checking the work.*

The first four posts walked one feature, a "reset password by email" flow in a small web app, through the four questions: what are we working on, what can go wrong, what are we going to do about it, and did we do a good enough job. The result was a diagram, a list of threats, a response and an owner for each, and a check that the model matched what was built.

Doing that once is useful. Its real value comes when it happens again for the next feature, and the one after, without anyone having to schedule a special event. This last post is about that: where threat modeling sits in a secure development process, why small and frequent sessions work better than one large document, what should prompt an update, how threats turn into tests and reviews, and who should be in the room.

## Where It Sits in Secure Development

Secure development frameworks put threat modeling in the design work, not after it. NIST's [Secure Software Development Framework (SSDF), SP 800-218](https://doi.org/10.6028/NIST.SP.800-218), gives the reason under practice PW.1: "Addressing security requirements and risks during software design (secure by design) is key for improving software security and also helps improve development efficiency." Its task PW.1.1 names the activity: "Use forms of risk modeling – such as threat modeling, attack modeling, or attack surface mapping – to help assess the security risk for the software."

Microsoft's description of its [Security Development Lifecycle](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-security-development-lifecycle) puts it in the design phase and expects it to be kept current: "As part of the design process, create threat models to help identify, categorize, and rate potential threats according to risk. Maintain and update threat models throughout the lifecycle of each product as you make changes to the software."

The [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html) says the same about the process around it: threat modeling "should be treated as a standard and necessary step in the process, not an add-on."

All three point the same way. Threat modeling is part of designing a change, like writing its requirements, not a separate audit run on the side.

## Small and Often

The [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/) states it as a principle: "Threat modeling must align with an organization’s development practices and follow design changes in iterations that are each scoped to manageable portions of the system."

OWASP's maturity model, SAMM, is concrete about what that means. Its [Threat Modeling stream](https://owaspsamm.org/model/design/threat-assessment/stream-b/) advises, as a starting point: "Avoid lengthy workshops and overly detailed lists of low-relevance threats. Perform threat modeling iteratively to align to more iterative development paradigms. If you add new functionality to an existing application, look only into the newly added functions instead of trying to cover the entire scope."

It also lowers the barrier to starting: "A good starting point is the existing diagrams that you annotate during discussion workshops." And: "Your most important tool to start threat modeling is a whiteboard, smartboard, or a piece of paper."

Taken to its smallest unit, this means modeling each piece of planned work. OWASP's [Threat Modeling Process](https://community.owasp.org/Threat_Modeling_Process) page describes an approach of threat modeling every story, "which is work that developers, operations or SRE would do."

For the reset-password feature, a later change might add "send the reset code by text message as well as email." The session for that change looks only at what is new: the text-message provider, the flow to it, and how the code is checked. The rest of the model from posts 2 to 4 stays as it was.

> [!NOTE]
> "The whole system must be modeled before any feature work" is wrong. Start with the change in front of the team. A short session on a new feature, repeated for each one, covers more over time than one large model that is never updated.

## What Should Trigger an Update

A threat model describes a design at one moment. When the design changes, the model has to follow, so it helps to agree in advance what counts as a change worth a session. SAMM asks teams to "Define what triggers updating a threat model, for example, a technology change or deployment of an application in a new environment." One of its quality criteria for this step is that "Changes in the application or business context trigger a review of the relevant threat models".

[NISTIR 8397](https://doi.org/10.6028/NIST.IR.8397), NIST's guidance on minimum standards for developer verification, makes the same point: threat modeling "should be done multiple times during development, especially when developing new capabilities, to capture new threats and improve modeling".

The diagram from post 2 gives a practical test. A change deserves a look when it adds or moves something on that diagram. Examples, not a complete rule:

- **A new external entity**, such as a third-party API added to the login or reset flow.
- **A new trust boundary**, such as an admin page that can reset any user's password.
- **A new kind of sensitive data**, such as storing a phone number for the text-message reset.
- **A new environment**, such as moving the app to a different hosting platform or region.

Renaming a CSS class or rewording an error message changes nothing on the diagram, and needs no session.

The SSDF also asks that the decisions from each session stay findable. Task PW.1.2, Example 2: "Maintain records of design decisions, risk responses, and approved exceptions that can be used for auditing and maintenance purposes throughout the rest of the software life cycle." The accepted risk from post 4, with its approver and reason, is exactly such a record.

## From Threats to Tests and Reviews

A threat model earns its keep when its output changes what the team builds and checks. NISTIR 8397 connects it to testing: "Test cases should be more comprehensive in areas of greatest consequences, as indicated by the threat assessment or threat scenarios. Threat modeling can also indicate which input vectors are of most concern." It also notes that threat modeling can show that certain "small pieces of code" pose "significant risk", and that "Such code may warrant manual code review".

Every mitigation should become something that can be checked. The OWASP Cheat Sheet's review questions include "Can the agreed upon mitigations be tested?" SAMM adds the follow-through: "Feed the output of threat modeling to the defect management process for adequate follow-up."

For the reset-password feature, the decision "reset tokens are single-use and short-lived" turns into:

- a ticket in the team's tracker, open until the work is done;
- an automated test that a token is refused the second time it is used;
- an automated test that a token is refused after it expires;
- a note for the code reviewer to look closely at the token check, since that is the small piece of code the whole feature depends on.

The design itself also deserves a second pair of eyes. SSDF task PW.2.1: "Have 1) a qualified person (or people) who were not involved with the design and/or 2) automated processes instantiated in the toolchain review the software design to confirm and enforce that it meets all of the security requirements and satisfactorily addresses the identified risk information." A designer approving their own design is not that review.

> [!WARNING]
> "The scanners will catch it" is wrong for design flaws. Code scanners look at code. A design that lets the reset request name the account to reset, instead of taking it from the token, can be written in code that looks correct line by line. The threat model is where that gets caught. The culture side of this is in [Why Shifting Left Isn't Enough: Embracing DevSecOps as an Organizational Culture](/blog/2025/10/20/shifting-left-devsecops-culture/).

## People, Not Tools

The Manifesto lists among its values "People and collaboration over processes, methodologies, and tools." It explains why: "Dialog is key to establishing the common understandings that lead to value, while documents record those understandings, and enable measurement."

Who takes part matters. The OWASP Cheat Sheet notes that developers often lack security experience, and that "In many cases, the solution lies in inviting members of the security teams to threat modeling sessions, which can significantly improve the process." The SSDF's first example under PW.1.1 suggests building that knowledge inside the team: "Train the development team (security champions, in particular) or collaborate with a risk modeling expert". For the reset-password feature, a useful session includes the developers building it, someone who knows how the email provider is set up, and someone with security experience, whether from a security team or a champion on the team itself.

Where the result is kept matters too. SAMM: "Always persist the outcome of a threat modeling discussion for later use." And: "Capture the threat modeling artifacts with tools used by your application teams." A model kept next to the design document, with its threats as tickets in the team's own tracker, gets updated. A one-off document stored somewhere else usually doesn't.

> [!NOTE]
> "Buying a threat modeling tool means the team does threat modeling" is wrong. A tool can draw diagrams and suggest threats. The value comes from the team discussing its own design, and a whiteboard is enough to start.

## Try It: A Security Section for a Design Document

One way to make the habit stick is to put the four questions where design work already happens: a section in the design document template, or in the pull request template for changes that alter the design. The block below is one possible shape, an illustration built from the four questions. It is not a template from any of the sources above.

```text
## Security

1. What are we working on?
   What changed in the diagram? (new or changed
   elements, flows, trust boundaries)

2. What can go wrong?
   Which STRIDE categories apply to the new or
   changed elements?

3. What are we going to do about it?
   Which threats have a response, an owner and
   a ticket? Which risks were accepted, by whom?

4. Did we do a good enough job?
   How will each mitigation be tested? Does the
   diagram still match what was built?
```

Filled in for the text-message reset change, question 1 might read "new external entity: SMS provider; new flow: app to SMS provider, across a new trust boundary; new data: phone numbers." Questions 2 to 4 then run exactly as posts 3 and 4 did, on those new elements only. If the answer to question 1 is "nothing changed in the diagram," the section can say so in one line.

## What to Take Away

- Secure development frameworks place threat modeling in design work, and expect the model to be kept up to date as the software changes.
- Model the change in front of the team, not the whole system at once; small, repeated sessions add up.
- Agree in advance what triggers an update: a new external entity, trust boundary, kind of sensitive data or environment.
- Each mitigation becomes a ticket and a test, and the riskiest code gets a focused review.
- Someone who did not design it should review the design.
- The value is in the team's discussion; keep the result where the team already works.

The build pipeline is part of the system too; it is covered in [Software Supply Chain Hardening: SLSA Provenance, Signed Artifacts, and Useful SBOMs](/blog/2026/12/02/software-supply-chain-slsa-sboms-and-provenance/), with a free quiz, [Supply chain hardening](https://quiz.cswithvarun.com/#/blog/supply-chain-hardening).

**Go deeper** (part of a paid plan): the [Secure software development](https://quiz.cswithvarun.com/#/cyber-security/secure-development) topic covers code scanning, security testing and design principles, and [DevSecOps beyond shifting left](https://quiz.cswithvarun.com/#/blog/devsecops-culture) covers the culture that makes practices like this one last.

**Next:** this is the last post in Threat Modeling 101. The series box above lists all five posts, to go back over any of them.
