---
layout: post
title: "Penetration Testing 101: What a Pen Test Is, and What Makes It Legal"
date: 2026-12-08 16:45:00 +0530
tags: [Cybersecurity, Penetration Testing 101, Penetration Testing, Security Testing, Fundamentals]
description: "What a penetration test is and what it is for, how it differs from a vulnerability scan, a red team exercise and a bug bounty, and why scope, written permission and rules of engagement come before any testing."
excerpt: "What a penetration test is and what it is for, how it differs from a vulnerability scan, a red team exercise and a bug bounty, and why scope, written permission and rules of engagement come before any testing."
series: pen-testing-101
---

*This is the first post in Penetration Testing 101, a five-part series for students and developers who want to understand what a penetration test is and how one is run. It starts with what a pen test is and what makes it legal; later posts cover the phases, reconnaissance, testing a web application, and the report. The series explains method, scope and reporting. It does not teach attack techniques.*

A penetration test, or pen test, looks a lot like an attack. Someone outside the normal flow of work probes a system, looks for weaknesses, and tries to see how far they lead. What makes it a test and not an offense is not the technique. It is permission, given in advance and in writing, by someone entitled to give it.

This post explains what a pen test is for, how it differs from a vulnerability scan, a red team exercise and a bug bounty, and what the scope and rules of engagement contain. It ends with how the law treats access without permission.

> [!WARNING]
> Only test systems you own or have written permission to test.

## A Test That Imitates an Attacker

NIST's guide to security testing, [SP 800-115](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf) (§5.2), defines it this way: "Penetration testing is security testing in which assessors mimic real-world attacks to identify methods for circumventing the security features of an application, system, or network." The glossary of NIST's control catalog, [SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf), describes a test in which assessors, "typically working under specific constraints, attempt to circumvent or defeat the security features of a system."

A list of flaws is only part of the result. SP 800-115 says most tests look for "combinations of vulnerabilities" that give "more access than could be achieved through a single vulnerability". A test can also show "Defenders' ability to detect attacks and respond appropriately."

It also carries real risk. In the same section: "Systems may be damaged or otherwise rendered inoperable during the course of penetration testing". That is why NIST adds: "Penetration testing should be performed only after careful consideration, notification, and planning."

A test can be overt or covert (SP 800-115 §2.4.2). Overt testing happens "with the knowledge and consent of the organization's IT staff". Covert testing happens "without the knowledge of the organization's IT staff but with the full knowledge and permission of upper management". In both cases, someone with authority over the systems has agreed to it.

## Not the Same Thing: Scans, Red Teams and Bug Bounties

Four activities are often confused.

- **Vulnerability scan.** A scanner compares what it finds with known flaws. SP 800-115 §4.3 says scanning "can help identify outdated software versions, missing patches, and misconfigurations".
- **Penetration test.** It goes a step further. SP 800-115 §5.2.1: "While vulnerability scanners check only for the possible existence of a vulnerability, the attack phase of a penetration test exploits the vulnerability to confirm its existence." SP 800-53's penetration testing control, CA-8, says the same in short: "Penetration testing goes beyond automated vulnerability scanning".
- **Red team exercise.** It is broader. The discussion of CA-8(2) says: "While penetration testing may be primarily laboratory-based testing, organizations can use red team exercises to provide more comprehensive assessments that reflect real-world conditions." The SP 800-53 glossary calls it "a simulated adversarial attempt to compromise organizational missions or business processes".
- **Bug bounty.** NIST, OWASP and PTES don't define it. The US Cybersecurity and Infrastructure Security Agency does, in [Binding Operational Directive 20-01](https://www.cisa.gov/news-events/directives/bod-20-01-develop-and-publish-vulnerability-disclosure-policy): "In bug bounty programs, organizations pay for valid and impactful findings of certain types of vulnerabilities in their systems or products." The same directive notes that a vulnerability disclosure policy (VDP) "is similar to, but distinct from, a 'bug bounty.'"

Two common shortcuts get this wrong. "A vulnerability scan is a pen test" is the first. A scan reports flaws that may be present; a pen test tries, within agreed limits, to confirm them and to see how far they lead. Scans are often one step inside a pen test.

"Red teaming is just a bigger pen test" is the second. A red team exercise simulates an adversary going after the organization's missions, often including people and processes, and tests how defenders respond. A pen test usually focuses on finding and confirming weaknesses in defined systems.

What all four share is permission that says which systems and which activities are allowed. Even a public disclosure policy spells it out: BOD 20-01 requires a US federal agency's policy to state "Which systems are in scope" and "The types of testing that are allowed (or specifically not authorized)".

## Scope: What Is Being Tested

The Penetration Testing Execution Standard (PTES), a community standard rather than a formal one, separates two questions in its [Pre-engagement Interactions](https://web.archive.org/web/20261001065940/http://www.pentest-standard.org/index.php/Pre-engagement) section (read from an Internet Archive copy). "The scope of a project specifically defines what is to be tested." And: "While the scope defines what will be tested, the rules of engagement defines how that testing is to occur."

NIST asks for two lists. "The assessment plan should identify which systems and networks are authorized to be examined and tested" (SP 800-115 §6.5), and also those "that are not authorized to be examined or tested". Appendix B gives the second list a name: "It is also crucial to identify any system not authorized for testing—this is referred to as the 'exclude list.'"

Before testing, the targets have to be confirmed as the client's. SP 800-115 says assessors "should verify that all public addresses (i.e., not private, unroutable addresses) are under the organization's purview before testing begins". PTES says the same about the IP ranges and domains a client supplies: "validate that they are in fact owned by the customer".

Third parties need their own agreement. If another organization runs part of the network, "the owner of the other network usually must also consent in writing to the assessment plan" (SP 800-115 §6.5). PTES puts it bluntly: clients do "not speak for their third party providers".

So "the client said yes, so the cloud host is in scope" is wrong. A client can only authorize testing of what it controls. A hosting or cloud provider that runs the systems may need to give its own permission.

## Rules of Engagement: How Testing Happens

The rules of engagement (ROE) are the document that turns otherwise forbidden activity into authorized work. "The ROE provides authorization for the assessors to conduct such activities as part of the assessment process" (SP 800-115 §6.5). SP 800-115's glossary adds that it "gives the test team authority to conduct defined activities without the need for additional permissions."

It is agreed before anything starts. SP 800-53 CA-8: "All parties agree to the rules of engagement before commencing penetration testing scenarios." PTES, about its Permission to Test document, which states the scope and carries the customer's signature: "It is critical that testing does not begin until this document is signed by the customer."

SP 800-115 Appendix B sets out what a ROE contains, under these headings:

- Purpose and scope, including "test boundaries in terms of actions and expected outcomes".
- Personnel and points of contact.
- The schedule and testing hours.
- Incident handling: "Criteria for halting the information security testing should be provided".
- Target systems, and the exclude list.
- Allowed and disallowed activities.
- Data handling.
- Reporting.
- A signature page.

On who signs, Appendix B says "the test team leader and the organization's senior management (CSO, CISO, CIO, etc.) should sign the ROE". And because a real intruder can turn up during a test, the plan should answer: "should testing stop? If so, when can testing recommence—and by whose authority?" (§6.5).

## Example: Reading a Scope Document

Here is a fictional, much-shortened authorization, laid out under those headings. Every name and address is a documentation placeholder.

```text
Authorization to test (fictional)

Client:        Example Org (example.com)
Testing team:  Example Testing Co., lead tester named
In scope:      www.example.com, app.example.com,
               192.0.2.0/25
Exclude list:  mail.example.com, 192.0.2.128/25
Window:        agreed dates; testing hours stated
Permitted:     vulnerability scanning; testing of
               the web application
Not permitted: social engineering; denial of service
Contacts:      client contact and backup, by phone
Stop testing:  on any outage, or on signs of a
               real intruder; resume only when the
               client contact agrees
Data:          test results encrypted; deleted
               after the report is accepted
Signed:        test team leader; client CISO
```

Reading it as a tester:

- A host on the exclude list is off limits, even though it shares the domain.
- A host that appears on neither list, say `test.example.com`, is not in scope either. Not being excluded is not the same as being included.
- Testing is limited to the agreed window and hours.
- "Permitted" lists types of activity, not methods. Anything not listed has to be asked about first.

Every activity described in the rest of this series has to trace back to a line in a document like this one.

## Permission Is What Makes It Legal

*This section is not legal advice. It quotes India's Information Technology Act, 2000, with one line on United States law, to show why permission matters. Laws differ by country.*

India's [Information Technology Act, 2000](https://indiacode.gov.in/handle/123456789/496511), as amended, starts section 43 with the condition: "If any person without permission of the owner or any other person who is in charge of a computer, computer system or computer network,–". Clause (a) follows: "accesses or secures access to such computer, computer system or computer network or computer resource". The section ends: "he shall be liable to pay damages by way of compensation to the person so affected." Section 66 makes the same acts an offense when they are done "dishonestly or fraudulently".

Two points follow from that wording. First, section 43(a) turns on access without permission; it does not require damage. "Pen testing is legal as long as you don't cause damage" is wrong. What separates a pen test from unlawful access is permission from someone entitled to give it, for those systems and those activities.

Second, "it's public on the internet, so testing it is fine" is also wrong. Being reachable is not permission. Under section 43, only the owner, or a person in charge of the system, can give it.

US federal law draws the same line: the Computer Fraud and Abuse Act, [18 U.S.C. § 1030(a)(2)](https://www.govinfo.gov/content/pkg/USCODE-2023-title18/html/USCODE-2023-title18-partI-chap47-sec1030.htm), covers whoever "intentionally accesses a computer without authorization or exceeds authorized access", which is why staying inside the agreed scope matters even for a tester who was let in.

The standards agree. SP 800-115 §6.6 recommends that legal advisors "always be involved for intrusive tests such as penetration testing." PTES warns that "Some activities common in penetration tests may violate local laws", and puts the duty on the tester: "It is the responsibility of each tester to verify the laws for each region they are testing in before they begin testing".

## What to Take Away

```text
- A pen test imitates an attacker to confirm weaknesses and
  see how far they lead, under agreed constraints.
- A scan reports possible flaws; a pen test confirms them.
  A red team tests the organization and its defenders.
- Scope says what is tested; the rules of engagement say
  how. Both are signed before testing starts.
- A client can only authorize what it controls.
- Permission, not the absence of damage, is what makes
  access lawful.
```

**Go deeper** (part of a paid plan): the [Vulnerability management and penetration testing](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic has practice questions on scans, red teams, rules of engagement and scope.

**Next in this series:** [*Penetration Testing 101: The Phases, From Planning to Report*](/blog/2026/12/08/pen-testing-101-the-phases/), on how a test is organized from the first meeting to the final report.
