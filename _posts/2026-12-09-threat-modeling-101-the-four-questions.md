---
layout: post
title: "Threat Modeling 101: What Threat Modeling Is, and the Four Questions"
date: 2026-12-09 05:48:00 +0530
tags: [Threat Modeling, Threat Modeling 101, Security, Secure Design, Fundamentals]
description: "What threat modeling is and isn't, the four questions every method answers, the difference between a threat, a vulnerability and a risk, and who should take part and when."
excerpt: "What threat modeling is and isn't, the four questions every method answers, the difference between a threat, a vulnerability and a risk, and who should take part and when."
series: threat-modeling-101
---

*This is the first post in Threat Modeling 101, a five-part series for students and developers who are new to threat modeling. It starts with what threat modeling is; later posts cover drawing the system, finding threats with STRIDE, ranking threats and deciding what to do, and making it part of how a team builds software.*

Most security problems are found after the code is written: by a scanner, a test, a review or, worst of all, an incident. Some of them could have been seen much earlier, on a whiteboard, by asking what the system does and how it could be made to do something else.

That habit has a name. This post says what threat modeling is and what it isn't, sets out the four questions at its center, separates three words that are often mixed up (threat, vulnerability and risk), and covers when to do it and who should take part. One small system, a "reset password by email" feature, runs through the whole series, starting here.

## A Structured Way to Ask What Can Go Wrong

The [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/), written by a working group of practitioners, gives the shortest definition: "Threat modeling is analyzing representations of a system to highlight concerns about security and privacy characteristics."

The [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html) spells out the steps: "threat modeling is a structured, repeatable process used to gain actionable insights into the security characteristics of a particular system. It involves modeling a system from a security perspective, identifying applicable threats based on this model, and determining responses to these threats."

NIST's recommended minimum standard for verifying software, [NISTIR 8397 §2.1](https://doi.org/10.6028/NIST.IR.8397), describes what the methods produce: "Threat-modeling methods create an abstraction of the system, profiles of potential attackers, including their goals and methods, and a catalog of potential threats".

Two common misreadings follow from skipping those definitions:

- **"Threat modeling means drawing a diagram."** A diagram is the usual first step, not the result. The result is a list of what can go wrong and what the team decided to do about each item.
- **"Threat modeling is a kind of penetration test."** A penetration test probes a running system. Threat modeling analyzes a design, so it can be done before any code exists, and it can find design flaws that a test of the finished code may never reach. The [Penetration Testing 101 post on the phases](/blog/2026/12/08/pen-testing-101-the-phases/) covers the other side.

## The Four Questions

The Manifesto puts the whole practice into four questions: "At the highest levels, when we threat model, we ask four key questions":

1. "What are we working on?"
2. "What can go wrong?"
3. "What are we going to do about it?"
4. "Did we do a good enough job?"

OWASP builds its process on them: "These four questions will act as the foundation for the four major phases described below." Its four steps are "application decomposition, threat identification and ranking, mitigations, and review and validation."

Microsoft's threat modeling training ([Threat Modeling Phases](https://learn.microsoft.com/en-us/training/modules/tm-introduction-to-threat-modeling/1b-threat-modeling-phases)) calls the same loop Design, Break, Fix and Verify:

| Question | Microsoft's phase | What happens | Covered in |
| --- | --- | --- | --- |
| What are we working on? | Design | "Capture all requirements for your system and create a data-flow diagram" | Post 2 |
| What can go wrong? | Break | "Apply a threat-modeling framework to the data-flow diagram and find potential security issues" | Post 3 |
| What are we going to do about it? | Fix | "Decide how to approach each issue with the right combination of security controls" | Post 4 |
| Did we do a good enough job? | Verify | "Verify requirements are met, issues are found, and security controls are implemented." | Posts 4 and 5 |

The names differ; the loop is the same.

> [!NOTE]
> A threat model changes with the system it describes. Among the Manifesto's values is "Continuous refinement over a single delivery", and OWASP says a threat model "should be maintained, updated and refined alongside the system." Post 5 is about doing that in practice.

## Threat, Vulnerability and Risk

A threat model is a list of threats, so the word needs to be precise. NIST's guide to risk assessments, [SP 800-30 Rev. 1 §2.3.1](https://doi.org/10.6028/NIST.SP.800-30r1), defines it broadly: "A threat is any circumstance or event with the potential to adversely impact organizational operations and assets, individuals, other organizations, or the Nation through an information system via unauthorized access, destruction, disclosure, or modification of information, and/or denial of service."

Threats don't need an attacker. SP 800-30 counts among threat sources "a situation and method that may accidentally exploit a vulnerability", and its types of threat source include "human errors of omission or commission" and failures of hardware and software. A tired administrator deleting the wrong table is a threat, and so is a disk failing.

The same section defines the weakness a threat needs: "A vulnerability is a weakness in an information system, system security procedures, internal controls, or implementation that could be exploited by a threat source."

And §2.3 defines risk: "Risk is a measure of the extent to which an entity is threatened by a potential circumstance or event, and is typically a function of: (i) the adverse impacts that would arise if the circumstance or event occurs; and (ii) the likelihood of occurrence."

Keep the three apart:

- **Threat:** "someone could read another customer's invoices".
- **Vulnerability:** "the invoice endpoint doesn't check who owns the invoice". It is what would let the threat happen.
- **Risk:** how likely that is, and how bad it would be. Ranking threats (post 4) is about risk.

The [Cryptography 101 post on what cryptography protects](/blog/2026/12/08/cryptography-101-what-cryptography-protects/) uses "threat model" in a narrower sense: the attacker a protocol is designed against. In a system's threat model, that assumed attacker is one input among several.

## Why Do It Before the Code Exists

NISTIR 8397 lists threat modeling first among the techniques it recommends to developers, in its Abstract: "Threat modeling to look for design-level security issues". §2.1 adds when: "We recommend using threat modeling early in order to identify design-level security issues and to focus verification."

OWASP gives the reason, in the section "Identify Risks Early On": "This allows security to be "built-into" a system rather than "bolted-on"." A design that trusts every caller isn't a bug a scanner can point to; it is a decision, and on a whiteboard it can still be changed before any code depends on it. The [DevSecOps culture post](/blog/2025/10/20/shifting-left-devsecops-culture/) names threat modeling as a standard part of design reviews for that reason.

Early doesn't mean once. NISTIR 8397 §2.1 again: "Threat modeling should be done multiple times during development, especially when developing new capabilities". When a team adds a new dependency or a new way in, the four questions apply again, at least to the new part.

## Who Should Do It

The Manifesto's answer to "Who should threat model?" is short: "You. Everyone. Anyone who is concerned about the privacy, safety, and security of their system."

It names the opposite as an anti-pattern, the **Hero Threat Modeler**: "Threat modeling does not depend on one’s innate ability or unique mindset; everyone can and should do it." OWASP's maturity model, SAMM, says the same in its [Threat Modeling stream](https://owaspsamm.org/model/design/threat-assessment/stream-b/): "Threat modeling is a team exercise, including product owners, architects, security champions, and security testers."

The people who build a system know best what it does, where its data goes and which shortcuts were taken. Security specialists help, but a team can start with the four questions and, in OWASP's words for drawing the system, "a diagramming tool or a whiteboard". A model written by one security engineer alone misses what only the builders know.

## No Single Right Method

OWASP is direct about this: "There is no universally accepted industry standard for the threat modeling process, no "right" answer for every use case." The Manifesto describes itself as "methodology-agnostic", and warns against the anti-pattern **Perfect Representation**: "there is no single ideal view, and additional representations may illuminate different problems."

Still, OWASP notes that "most approaches do include the processes of system modeling, threat identification, and risk response in some form." Named methods include STRIDE, PASTA, OCTAVE and LINDDUN, all four named in the OWASP Cheat Sheet. This series uses STRIDE in post 3, applied to one part of the diagram at a time; that is a choice for teaching, not a claim that it is the only right method.

## Try It: Four Questions, One Feature

Take a small web app with a "reset password by email" feature. A user forgets their password, enters their email address, receives a link, and sets a new password. Here is a first pass at the four questions, in a few lines each:

```text
1. What are we working on?
   Browser -> web app -> user database
   Web app -> email service (run by another company)
   The reset link travels by email to the user.

2. What can go wrong?
   a. A reset link keeps working forever.
   b. The reset page says whether an email address
      has an account.
   c. A reset leaves the account's other sessions
      signed in.

3. What are we going to do about it?
   a. Links expire, and each works only once.
   b. The page gives the same answer for every
      address.
   c. A reset signs out all other sessions.

4. Did we do a good enough job?
   Does the diagram match what was built?
   Does every threat have a response?
   Can each fix be tested?
```

Notice what the list does and doesn't hold. Each item in step 2 is a thing that could go wrong, written so the team can decide something about it; none is a recipe for doing it. Each item in step 3 is one decision, and step 4 checks the work rather than repeating it.

This first pass is rough on purpose. Post 2 draws this system properly, with its trust boundaries; post 3 finds more threats in it with STRIDE; post 4 names the four kinds of response and ranks the threats.

## What to Take Away

- Threat modeling analyzes a design to find what can go wrong and decide what to do about it. The diagram is a step, not the result.
- It is not a penetration test: it needs no running system, so it can start before any code exists.
- The four questions: what are we working on, what can go wrong, what are we going to do about it, did we do a good enough job.
- A threat is anything that could cause harm, mistakes and failures included; a vulnerability is the weakness that lets it happen; risk combines likelihood and impact.
- Do it early and again as the system changes, as a team, with whichever method fits.

For threats, vulnerabilities and risk in a wider setting, try the free topic [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) on the quiz site. **Go deeper** (part of a paid plan): the topic [Secure software development](https://quiz.cswithvarun.com/#/cyber-security/secure-development), on building security in from requirements onward.

**Next in this series:** [*Threat Modeling 101: Data Flow Diagrams and Trust Boundaries*](/blog/2026/12/09/threat-modeling-101-data-flow-diagrams/), on answering "what are we working on?" with a diagram, and finding where trust changes.
