---
layout: post
title: "Threat Modeling 101: Finding Threats With STRIDE"
date: 2026-12-09 06:08:00 +0530
tags: [Threat Modeling, Threat Modeling 101, STRIDE, Secure Design, Application Security]
description: "How to answer 'what can go wrong?': the six STRIDE categories and the security property each one breaks, which categories apply to which diagram element, how to walk a diagram with them, and when another technique fits better."
excerpt: "How to answer 'what can go wrong?': the six STRIDE categories and the security property each one breaks, which categories apply to which diagram element, how to walk a diagram with them, and when another technique fits better."
series: threat-modeling-101
---

*Previously in this series: [Threat Modeling 101: Data Flow Diagrams and Trust Boundaries](/blog/2026/12/09/threat-modeling-101-data-flow-diagrams/), which drew the reset-password feature as a data flow diagram and marked where the level of trust changes.*

A diagram answers the first of the four questions, "What are we working on?". The second is "What can go wrong?", and staring at a diagram rarely answers it on its own. A team needs prompts that turn each box and arrow into specific questions.

STRIDE is one well-known set of such prompts. This post covers its six categories, the security property each one breaks, which categories to ask of which element, how to walk a diagram with them, and when a different technique fits the problem better.

## Six Prompts for Brainstorming

The [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html) introduces it in its "Threat Identification" section: "STRIDE is a mature and popular threat modeling technique and mnemonic originally developed by Microsoft employees." It goes on: "STRIDE groups threats into one of six general prompts and engineers are encouraged to systematically consider how these general threats may materialize within the context of the specific system being evaluated."

Two words in that sentence matter. **Prompts**: each letter is a question to ask, not an answer. And **the specific system**: "tampering" on its own says nothing; "the reset request can be altered so a valid token resets another account's password" is a threat a team can do something about.

> [!NOTE]
> STRIDE is not a checklist that ends the job once all six letters are ticked. Microsoft's training unit ["Step 2 - Break"](https://learn.microsoft.com/en-us/training/modules/tm-introduction-to-threat-modeling/3-step-2-break-phase) says the six categories provide "an extensive—but not exhaustive—list of threats". A threat that fits no letter is still a threat.

## The Six Categories and What Each Breaks

Microsoft's training unit ["Threat modeling framework"](https://learn.microsoft.com/en-us/training/modules/tm-use-a-framework-to-identify-threats-and-find-ways-to-reduce-or-eliminate-risk/1b-threat-modeling-framework) describes each category and pairs it with a security control. OWASP's cheat sheet frames the same pairing the other way around: "Each STRIDE threat may be considered a violation of a desirable security attribute".

| Category | Microsoft's description | Property it breaks |
| --- | --- | --- |
| **S**poofing | "Pretending to be someone or something else" | Authentication |
| **T**ampering | "Changing data without authorization" | Integrity |
| **R**epudiation | "Not claiming responsibility for an action taken" | Non-repudiation (Microsoft); Accounting (OWASP) |
| **I**nformation disclosure | "Seeing data without permission" | Confidentiality |
| **D**enial of service | "Overwhelming the system" | Availability |
| **E**levation of privilege | "Having permissions I shouldn't have" | Authorization |

The two sources agree on five properties and name the sixth differently. Microsoft calls the control for repudiation **non-repudiation**, described as "Actions are tied to users"; OWASP's table calls the violated attribute **Accounting**. Both point at the same thing: being able to show who did what. (OWASP's table also spells the last category "Elevation of Privileges"; this series uses Microsoft's "Elevation of Privilege".)

OWASP gives an example for each row. Three of them show the range:

- Spoofing: "An attacker steals the authentication token of a legitimate user and uses it to impersonate the user."
- Repudiation: "An attacker manipulates logs to cover their actions."
- Denial of service: "An attacker locks a legitimate user out of their account by performing many failed authentication attempts."

Three points are easy to miss.

**Spoofing is not only about users.** Microsoft's unit ["Spoofing - pretending to be someone or something else"](https://learn.microsoft.com/en-us/training/modules/tm-use-a-framework-to-identify-threats-and-find-ways-to-reduce-or-eliminate-risk/2-spoofing-pretending-to-be-someone-or-something-else) says: "Spoofing occurs when a malicious person or a program successfully impersonates you or your system to conduct malicious activities." A fake server, a fake internal service or a forged message is spoofing too, and the same unit's defense covers both sides: "Authentication verifies that users and systems are who they claim to be."

**Threats are not only deliberate.** The unit on [repudiation](https://learn.microsoft.com/en-us/training/modules/tm-use-a-framework-to-identify-threats-and-find-ways-to-reduce-or-eliminate-risk/4-repudiation-not-claiming-responsibility-for-an-action-taken) says it "occurs when someone, with or without malicious intent, takes an action but claims otherwise." The unit on [information disclosure](https://learn.microsoft.com/en-us/training/modules/tm-use-a-framework-to-identify-threats-and-find-ways-to-reduce-or-eliminate-risk/5-information-disclosure-seeing-data-i-am-not-supposed-to-see) says it "can happen with or without intention", and its first example is "System reveals sensitive data through error messages." A verbose error page that shows a database query is information disclosure even though no one meant any harm.

**Repudiation is about evidence, not about lying.** The threat is that the system can't show who did something. Microsoft's unit puts the fix this way: "Non-repudiation ensures each action can be traced back to its origin by creating and protecting security logs." In practice that means a record that ties each action to an identity and can't be quietly changed. [Cryptography 101: What Cryptography Protects, and the Attacker It Assumes](/blog/2026/12/08/cryptography-101-what-cryptography-protects/) covers authentication, integrity and non-repudiation as properties, and what cryptography can and can't do for each.

## Which Categories Apply to Which Element

Microsoft's units on the six categories each list the elements at risk from that category. That keeps the walk short: for each element, ask only the categories that apply.

| Category | Elements at risk (Microsoft's units) |
| --- | --- |
| Spoofing | Processes, external entities |
| Tampering | Processes, data stores, data flows |
| Repudiation | Processes, external entities, data stores |
| Information disclosure | Processes, data stores, data flows |
| Denial of service | Processes, data stores, data flows |
| Elevation of privilege | Processes |

Read down the columns and a pattern shows. A process can suffer all six, because it is where code runs and decisions are made. A data flow can be changed, read or blocked in transit, but it can't pretend to be someone. Elevation of privilege applies only to processes: something has to run with more rights than it should.

Microsoft's "Step 2 - Break" unit turns each category into a question to ask of an element:

- Spoofing: "Are both sides of the communication authenticated?"
- Tampering: "How do I know someone can't change data in transit, in use, or at rest?"
- Repudiation: "Can every action be tied to an identity?"
- Information disclosure: "How do I know someone can't see data in transit, in use, or at rest?"
- Denial of service: "Are there areas in the system where resource is limited?"
- Elevation of privilege: "How do I know someone is allowed to take this action?"

## Walking the Diagram

OWASP's cheat sheet describes the activity in two sentences: "Use STRIDE's six categories as prompts while reviewing the system model. Brainstorm threats with the team and record which components, data flows, or trust boundaries they affect."

A workable order follows from post 2. Start with the flows that cross a trust boundary, and with the entry points open to anyone on the internet without signing in. Then take each process, data store and external entity in turn and ask the categories from the table above. For each threat, write one line saying what could go wrong, the element it affects and, if it is already known, the defense that would prevent or detect it.

Some threats fit two letters. OWASP's own repudiation example, "An attacker manipulates logs to cover their actions", is also tampering with a data store: the log. The category is there to help find the threat. If a threat fits two letters, write it down once, against the element it affects, and move on.

> [!WARNING]
> Write threats as what could go wrong and how to stop it ("the reset token could be guessed; make it long and random"), not as attack steps. A threat model's job is to drive defenses.

## When Another Technique Fits Better

STRIDE suits a technical design. OWASP's cheat sheet, in "Choosing a Threat Modeling Technique": "Start with STRIDE for a technical design, and select another technique when the scope requires a different view." Its table names other techniques for other views, among them:

| When the team needs to analyze | Technique | How OWASP describes using it |
| --- | --- | --- |
| A high-value attacker goal or multi-step attack | Attack trees | "Start with the attacker's goal and decompose the alternative or required paths to reach it." |
| Abuse of a valid workflow or business rule | Misuse or abuse cases | "Explore actions performed out of order, repeatedly, concurrently, or for an unintended outcome." |
| Privacy properties and harms | LINDDUN | "Apply privacy-specific prompts that are not fully represented by STRIDE's security properties." |
| Application threats with business impact | PASTA | "Connect business objectives and technical requirements to application threats." |

The same table lists OCTAVE for organization-wide risk to critical assets. This series names these techniques without teaching them.

Catalogs help with a different question: how a threat could be carried out. MITRE's [CAPEC](https://capec.mitre.org/about/index.html) "provides a publicly available catalog of common attack patterns that helps users understand how adversaries exploit weaknesses in applications and other cyber-enabled capabilities." For running systems rather than designs, the OWASP [Threat Modeling Process](https://community.owasp.org/Threat_Modeling_Process) page notes that "kill chains including MITRE ATT&CK are frequently used for operational threat modeling"; the planned Detection Engineering 101 series covers ATT&CK.

Systems built around AI agents bring threats of their own, such as prompt injection and tool poisoning. [Securing AI Agents and MCP Servers: Prompt Injection, Tool Poisoning, and Least Privilege](/blog/2026/11/29/securing-ai-agents-and-mcp-servers/) covers them.

More techniques don't make a better model. OWASP: "Do not add techniques only to make the model appear comprehensive."

## Try It: STRIDE on the Reset Feature

Take the reset-password feature from posts 1 and 2: a user's browser (external entity), the web app (process; "Reset service" in post 2's diagram), the user database (data store; "Users DB") and an email service run by another company (external entity). Walk the flow that crosses the internet boundary, the browser's reset requests to the web app, and the web app itself. One threat per letter, each with the element it affects and a defense:

```text
S  Someone who knows only a user's email address completes
   a reset as that user.
   Element: browser (external entity) -> web app
   Defense: change the password only with a single-use,
   unguessable, expiring token sent to that address.

T  The reset request is altered so that a valid token is
   applied to a different account.
   Element: reset request (data flow, crosses the boundary)
   Defense: look up the account from the stored token;
   ignore any account named in the request.

R  No record shows when a reset was requested or completed,
   or for which account.
   Element: web app (process)
   Defense: log each request and each password change with
   account, time and source, in a log the app can add to
   but not edit.

I  The reset page says whether an address has an account.
   Element: web app (process)
   Defense: give the same answer for every address.

D  Repeated reset requests flood a user's inbox or use up
   the email service's sending allowance.
   Element: web app (process) and its flow to the email
   service
   Defense: limit reset requests per account and per source.

E  The server accepts a role field sent by the browser along
   with the new password.
   Element: web app (process)
   Defense: accept only the fields the reset needs; take
   roles from the server's own records.
```

Each line fits Microsoft's element table. Six lines is not the whole model: a pass over the user database and the flow to the email service would add more. Post 4 ranks these six and decides what to do about each.

## What to Take Away

- STRIDE is six prompts for "What can go wrong?": spoofing, tampering, repudiation, information disclosure, denial of service and elevation of privilege.
- Each category breaks one property: authentication, integrity, non-repudiation (OWASP: accounting), confidentiality, availability, authorization.
- Spoofing covers systems as well as people, and threats can be accidental.
- Ask each element only the categories that apply; processes get all six, data flows never get spoofing.
- Start at trust boundaries and public entry points; record each threat once, against its element, with a defense.
- STRIDE is "extensive—but not exhaustive". Use another technique when the scope needs a different view, not to look thorough.

The free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic covers spoofing's defense, authentication, in practice. **Go deeper** (part of a paid plan): the [Secure software development](https://quiz.cswithvarun.com/#/cyber-security/secure-development) topic has practice questions on STRIDE and designing for security.

**Next in this series:** [*Threat Modeling 101: Ranking Threats and Deciding What to Do*](/blog/2026/12/09/threat-modeling-101-ranking-and-responding/), on ranking these threats by likelihood and impact, choosing a response for each, and checking the work.
