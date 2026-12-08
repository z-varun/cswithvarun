---
layout: post
title: "Identity 101: Identification, Authentication and Authorization"
date: 2026-12-09 00:24:00 +0530
tags: [Identity, Identity 101, Authentication, Authorization, Security]
description: "The three questions every sign-in answers (who do you claim to be, can you prove it, what may you do), the roles NIST names in a digital identity system, why proving who someone is in real life is a separate step from logging in, what a session carries afterward, and why authorization must be checked on every request."
excerpt: "The three questions every sign-in answers (who do you claim to be, can you prove it, what may you do), the roles NIST names in a digital identity system, why proving who someone is in real life is a separate step from logging in, what a session carries afterward, and why authorization must be checked on every request."
series: identity-101
---

*This is the first post in Identity 101, a five-part series for students and developers who are new to identity and access. It starts with the words everything else depends on; later posts cover passwords and multi-factor authentication, OAuth 2.0, OpenID Connect, and SAML with enterprise single sign-on.*

"Logging in" sounds like one step. It is at least three: the system learns who you claim to be, checks that claim, and then decides, request by request, what you may do. Each step has its own failures, and a design that blurs them tends to fail in the gaps between them.

This post names the three steps as the standards define them, introduces the roles NIST uses to describe a digital identity system, separates logging in from proving who someone is in real life, and looks at what happens after sign-in: the session, the authorization check, and the identifiers that tie them together.

## Three Questions, Three Steps

The Internet Security Glossary, [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html), gives each step its own entry.

**Identification** is "An act or process that presents an identifier to a system so that the system can recognize a system entity and distinguish it from other entities." Typing a username or an email address is identification. It only names an account. Anyone can type it; the proof comes next.

**Authentication** is "The process of verifying a claim that a system entity or system resource has a certain attribute value." RFC 4949's tutorial for that entry splits it in two:

- "Identification step: Presenting the claimed attribute value (e.g., a user identifier) to the authentication subsystem."
- "Verification step: Presenting or generating authentication information (e.g., a value signed with a private key) that acts as evidence to prove the binding between the attribute and that for which it is claimed."

**Authorization** is "An approval that is granted to a system entity to access a system resource." The [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#introduction) draws the line plainly: "Authorization is distinct from authentication which is the process of verifying an entity's identity."

Authentication answers who is asking. Whether that person may read this file is a separate decision, made each time. The two don't even always come together: the same cheat sheet notes that "an unauthenticated user may be authorized to access certain public resources, such as an image or login page".

| Step | Question | Example |
| --- | --- | --- |
| Identification | Who do you claim to be? | Typing an email address |
| Authentication | Can you prove it? | Approving a security-key prompt |
| Authorization | What may you do? | Being refused a payroll report |

## Who's Who in a Digital Identity System

NIST's Digital Identity Guidelines, [SP 800-63-4 §2.1](https://pages.nist.gov/800-63-4/sp800-63.html#s-4-1) ([PDF](https://doi.org/10.6028/NIST.SP.800-63-4)), describe sign-in as a set of roles. Four of them carry the rest of this series:

- **Claimant:** "A subject “making a claim” to be eligible for authentication." The person at the keyboard, before the system has checked them.
- **Verifier:** "A verifier confirms the claimant's identity by verifying the claimant's possession and control of one or more authenticators using an authentication protocol."
- **Relying party (RP):** "RPs provide online transactions and services and rely upon a verifier's assertion of a subscriber's identity to grant access to those services."
- **Identity provider (IdP):** "When using federation, the IdP manages the subscriber's primary authenticators and issues assertions derived from the subscriber account."

The thing the verifier checks is an **authenticator**, which the glossary in [Appendix B](https://pages.nist.gov/800-63-4/sp800-63.html#def) defines as "Something that the subscriber possesses and controls (e.g., a cryptographic module or password) and that is used to authenticate a claimant's identity."

The same section adds that the roles need not belong to different organizations: "While presented as separate roles, the functions of the CSP, verifier, and IdP may be performed by a single entity or distributed across multiple entities". (A CSP, or credential service provider, is the party that creates the account and binds authenticators to it; a **subscriber** is a person who holds such an account.) On a small website, one server plays every role. In posts 4 and 5, the verifier and the relying party are different organizations, and the relying party doesn't check the user's password itself.

After this section, the series mostly says "the user", "the site" and "the identity provider".

## Proving Who Someone Is, Once

Authentication proves less than it seems to. The SP 800-63-4 glossary defines it as "The process by which a claimant proves possession and control of one or more authenticators bound to a subscriber account to demonstrate that they are the subscriber associated with that account."

That is a statement about an *account*, not about a real-world person. Linking the account to a real person is a different process, **identity proofing**: "The processes used to collect, validate, and verify information about a subject to establish assurance in the subject's claimed identity." It comes first, while the person is still what SP 800-63-4 calls an **applicant**, "A subject to be identity-proofed and enrolled"; authentication then happens at every sign-in.

SP 800-63-4 measures the two separately, and adds a third measure for sign-in through another organization. In its glossary:

- **IAL** (identity assurance level): "A category that conveys the degree of confidence that the subject's claimed identity is their real identity."
- **AAL** (authentication assurance level): "A category that describes the strength of the authentication process."
- **FAL** (federation assurance level): "A category that describes the process used in a federation transaction to communicate authentication events and subscriber attributes to an RP."

> [!NOTE]
> A strong sign-in doesn't prove a real-world identity. A security key proves it's the same account holder as last time. Whether that account holder is who they said they were at sign-up is a different question, answered by identity proofing.

## After Authentication: The Session

Nobody proves who they are on every click. After sign-in, the site starts a **session**, which the SP 800-63-4 glossary defines as "A persistent interaction between a subscriber and an endpoint, either an RP or a CSP. A session begins with an authentication event and ends with a session termination event. A session is bound by the use of a session secret that the subscriber's software (e.g., browser, application, OS) can present to the RP to prove association of the session with the authentication event."

On the web, that session secret is usually a cookie the browser sends with each request ([Networking 101's post on HTTP and HTTPS](/blog/2026/12/08/networking-101-http-and-https/) shows where it travels). The site treats whoever presents it as the person who signed in. The glossary names the matching threat, a **session hijack attack**: "An attack in which the attacker is able to insert themselves between a claimant and a verifier after a successful authentication exchange between the latter two parties."

A login protects the moment of sign-in. The session cookie it produces then stands in for the password, so it needs the same care. Cookie attributes, session fixation and logout are left to the Web Security 101 series.

## Authorization: Deciding What an Identity May Do

Once the site knows who is asking, it still has to decide what they may do. Three principles do most of the work.

**Least privilege.** RFC 4949 defines it as "The principle that a security architecture should be designed so that each system entity is granted the minimum system resources and authorizations that the entity needs to do its work."

**Deny by default.** The OWASP cheat sheet's [Deny by Default](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#deny-by-default) section starts from the fact that "The application must always make a decision, whether implicitly or explicitly, to either deny or permit the requested access." When no rule covers a request, that decision should be no: "For security purposes an application should be configured to deny access by default."

**Check on every request.** From [Validate the Permissions on Every Request](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#validate-the-permissions-on-every-request): "Permission should be validated correctly on every request, regardless of whether the request was initiated by an AJAX script, server-side, or any other source." And: "Validating permissions correctly on just the majority of requests is insufficient."

> [!WARNING]
> Hiding a button is not access control. A missing button stops honest users. The server has to refuse the request itself, because anyone can send a request without the page. OWASP puts it as "Developers must never rely on client-side access control checks" ([Verify that Authorization Checks are Performed in the Right Location](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html#verify-that-authorization-checks-are-performed-in-the-right-location)).

The rules themselves follow a model. In **role-based access control (RBAC)**, as the cheat sheet describes it, "permissions are associated with a role and the entity inherits the permissions of any roles assigned to it." In **attribute-based access control (ABAC)**, decisions depend on attributes of the user, of the resource and of the environment, combined by policies. For one real policy engine, see AWS IAM 101's [How AWS Decides to Allow or Deny a Request](/blog/2026/12/08/aws-iam-101-how-aws-decides/); Kubernetes 101 covers Kubernetes RBAC.

## Identifiers Are Never Reused

Every permission is attached to an identifier, so identifiers need one more property. The SP 800-63-4 glossary defines an **identifier** as "A data object that is associated with a single, unique entity (e.g., individual, device, or session) within a given context and is never assigned to any other entity within that context."

The last clause matters. If a system lets a username or an email address pass from a closed account to a new one, every permission and every shared file tied to that name passes with it, to a person nobody granted them to. A stable, never-reused identifier behind the friendly name avoids that. Post 4 returns to this with OpenID Connect's `iss` and `sub`.

People are not the only identities. Services, scripts and CI jobs are identified, authenticated and authorized too; [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](/blog/2026/11/28/non-human-identities-securing-machine-sprawl/) covers them.

## Try It: Authenticated, and Still Refused

Your own computer runs all three steps. Signing in to it identified and authenticated you; from then on, the operating system makes an authorization decision each time a program opens a file. In a terminal on macOS, in an empty scratch folder:

```text
$ echo "salary data" > report.txt
$ chmod 000 report.txt
$ id -u
501
$ stat -f '%Sp %u %N' report.txt
---------- 501 report.txt
$ cat report.txt
cat: report.txt: Permission denied
$ chmod 600 report.txt
$ stat -f '%Sp %u %N' report.txt
-rw------- 501 report.txt
$ cat report.txt
salary data
```

What happened:

- `id -u` prints your user ID, a number (yours may differ from `501`). That number, not your name, is the identifier the system checks.
- `stat` shows the file belongs to that same number. You are signed in, and you own the file.
- With every permission bit off (`----------`), `cat` is still refused. Authentication didn't change; the authorization rule said no.
- After `chmod 600` gives the owner read and write (`-rw-------`), the same command succeeds. The check ran again on the second `cat`, and this time the rule allowed it.

## What to Take Away

- Identification names an account, authentication proves the claim, and authorization decides what the account may do. A username is not a secret.
- The claimant proves possession of an authenticator to a verifier; a relying party may trust an identity provider's assertion instead of checking authenticators itself.
- Authentication proves "same account holder", not "real person". That is identity proofing, measured separately (IAL, AAL, FAL).
- After sign-in, the session secret stands in for the user. Whoever holds it is treated as them.
- Grant the least privilege, deny by default, and check authorization on the server for every request.
- Identifiers must never be reassigned, or permissions move with them.

For authentication versus authorization in a wider setting, try the free topic [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) on the quiz site. **Go deeper** (part of a paid plan): the topic [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access), on access-control models, account life cycles, OAuth, OpenID Connect and SAML.

**Next in this series:** [*Identity 101: Passwords, MFA and What Makes Sign-In Phishing-Resistant*](/blog/2026/12/09/identity-101-passwords-mfa-phishing-resistance/), on what a password can and can't prove, what counts as a second factor, and why some sign-in methods can't be relayed by a fake site.
