---
layout: post
title: "Penetration Testing 101: Testing a Web Application"
date: 2026-12-08 17:15:00 +0530
tags: [Cybersecurity, Penetration Testing 101, Penetration Testing, Web Security, Fundamentals]
description: "How testers approach a web application: the OWASP Web Security Testing Guide's categories, the common classes of weakness they look for (access control, authentication and sessions, input handling, configuration, cryptography and business logic), and why neither a scanner nor the OWASP Top 10 is a complete test."
excerpt: "How testers approach a web application: the OWASP Web Security Testing Guide's categories, the common classes of weakness they look for (access control, authentication and sessions, input handling, configuration, cryptography and business logic), and why neither a scanner nor the OWASP Top 10 is a complete test."
series: pen-testing-101
---

*Previously in this series: [Penetration Testing 101: Reconnaissance and Enumeration](/blog/2026/12/08/pen-testing-101-reconnaissance-and-enumeration/), on what a test learns about its target first, what "passive" means, and why systems found outside the scope are reported, not tested.*

Much of what an organization exposes to the internet is web applications: a sign-in page, an account area, an API behind a mobile app. Testing one works differently from testing a network.

This post follows the categories of the OWASP Web Security Testing Guide (WSTG), describes the classes of weakness testers look for as the questions they ask, and explains why neither a scanner nor the OWASP Top 10 makes a complete test. It names weakness classes; it doesn't show how to exploit them.

> [!WARNING]
> Only test systems you own or have written permission to test. A web application on the public internet is still someone else's system.

## Why Web Apps Are Different

A network runs mostly standard software. A web application is usually written for one organization. The [WSTG's introduction](https://wstg.owasp.org/v4.2/2-Introduction/) draws the consequence: "As web applications are almost exclusively bespoke, penetration testing in the web application arena is more akin to pure research."

The WSTG defines the scope narrowly: "A web application security test focuses only on evaluating the security of a web application" ([§4.0](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/00-Introduction_and_Objectives/)). Issues found are presented to the owner "together with an assessment of the impact, a proposal for mitigation or a technical solution." And it is honest about the limits: "Security testing will never be an exact science where a complete list of all possible issues that should be tested can be defined."

What the WSTG offers instead is a set of 12 test categories. They make a stable frame, because they don't depend on any ranking:

- Information Gathering
- Configuration and Deployment Management
- Identity Management
- Authentication
- Authorization
- Session Management
- Input Validation
- Error Handling
- Cryptography
- Business Logic
- Client-side
- API

The rest of this post groups them into the classes of weakness they look for.

## Who Can Do What: Access Control, Authentication and Sessions

**Authorization**, or access control, is about whether a signed-in user may see or change a particular record or use a particular function. The WSTG covers it under [Authorization Testing](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/05-Authorization_Testing/) (§4.5); the [OWASP Top 10](https://top10.owasp.org/2025/) calls the class "Broken Access Control". The tester's question is: is the check made on the server, for every request?

**Authentication** is how the application confirms who someone is: password rules, lockout after failed attempts, and account recovery (WSTG §4.4; "Authentication Failures" in the Top 10). Typical questions: do the password rules and lockout work as intended? Can account recovery be completed only by the account's owner?

**Session management** is how the application keeps a user signed in, and how that ends (WSTG §4.6). Typical questions: does signing out end the session on the server, or only in the browser? Does a session expire after a period of inactivity?

A common misunderstanding is that hiding a button or a page is access control. Access control is enforced on the server for every request. A link the interface doesn't show is still reachable if the server doesn't check.

## Input Handling: Injection and Output

The weakness class here is an application that treats data from a user as part of a command or a page. NIST's own example, in [SP 800-115](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication800-115.pdf) (§5.2.1), is SQL injection: "a Web application that embeds a value from a user in a database query", which can then run with changes the user asked for. The WSTG groups these tests under Input Validation (§4.7) and treats issues in the browser separately, under Client-side (§4.11). The Top 10 calls the class "Injection".

The defense is easy to state: keep data separate from code. "Input validation fixes injection" is a common shortcut, and it is incomplete. Validating input helps, but the main defense against injection is keeping data separate from commands, and encoding output for where it appears. OWASP's [SQL Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html) describes parameterized queries this way: "Define the SQL structure separately from its data values and bind those values through the database API". Its [Cross Site Scripting Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) is just as clear about validation: "Input validation can enforce expected formats, but it does not replace these protections."

## Configuration, Errors and Cryptography

**Configuration and deployment** covers default settings, exposed administration interfaces, allowed HTTP methods and security headers. The WSTG's §4.2 includes tests such as "Test HTTP Strict Transport Security" and "Enumerate Infrastructure and Application Admin Interfaces". The Top 10 calls the class "Security Misconfiguration". NIST is blunt about why it matters: "Misconfigured security settings, particularly insecure default settings, are usually easily exploitable" (SP 800-115 §5.2.1).

**Error handling** asks whether error pages give away internal details, such as software versions or the structure of the code (WSTG §4.8). The Top 10's closest class is "Mishandling of Exceptional Conditions".

**Cryptography** asks whether data is protected properly in transit and at rest (WSTG §4.9; "Cryptographic Failures" in the Top 10).

**Software components** are a fourth area: outdated or untrusted dependencies. The Top 10 has two classes for them, "Software Supply Chain Failures" and "Software or Data Integrity Failures". The WSTG has no category of its own for these; they are often found by keeping an inventory of components and reviewing it, not only by testing from outside.

## Business Logic and Design

Some flaws are not in how the application is coded but in what it allows. A workflow whose steps can be done out of order, for example, may involve no coding mistake at all. The WSTG covers these under Business Logic Testing (§4.10); the Top 10 class is "Insecure Design".

OWASP is frank that testing reaches only so far here. In its guidance on [establishing an application security program](https://top10.owasp.org/2025/0x03_2025-Establishing_a_Modern_Application_Security_Program/), it says insecure design "is beyond the scope of most forms of testing". The same page notes that for logging and alerting ("Security Logging and Alerting Failures" in the Top 10), penetration testers "may only be able to determine that they have invoked incident response in a test environment".

## The OWASP Top 10 Is a Starting Point

The Top 10 [describes itself](https://top10.owasp.org/2025/) this way: "The OWASP Top 10 is a standard awareness document for developers and web application security." It is often treated as a checklist. OWASP's program guidance says otherwise:

- "They are not meant to be a complete list, only a starting place."
- "If you want to use the OWASP Top 10 as a coding or testing standard, know that it is the bare minimum and just a starting point."
- "OWASP discourages any claims of full coverage of the OWASP Top 10, because it's simply untrue."

So "the OWASP Top 10 is a complete testing checklist" is wrong. The Top 10 is an awareness list of common risk categories; the WSTG, and OWASP's Application Security Verification Standard (ASVS), which OWASP says is "designed to be verifiable and tested", are the detailed references. The class names and their order also change from one edition to the next, which is another reason not to build a test plan on ranks.

Scanners have limits too. The WSTG's introduction calls automated assessment software "useful as a first pass to find low-hanging fruit", but "generally immature and ineffective at in-depth assessment or providing adequate test coverage." "A scanner found nothing, so the app is secure" doesn't follow. Automated scanners catch some common issues. They miss most access-control and business-logic flaws, which need a person who understands what the application is meant to allow.

## Example: Your Own Site's Response Headers

One small, safe part of the Configuration category can be tried on a site you own. Replace `your-site.example` with it:

```text
curl -I https://your-site.example
```

The `-I` option asks only for the response headers. Read them in this order:

- **The status line**, with the protocol version and the status code.
- **`Server`**, if present. It may name the software and its version. The WSTG describes reading it as "sending an HTTP request to the web server and examining its response header" ([§4.1.2](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/01-Information_Gathering/02-Fingerprint_Web_Server)), and notes that the value can be changed, so it may not be accurate.
- **`Strict-Transport-Security`**, present or not. The WSTG's HSTS test has the objective "Review the HSTS header and its validity" ([§4.2.7](https://wstg.owasp.org/v4.2/4-Web_Application_Security_Testing/02-Configuration_and_Deployment_Management_Testing/07-Test_HTTP_Strict_Transport_Security)).
- **`Content-Security-Policy`**, present or not.
- **`Set-Cookie`**, if any, and which attributes each cookie carries.

A header that is missing is a finding to weigh, not proof of a flaw: whether it matters depends on what the site does. The last post in this series turns one such observation into a written finding. For what these headers do and how one site set them, see [Hardening a Static Site on Cloudflare Pages: What It Actually Took](/blog/2026/11/22/hardening-a-static-site-on-cloudflare-pages/). The exercise is about your own site, so don't point it at sites you don't own.

## What to Take Away

```text
- Web apps are mostly custom-built, so testing one is
  closer to research than to running a checklist.
- The WSTG's categories are a stable frame: access
  control, authentication, sessions, input, configuration,
  errors, cryptography, business logic, client, API.
- Access control is checked on the server, every request.
- Injection is prevented by keeping data apart from code.
- The OWASP Top 10 is the bare minimum, not a full test,
  and a clean scan doesn't clear an application.
```

**Go deeper** (part of a paid plan): the [Web application security](https://quiz.cswithvarun.com/#/cyber-security/web-security) topic has practice questions on the defenses behind each of these classes. The free quiz [Hardening a static site](https://quiz.cswithvarun.com/#/blog/hardening-static-site) covers security headers on a real site.

**Next in this series:** [*Penetration Testing 101: Writing a Report That Gets Things Fixed*](/blog/2026/12/08/pen-testing-101-writing-the-report/), the last post, on how findings become fixes.
