---
layout: post
title: "Penetration Testing 101: Reconnaissance and Enumeration"
date: 2026-12-08 17:05:00 +0530
tags: [Cybersecurity, Penetration Testing 101, Penetration Testing, Reconnaissance, Fundamentals]
description: "Why a penetration test starts by learning about its target: what reconnaissance collects, what 'passive' and 'active' mean (and why sources disagree), how enumeration turns a list of hosts into a list of services, and how scope limits every step."
excerpt: "Why a penetration test starts by learning about its target: what reconnaissance collects, what 'passive' and 'active' mean (and why sources disagree), how enumeration turns a list of hosts into a list of services, and how scope limits every step."
series: pen-testing-101
---

*Previously in this series: [Penetration Testing 101: The Phases, From Planning to Report](/blog/2026/12/08/pen-testing-101-the-phases/), on NIST's four phases, the seven sections of PTES, and why reporting runs from the first day.*

Testers can't confirm a weakness in a system they don't know exists. So once planning is done, a penetration test starts by learning about its target: which names and addresses it uses, what services it offers, and what it says about itself in public.

This post covers what that reconnaissance collects, why the words "passive" and "active" mean different things in different sources, how enumeration turns a list of hosts into a list of services, and why scope still governs every step. It describes what is learned, not how to do it.

> [!WARNING]
> Only test systems you own or have written permission to test. Reconnaissance is part of the test, and the scope applies to it too.

## Why Reconnaissance Comes First

In NIST's [SP 800-115](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf) (§5.2.1), the first part of the discovery phase "is the start of actual testing, and covers information gathering and scanning." The Penetration Testing Execution Standard (PTES), a community standard, gives its [Intelligence Gathering](https://web.archive.org/web/20261001070631/http://www.pentest-standard.org/index.php/Intelligence_Gathering) section (read from an Internet Archive copy) the same purpose: information is gathered "to be utilized when penetrating the target during the vulnerability assessment and exploitation phases."

It matters to defenders as much as to testers. PTES observes: "Many companies fail to take into account what information about themselves they place in public". A test that maps that information shows the organization what anyone else could already see.

Reconnaissance has no fixed size. PTES describes three levels of effort, from a compliance-driven minimum to a level it labels "State Sponsored". How much is done, and of what kind, is agreed in the scope like everything else.

## Passive and Active: Three Sources, Three Meanings

"Passive" sounds like a precise word. It isn't, because the main sources use it differently.

- **NIST.** In SP 800-115's glossary (Appendix F), passive security testing "does not involve any direct interaction with the targets", and active security testing "involves direct interaction with a target, such as sending packets to a target." For network discovery, the passive kind works "without sending out a single probing packet" (§4.1).
- **PTES.** It adds a middle step. Passive gathering means "never sending any traffic to the target organization". Semi-passive uses methods "that would appear like normal Internet traffic and behavior", such as querying "only the published name servers". Active gathering "should be detected by the target".
- **OWASP.** The [Web Security Testing Guide](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/00-Introduction_and_Objectives/) (WSTG) uses "passive testing" for something else again: "During passive testing, a tester tries to understand the application's logic and explores the application as a user."

So "passive reconnaissance means nobody can tell you're looking" is wrong as a general rule. In NIST's sense nothing is sent to the target; PTES adds "semi-passive" for ordinary-looking requests such as reading public DNS records; OWASP's "passive testing" means using a web app as a normal user would. A report should say which meaning it uses.

A second shortcut is "passive recon is always allowed, so it needs no permission". Collecting public information is generally treated differently from testing a system, but what an engagement may collect, and how, is still set by its scope and rules, and by privacy law. SP 800-115 §6.6 asks the legal department to "address potential privacy violations before the assessment begins", and PTES notes that "Some activities common in penetration tests may violate local laws."

## What Reconnaissance Collects

SP 800-115 §5.2.1 lists the kinds of information gathered, and names the methods only in passing:

- Host names and IP addresses, gathered "through many methods, including DNS interrogation, InterNIC (WHOIS) queries".
- Employee names and contact information, from the organization's own web and directory servers.
- Application and service information, "such as version numbers", recorded "through banner grabbing".

For tests that take an outsider's view, NIST adds "open source research by collecting information on the targets from public Web pages, newsgroups, and similar sites" (§5.2.2). This open-source intelligence (OSINT) has limits, and PTES states one plainly: "OSINT may not be accurate or timely."

Web applications get the same treatment. The first test category in the WSTG is Information Gathering, and its first test has the objective to "Identify what sensitive design and configuration information of the application, system, or organization is exposed directly (on the organization's website) or indirectly (via third-party services)" ([WSTG §4.1.1](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/01-Information_Gathering/01-Conduct_Search_Engine_Discovery_Reconnaissance_for_Information_Leakage)).

## Enumeration: From Hosts to Services

Reconnaissance answers "which hosts exist?". Enumeration answers the next question: which services does each host offer, and which software and versions run them? NIST calls this "Network port and service identification" (§4.2) and says it is done "to identify potential targets" (§5.2.1).

Unlike reading public records, this kind of discovery interacts with the target directly, which makes it active testing in NIST's sense, and it can be noticed. SP 800-115 §4.1: "Active discovery can also trigger IDS alerts".

Its results are also imperfect. "For both passive and active discovery, the information received is seldom completely accurate" (§4.1). Version information in particular can mislead: the WSTG's [Fingerprint Web Server](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/01-Information_Gathering/02-Fingerprint_Web_Server) test notes that "security-conscious applications may obfuscate their server information by modifying the header."

A common misreading is "an open port is a vulnerability". An open port shows that a service is reachable. Whether that is a problem depends on the service, its version and configuration, and whether it should be exposed at all. NIST keeps the two steps apart: port and service identification flags "potentially vulnerable services" (§4.2), and vulnerability scanning then "attempts to identify vulnerabilities" (§4.3).

## Staying Inside the Lines

Reconnaissance often finds more than the scope lists: a forgotten subdomain, an address range on a neighboring network, a partner's system. Three rules apply.

- **Ownership is checked before anything is touched.** NIST says assessors should verify that public addresses "are under the organization's purview before testing begins", and that registration information such as WHOIS "can be used to determine owners of address spaces" (§5.2.2, footnote 20). PTES asks testers to "validate that they are in fact owned by the customer".
- **Found is not the same as authorized.** The assessment plan identifies "which systems and networks are authorized to be examined and tested" (§6.5). A system that recon turns up is not on that list just because it was found. So "if recon finds it, you can test it" is wrong: systems the scope doesn't list are reported to the client, not tested, unless the scope is changed in writing.
- **What is collected is sensitive.** SP 800-115 Appendix B says test results "identify vulnerabilities that an adversary can exploit, and should be considered sensitive." A list of an organization's hosts, services and staff is exactly that kind of result.

## Example: What Your Own Domain Shows

The safest reconnaissance to try is on a domain you own. Replace `your-domain.example` with it:

```text
dig your-domain.example A
dig your-domain.example NS
```

The first asks for the domain's IPv4 addresses, the second for its name servers. In the output, look at three parts:

- The header's `status`: `NOERROR` if the name exists, `NXDOMAIN` if it doesn't.
- The QUESTION SECTION, which repeats what was asked.
- The ANSWER SECTION, with one line per record: the name, the TTL in seconds, the class `IN`, the type, and the data (an address for A, a server name for NS).

Everything in that answer is public. Anyone can read it, and PTES places queries like these to published name servers under "semi-passive". Looking at it for your own domain shows part of what a test, or an attacker, would learn first. [Networking 101: DNS, From a Name to an Address](/blog/2026/12/08/networking-101-dns-from-name-to-address/) explains how the lookup works.

The exercise is about your own exposure, so use a domain you own.

## What to Take Away

```text
- Reconnaissance is the start of actual testing, and the
  scope applies to it.
- "Passive" means different things in NIST, PTES and
  OWASP. Say which meaning you use.
- Recon gathers names, addresses, people and versions;
  its results are often incomplete or out of date.
- Enumeration finds services; an open port is not by
  itself a vulnerability.
- Systems found outside the scope are reported, not
  tested.
```

**Go deeper** (part of a paid plan): the [Vulnerability management and penetration testing](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic includes passive reconnaissance, and the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach) opens with an attacker's reconnaissance, done without anyone's permission, for contrast with a tester's. The free quiz [How a dangling DNS record was exploited](https://quiz.cswithvarun.com/#/blog/dangling-dns-takeover) shows what public DNS records can expose.

**Next in this series:** [*Penetration Testing 101: Testing a Web Application*](/blog/2026/12/08/pen-testing-101-testing-web-applications/), on the classes of weakness testers look for in a web application, and why neither a scanner nor the OWASP Top 10 is a complete test.
