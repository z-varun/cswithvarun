---
layout: post
title: "Identity 101: Passwords, MFA and What Makes Sign-In Phishing-Resistant"
date: 2026-12-09 00:34:00 +0530
tags: [Identity, Identity 101, MFA, Phishing Resistance, Passwords]
description: "What a password can and can't prove, what counts as more than one factor, how one-time codes and push approvals work, why a code typed into a page can be relayed by a phishing site, and the two ways a sign-in method can be bound to the real site so that relaying fails."
excerpt: "What a password can and can't prove, what counts as more than one factor, how one-time codes and push approvals work, why a code typed into a page can be relayed by a phishing site, and the two ways a sign-in method can be bound to the real site so that relaying fails."
series: identity-101
---

*Previously in this series: [Identity 101: Identification, Authentication and Authorization](/blog/2026/12/09/identity-101-identification-authentication-authorization/), which separated the three questions every sign-in answers and named the roles in a digital identity system, including the verifier that checks a claimant's proof.*

This post is about that proof: what a password can't prove, what a second factor adds, and why only some methods stop a fake site from relaying what the user types.

## What a Password Can and Can't Do

NIST's Digital Identity Guidelines treat a password as "something you know" and say plainly, in [SP 800-63B-4 §3.1.1](https://doi.org/10.6028/NIST.SP.800-63B-4): "Passwords are not phishing-resistant."

A password is also the same every time. SP 800-63B-4 §3.2.7: "passwords are not considered replay-resistant because the same authenticator output (i.e., the password itself) is provided for each authentication." A password captured once, by a fake page for example, works again later.

What current guidance asks of a site that accepts passwords (§3.1.1.2):

- A minimum length, and no other rules: "Verifiers and CSPs SHALL NOT impose other composition rules (e.g., requiring mixtures of different character types) for passwords."
- No forced changes on a schedule, only when there is "evidence that the authenticator has been compromised."
- A check of each new password "against a blocklist that contains known commonly used, expected, or compromised passwords."
- A rate limit on failed attempts, and support for password managers and autofill.

The site also has to store passwords so that a stolen database is hard to use: salted and hashed with a slow password hashing scheme, as [Cryptography 101: Hash Functions, What They Guarantee and What They Don't](/blog/2026/12/08/cryptography-101-hash-functions/) explains. None of this stops a person from typing a good password into the wrong site.

## What Counts as More Than One Factor

[SP 800-63-4 §2.3.1](https://doi.org/10.6028/NIST.SP.800-63-4) defines three types of authentication factor:

| Factor | SP 800-63-4's example |
| --- | --- |
| Something you know | "a password" |
| Something you have | "a device containing a cryptographic key" |
| Something you are | "a fingerprint or other biometric characteristic data" |

**Multi-factor authentication (MFA)** means two or more *different* kinds. The same section: "Multiple instances of the same factor still constitute single-factor authentication. For example, a user-generated PIN and a password do not constitute two factors as they are both “something you know.”" Two things you know are still one factor.

Two more points from the same section:

- **A biometric never works alone.** "While biometric characteristics cannot be used for single-factor authentication, they can be used as an authentication factor for multi-factor authentication in combination with a physical authenticator (i.e., something you have)."
- **Security questions don't count at all.** "Knowledge-based authentication (KBA), where the claimant is prompted to answer questions that are presumably known only by the claimant, does not constitute an acceptable secret for digital authentication."

## One-Time Codes and Push Approvals

**Authenticator apps and tokens** can implement TOTP, the Time-Based One-Time Password algorithm, which [RFC 6238](https://www.rfc-editor.org/rfc/rfc6238.html) (Abstract) says "provides short-lived OTP values". At setup, the site and the app agree on a shared secret. Each code is an HMAC of the current time step under that secret, cut down to a few digits (§1.2: "HOTP(K,C) = Truncate(HMAC-SHA-1(K,C))", with a time value in place of the counter).

**Out-of-band codes** arrive on a separate channel: an app on a phone, a text message or a voice call. SP 800-63B-4 limits which channels count:

- Email is ruled out: "Email SHALL NOT be used for out-of-band authentication" (§3.1.3.1), because it may be reachable with only a password, intercepted or rerouted.
- Text and voice codes travel over the public switched telephone network (PSTN). §3.2.9: "there is one restricted authenticator: the use of the PSTN for out-of-band authentication". An organization that accepts it must accept its risks and offer subscribers an alternative.

**Push approvals** ask the user to tap "approve" on a phone. SP 800-63B-4 no longer accepts approval alone, even when the user is shown a code to compare on both screens. Its Note in §3.1.3 says that compare-and-approve method is "no longer considered acceptable because it increases the likelihood that the subscriber would approve an authentication request without actually comparing the secrets as required." It names “authentication fatigue” attacks, in which an attacker sends many requests, and the user might approve one "to eliminate the annoyance."

MITRE ATT&CK lists this as [T1621, Multi-Factor Authentication Request Generation](https://attack.mitre.org/techniques/T1621/). The defenses are the same in both sources:

- **Make the user carry a secret across.** MITRE's mitigation M1032 suggests "having users enter a one-time code provided by the login screen into the 2FA/MFA application". SP 800-63B-4 requires the same transfer, and says a short list of codes to pick from "is not sufficient", because the user can guess.
- **Limit the prompts.** Push verifiers "SHOULD implement a reasonable limit on the rate or total number of push notifications that will be sent since the last successful authentication" (SP 800-63B-4 §3.1.3.2).

Both fixes work against a flood of prompts. Neither stops the attack in the next section.

## Why a Typed Code Can Be Phished

SP 800-63B-4 §3.2.5 defines **phishing resistance** as "the ability of the authentication protocol to prevent the disclosure of authentication secrets and valid authenticator outputs to an impostor verifier (i.e., an attacker fraudulently posing as the verifier) without relying on the vigilance of the claimant."

The property belongs to the protocol, not to the user's training: a method that works only if the user spots the fake address doesn't count. The same section adds: "How the claimant is directed to the impostor verifier is not relevant."

Codes fail this test, and the standard says why: "Authenticators that involve the manual entry of an authenticator output (e.g., out-of-band and OTP authenticators) SHALL NOT be considered phishing-resistant because the manual entry does not bind the authenticator output to the specific session being authenticated. For example, an impostor verifier could relay an authenticator output to the verifier and successfully authenticate."

```text
User ----> Fake page ----> Real site
     types        passes on
  password+code   the same values
                  while the code is still valid
```

The fake page breaks nothing. It sits in the middle, passes on what the user types, and keeps the session the real site hands back. MITRE ATT&CK calls this position [T1557, Adversary-in-the-Middle](https://attack.mitre.org/techniques/T1557/), from which adversaries try "to intercept user credentials, including access tokens (Steal Application Access Token) and session cookies (Steal Web Session Cookie)."

So MFA stops a stolen password from being enough on its own. A one-time code or push approval can still be relayed in real time by a fake page. Only a phishing-resistant method stops that, because the protocol, not the person, notices the wrong site.

> [!NOTE]
> A padlock in the address bar shows an encrypted connection to the name in the address bar. A phishing site can have one too, for its own name. Phishing resistance can't depend on the user reading that name correctly.

## What Makes a Method Phishing-Resistant

SP 800-63B-4 §3.2.5: "Phishing resistance requires single- or multi-factor cryptographic authentication." The authenticator proves it holds a key instead of showing a secret the user retypes. "Two methods of phishing resistance are recognized: channel binding and verifier name binding."

**Verifier name binding** (§3.2.5.2) ties the proof to the site's name. The protocol "SHALL then generate an authenticator output that is cryptographically bound to a verifier identifier that is authenticated as part of the protocol." On the web, that is the site's domain name, so a fake site on another name gets no proof the real site accepts. The example is WebAuthn, the standard behind passkeys, which "provides phishing resistance through verifier name binding by choosing an authenticator secret based on the authenticated domain name of the verifier." [Passkeys Explained: How They Work and Why They Resist Phishing](/blog/2026/12/08/passkeys-explained/) shows how.

**Channel binding** (§3.2.5.1) ties the proof to the connection itself. The protocol binds "a channel identifier negotiated in establishing the authenticated protected channel to the authenticator output", for example by signing both together. A relay has two connections, so a proof bound to the first fails on the second. The example given is client-authenticated TLS, as used by the US government's PIV and CAC smart cards. The standard ranks this method higher, "because it is not vulnerable to the misissuance or misappropriation of verifier certificates": even an attacker holding a certificate for the real site's name can't relay a channel-bound proof.

| Method | What the proof is bound to | Relayed by a fake page? |
| --- | --- | --- |
| Password | Nothing | Yes |
| One-time code (app, text or call), typed | Nothing about the site | Yes |
| Push approval with a code from the screen | The sign-in session, which the fake page holds | Yes |
| Verifier name binding (WebAuthn) | The site's authenticated name | No |
| Channel binding (client-authenticated TLS) | This connection | No |

Where SP 800-63B-4 applies, offering one is required. §2.2: "Verifiers SHALL offer at least one phishing-resistant authentication option at AAL2", its middle assurance level.

## The Ways Around a Strong Sign-In

A passkey can't be used on the wrong site. The account is only as safe as every other way in: a password still accepted, a recovery email, a help desk.

**Recovery.** SP 800-63B-4 §4.2: "Account recovery is when a subscriber recovers from losing control of the authenticators that are needed to authenticate at a desired AAL." To make it rare, sites "SHOULD encourage subscribers to maintain at least two separate means of authentication" (§4.1.2.1). A recovery path that accepts something weaker than the sign-in becomes the real sign-in. Security questions, for instance, are not an acceptable secret at all.

**The session after sign-in.** A phishing-resistant method protects the moment of sign-in. After that, the session secret from post 1 carries the user's identity on every request, and stealing it skips the sign-in entirely. [Identity-First Cloud Detection and Response](/blog/2026/12/06/identity-first-cloud-detection-and-response/) covers how stolen sessions and tokens are spotted and revoked.

## Try It: A One-Time Code From the RFC's Test Vectors

RFC 6238's Appendix B publishes test vectors: a shared key of "12345678901234567890", Unix time as the clock, and the time step those vectors use (30 seconds). This script, `totp.py`, needs only Python's standard library:

```text
import hashlib, hmac, struct

# RFC 6238's public test key. Never use a real secret here.
KEY = b"12345678901234567890"
STEP = 30  # seconds per step, as in the test vectors
DIGITS = 8

def totp(unix_time):
    counter = unix_time // STEP
    msg = struct.pack(">Q", counter)
    mac = hmac.new(KEY, msg, hashlib.sha1).digest()
    offset = mac[-1] & 0x0F
    code = struct.unpack(">I", mac[offset:offset + 4])[0]
    code &= 0x7FFFFFFF
    return str(code % 10 ** DIGITS).zfill(DIGITS)

for t in (59, 1111111080, 1111111109,
          1111111111, 1234567890):
    print(t, totp(t))
```

Run it:

```text
$ python3 totp.py
59 94287082
1111111080 07081804
1111111109 07081804
1111111111 14050471
1234567890 89005924
```

Four rows match the SHA-1 rows of the RFC's table. The row for 1111111080 is added here: it falls in the same time step as 1111111109, so it gives the same code.

The code depends only on the key and the time. Nothing names the website, so a code typed into a fake page still works on the real one.

> [!WARNING]
> The key above is the RFC's public test key. A real TOTP secret, such as the one in a setup QR code, gives anyone who has it every future code. Never share it or paste it into a script.

## What to Take Away

- A password is not phishing-resistant or replay-resistant: anyone who learns it can use it again.
- Current guidance asks for a minimum length, a blocklist check and a rate limit, not composition rules or scheduled changes.
- MFA needs two different kinds of factor. Two things you know are one factor; security questions aren't a factor at all.
- MFA stops a stolen password from being enough. A typed code or push approval can still be relayed in real time by a fake page.
- Phishing resistance comes from binding the proof to the site's name or to the connection, so the protocol, not the person, notices the wrong site.
- Recovery and sessions are the ways around a strong sign-in.

The free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic covers password guidance, factors and MFA, and the free [Passkeys explained](https://quiz.cswithvarun.com/#/blog/passkeys-explained) quiz covers the passkeys post. **Go deeper** (part of a paid plan): the story [From phishing email to breach](https://quiz.cswithvarun.com/#/story/phishing-breach), whose steps include a fake login page and an MFA fatigue attack, and the [Passkeys and passwordless sign-in](https://quiz.cswithvarun.com/#/cyber-security/passkeys) topic.

**Next in this series:** [*Identity 101: OAuth 2.0, Letting an App Act for You Without Your Password*](/blog/2026/12/09/identity-101-oauth-2/), on giving an app limited access to an account without handing it the password.
