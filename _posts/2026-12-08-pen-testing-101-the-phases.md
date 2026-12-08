---
layout: post
title: "Penetration Testing 101: The Phases, From Planning to Report"
date: 2026-12-08 16:55:00 +0530
tags: [Cybersecurity, Penetration Testing 101, Penetration Testing, Security Testing, Fundamentals]
description: "How a penetration test is organized: NIST's four phases (planning, discovery, attack and reporting), the finer seven-part split used by PTES, why the middle phases loop, and why reporting runs from the first day."
excerpt: "How a penetration test is organized: NIST's four phases (planning, discovery, attack and reporting), the finer seven-part split used by PTES, why the middle phases loop, and why reporting runs from the first day."
series: pen-testing-101
---

*Previously in this series: [Penetration Testing 101: What a Pen Test Is, and What Makes It Legal](/blog/2026/12/08/pen-testing-101-what-a-pen-test-is/), on what a pen test is for and why scope, written permission and rules of engagement come first.*

A penetration test is not one long attempt to break in. It is a project with stages: an agreement, a period of learning about the target, a period of confirming what was found, and a report. Each stage has its own purpose and its own limits.

This post walks through those stages using NIST's four-phase model, sets it next to the seven sections of the Penetration Testing Execution Standard (PTES), and explains why the middle phases loop and why reporting starts on the first day.

> [!WARNING]
> Only test systems you own or have written permission to test.

## One Model Among Several

NIST's [SP 800-115](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf) (§5.2.1) gives four phases: planning, discovery, attack and reporting. "Figure 5-1 represents the four phases of penetration testing." A footnote on the same page adds: "There are many acceptable ways of grouping the actions involved in performing penetration testing."

PTES, a community standard read here from Internet Archive copies, divides the work more finely. Its [main page](https://web.archive.org/web/20261001065739/http://www.pentest-standard.org/index.php/Main_Page) says it "consists of seven (7) main sections":

1. Pre-engagement Interactions
2. Intelligence Gathering
3. Threat Modeling
4. Vulnerability Analysis
5. Exploitation
6. Post Exploitation
7. Reporting

NIST's control catalog, [SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf), describes the method in yet another way. Its discussion of control CA-8 names "a pretest analysis based on full knowledge of the system, pretest identification of potential vulnerabilities based on the pretest analysis, and testing designed to determine the exploitability of vulnerabilities".

So "there are exactly N phases of pen testing" is not a fact about pen testing; it is a fact about one model. Methods divide the work differently, with four phases in NIST SP 800-115 and seven sections in PTES, but they cover the same ground: agree, learn, confirm, report. This post follows NIST's four.

## Planning: Nothing Is Tested Yet

SP 800-115 is direct about it: "In the planning phase, rules are identified, management approval is finalized and documented, and testing goals are set." And: "No actual testing occurs in this phase."

PTES puts the same work in Pre-engagement Interactions. Its [contents](https://web.archive.org/web/20261001065940/http://www.pentest-standard.org/index.php/Pre-engagement) include the scope, "Scope Creep", "Emergency Contact Information", "Rules of Engagement" and "Permission to Test". Scope creep is work that grows beyond what was agreed; PTES suggests guarding against it by "explicitly stating start and end dates".

The first post in this series covered what that agreement contains. The short version: nothing in the later phases is allowed unless the planning phase allowed it.

## Discovery: Gathering Information, Then Analyzing It

Discovery has two parts (SP 800-115 §5.2.1). "The first part is the start of actual testing, and covers information gathering and scanning." "The second part of the discovery phase is vulnerability analysis", which compares the services, applications and operating systems found with vulnerability databases and with the testers' own knowledge.

Testers do part of that analysis by hand. NIST notes that manual work "can identify new or obscure vulnerabilities that automated scanners may miss, but are much slower than an automated scanner."

PTES spreads the same ground over three sections: Intelligence Gathering, Threat Modeling and Vulnerability Analysis. Threat modeling is not covered in this series. Information gathering is the subject of the next post.

## Attack: Confirming, Not Just Suspecting

NIST describes the attack phase as verification: "the process of verifying previously identified potential vulnerabilities by attempting to exploit them." A suspected weakness becomes a confirmed one, and the tester learns what it actually allows.

The attack phase loops back to discovery. SP 800-115 points to "the feedback loop in Figure 5-1 between the attack and discovery phase": access gained in one step shows new things to examine. In §5.2.2 it says: "Penetration testing is an iterative process that leverages minimal access to gain greater access."

```text
Planning --> Discovery <--> Attack
   |             |            |
   +--------- Reporting ------+
     (runs alongside every phase)
```

Limits still apply inside scope. Testing "can be designed to stop when the tester reaches a point when an additional action will cause damage" (§5.2.2). And some findings can't wait for the final report: if a test gives assessors administrator rights on a critical system, for example, "assessors should immediately notify the person identified in the assessment plan or ROE" (§7.3).

So "the attack phase means breaking everything you can" is wrong. The attack phase confirms suspected weaknesses within the rules of engagement, and it stops where going further would cause harm the client hasn't accepted.

## Reporting Runs the Whole Time

Reporting is a phase in NIST's model, but not the last step in time. "The reporting phase occurs simultaneously with the other three phases" (§5.2.1). In the discovery and attack phases, "written logs are usually kept and periodic reports are made to system administrators and/or management."

At the end, NIST says, a report describes the vulnerabilities found, presents "a risk rating", and gives "guidance on how to mitigate the discovered weaknesses." PTES ends with its Reporting section, which "captures the entire process, in a manner that makes sense to the customer".

So "the report is written at the end" is only half true. Testers record what they do from the start; the final report is assembled from those records.

### Example: A Test Log Entry

A log entry is short. A useful one records:

- The date and time, with a time zone.
- The tester.
- The target, by its name in the scope document (for example `www.example.com`).
- The activity, in general terms (for example "reviewed public DNS records").
- The result, in one line.
- Any follow-up.

Two or three such entries about the same host, say a review of its public records, an observation about the responses it sends, and a note that the observation was confirmed, become the evidence behind one finding in the final report. The last post in this series shows what that finding looks like.

## After the Report: Fixing and Retesting

The test is not the goal; the fixes are. SP 800-115 §8 says that after testing, "the organization should take steps to address the vulnerabilities that have been identified."

A fix is verified by testing again. In §8.3: "the test team will be able to verify its implementation only if a mirror copy of the original test is performed." A retest that skips steps can't show that the original problem is gone.

One test is also one moment. "An assessment provides a snapshot of security at a given point in time" (§6.2). NIST recommends "A well-designed program of regularly scheduled network and vulnerability scanning, interspersed with periodic penetration testing" (§5.2.2): frequent scans for known flaws, and occasional pen tests to go deeper.

## How the Two Models Line Up

Neither NIST nor PTES maps one model onto the other. The list below is an editorial reading, to show that the two cover the same ground:

- **Planning** matches Pre-engagement Interactions.
- **Discovery** matches Intelligence Gathering, Threat Modeling and Vulnerability Analysis.
- **Attack** matches Exploitation and Post Exploitation.
- **Reporting** matches Reporting, though in NIST's model it runs alongside the others.

SP 800-53's "pretest analysis based on full knowledge of the system" is also a reminder that testers don't always start from nothing. How much the testers are told in advance is agreed during planning, like everything else.

## What to Take Away

```text
- NIST uses four phases; PTES uses seven sections. Both
  cover agree, learn, confirm, report.
- Planning: rules, approval and goals. No testing.
- Discovery: information gathering, then vulnerability
  analysis.
- Attack: confirm suspected weaknesses, inside the rules,
  and stop before unaccepted harm.
- Attack and discovery loop; reporting runs throughout.
- Fixes are verified by repeating the original test.
```

**Go deeper** (part of a paid plan): the [Vulnerability management and penetration testing](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic has practice questions on the phases and on what to do when a test turns up something unexpected.

**Next in this series:** [*Penetration Testing 101: Reconnaissance and Enumeration*](/blog/2026/12/08/pen-testing-101-reconnaissance-and-enumeration/), on what the discovery phase learns about a target, and what "passive" really means.
