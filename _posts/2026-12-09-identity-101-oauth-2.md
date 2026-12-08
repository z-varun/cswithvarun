---
layout: post
title: "Identity 101: OAuth 2.0, Letting an App Act for You Without Your Password"
date: 2026-12-09 00:44:00 +0530
tags: [Identity, Identity 101, OAuth, PKCE, Authorization]
description: "The problem OAuth 2.0 solves, its four roles, what access tokens, scopes and refresh tokens are, how the authorization code flow with PKCE works, which older flows current guidance rules out, and why OAuth on its own is not a way to log a user in."
excerpt: "The problem OAuth 2.0 solves, its four roles, what access tokens, scopes and refresh tokens are, how the authorization code flow with PKCE works, which older flows current guidance rules out, and why OAuth on its own is not a way to log a user in."
series: identity-101
---

*Previously in this series: [Identity 101: Passwords, MFA and What Makes Sign-In Phishing-Resistant](/blog/2026/12/09/identity-101-passwords-mfa-phishing-resistance/), on what each sign-in method proves and which methods a fake site can't relay.*

The first two posts were about a person proving who they are to a service. This post adds a third party: a calendar app that wants to read your tasks from a project tool, or a printing service that wants your photos. The app needs some access to your account, and it should not get your password.

**OAuth 2.0** is the standard way to give it that access. This post covers its roles and tokens, the authorization code flow with PKCE, what current guidance rules out, and why OAuth by itself does not log anyone in.

## The Problem: Sharing a Password with an App

[RFC 6749 §1](https://www.rfc-editor.org/rfc/rfc6749.html#section-1), the OAuth 2.0 specification, starts with the old way, where "the resource owner shares its credentials with the third party". The app then gets all of your access, for as long as it likes, and "Resource owners cannot revoke access to an individual third party without revoking access to all third parties, and must do so by changing the third party's password."

The fix, in the same section: "OAuth addresses these issues by introducing an authorization layer and separating the role of the client from that of the resource owner." In RFC 6749's own example, an end-user lets a printing service reach her photos on a photo-sharing service "without sharing her username and password with the printing service". She signs in at a server the photo-sharing service trusts, and that server gives the printing service its own credential, an access token.

OAuth hands an app a limited key to some of your data. It was not designed to tell the app who you are; that is the next post.

## Four Roles

RFC 6749 [§1.1](https://www.rfc-editor.org/rfc/rfc6749.html#section-1.1) names four roles, summarized here:

| Role | What it does | In the printing example |
| --- | --- | --- |
| Resource owner | Grants access to a protected resource | The end-user |
| Client | Makes requests "on behalf of the resource owner and with its authorization" | The printing service |
| Authorization server | Authenticates the resource owner, gets approval, issues access tokens | The server where she signs in and approves |
| Resource server | Hosts the protected resources and accepts access tokens | The photo-sharing service's API |

In OAuth, **client** means the app that wants access, not your browser: "The term "client" does not imply any particular implementation characteristics". RFC 6749 [§2.1](https://www.rfc-editor.org/rfc/rfc6749.html#section-2.1) splits clients in two: **confidential** clients can keep a credential secret (code on a server), and **public** clients can't (an installed app or a browser app).

The abstract flow of [§1.2](https://www.rfc-editor.org/rfc/rfc6749.html#section-1.2), redrawn, with "app" for the client and "API" for the resource server:

```text
App --(A) asks for access ------------> Resource owner
App <-(B) authorization grant --------- Resource owner
App --(C) authorization grant --------> Authorization server
App <-(D) access token ---------------- Authorization server
App --(E) access token ---------------> API
App <-(F) the protected data ---------- API
```

The **authorization grant** in (B) is the app's proof that you approved.

## Access Tokens, Scopes and Refresh Tokens

An **access token**, in [§1.4](https://www.rfc-editor.org/rfc/rfc6749.html#section-1.4): "An access token is a string representing an authorization issued to the client." The app usually sends it in the `Authorization` header of each API request ([RFC 6750 §2.1](https://www.rfc-editor.org/rfc/rfc6750.html#section-2.1); the header is shown in [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/)).

The same section says "The string is usually opaque to the client." An access token is meant for the API, not for the app. The app passes it along; the API decides what it allows.

A **scope** is what the token covers, such as read-only access to tasks. The app asks for a scope, but [§3.3](https://www.rfc-editor.org/rfc/rfc6749.html#section-3.3) is clear that it may get less: "The authorization server MAY fully or partially ignore the scope requested by the client, based on the authorization server policy or the resource owner's instructions." When that happens, the server must return a `scope` value saying what was actually granted, so the app should check it.

A **refresh token** ([§1.5](https://www.rfc-editor.org/rfc/rfc6749.html#section-1.5)) lets an app get new access tokens when the current one runs out, so access tokens can have a short lifetime. It can get "additional access tokens with identical or narrower scope", never wider. Refresh tokens "are intended for use only with authorization servers and are never sent to resource servers" (same section).

Most access tokens are **bearer tokens**. [RFC 6750's abstract](https://www.rfc-editor.org/rfc/rfc6750.html): "Any party in possession of a bearer token (a "bearer") can use it to get access to the associated resources (without demonstrating possession of a cryptographic key)." Like cash, whoever holds it can spend it. Current guidance therefore recommends **sender-constrained** tokens, which work only for a sender that proves it knows a secret, "to prevent misuse of stolen and leaked access tokens"; [RFC 9700 §2.2.1](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.2.1) names mutual TLS and DPoP as ways to do it.

## The Authorization Code Flow, with PKCE

The **authorization code flow**, in words:

1. The app sends your browser to the authorization server, saying which app it is, what scope it wants and where to send you back (the **redirect URI**).
2. You sign in there, not in the app, and approve the request.
3. The authorization server sends your browser back to the app's redirect URI with a one-time **authorization code**. RFC 6749 [§4.1.2](https://www.rfc-editor.org/rfc/rfc6749.html#section-4.1.2) requires the code to expire shortly and to be used only once.
4. The app exchanges the code for tokens at the authorization server's token endpoint, in a direct request from the app, so the tokens never sit in the browser's address bar.

The weak point is step 3: the code travels through the browser and, on a phone, through the operating system. [RFC 7636](https://www.rfc-editor.org/rfc/rfc7636.html) opens with it: "OAuth 2.0 public clients utilizing the Authorization Code Grant are susceptible to the authorization code interception attack." In the case [its introduction](https://www.rfc-editor.org/rfc/rfc7636.html#section-1) describes, a malicious app on the same phone receives the code meant for the real app and redeems it.

**PKCE** (Proof Key for Code Exchange, said "pixy") closes that gap:

- Before step 1, the app makes a fresh random secret, the `code_verifier`.
- In step 1 it sends only a hash of it, the `code_challenge`: `BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))` ([§4.2](https://www.rfc-editor.org/rfc/rfc7636.html#section-4.2)). This is the `S256` method.
- In step 4 it sends the verifier itself. The server hashes it and compares the result with the challenge it stored with the code ([§4.6](https://www.rfc-editor.org/rfc/rfc7636.html#section-4.6)). No match, no tokens.

An app that intercepted the code never saw the verifier, so the code is worthless to it: "the challenge cannot be used without the verifier" ([§7.2](https://www.rfc-editor.org/rfc/rfc7636.html#section-7.2)).

Current guidance applies PKCE everywhere. [RFC 9700 §2.1.1](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.1): "Public clients MUST use PKCE [RFC7636] to this end"; it is recommended for confidential clients too, "including web applications." The challenge must be new each time: "the PKCE challenge or OpenID Connect nonce MUST be transaction-specific and securely bound to the client and the user agent in which the transaction was started."

> [!NOTE]
> PKCE proves that the app redeeming a code is the one that asked for it. It doesn't hide the code, and it doesn't encrypt anything; it makes a stolen code useless on its own. Nor does it replace client authentication, which RFC 9700 [§2.5](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.5) asks for separately, where feasible.

## What Current Guidance Rules Out

RFC 6749's security advice has since been brought up to date by [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html), a Best Current Practice (BCP 240) that "updates and extends the threat model and security advice given in RFCs 6749, 6750, and 6819". Four of its rules:

- **Exact redirect matching** ([§2.1](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1)): "When comparing client redirection URIs against pre-registered URIs, authorization servers MUST utilize exact string matching except for port numbers in localhost redirection URIs of native apps". Looser matching can send codes or tokens to an address the app doesn't control.
- **No implicit grant** ([§2.1.2](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1.2)). This older flow returned the access token straight in the browser redirect, with no code. Now "clients SHOULD NOT use the implicit grant (response type token) or other response types issuing access tokens in the authorization response", except under conditions the section spells out. The authorization code flow with PKCE takes its place.
- **No password grant** ([§2.4](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.4)). It let an app take your password and trade it for a token: "The resource owner password credentials grant [RFC6749] MUST NOT be used." It also trains people to enter their credentials "in places other than the authorization server".
- **Least privilege for tokens** ([§2.3](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.3)): "access tokens SHOULD be audience-restricted to a specific resource server or, if that is not feasible, to a small set of resource servers." Each API must then check, on every request, that the token was meant for it, and refuse it if not.

## OAuth Is Not a Login Protocol

It is tempting to treat "has a token" as "is signed in as this user". [OpenID Connect Core 1.0 §1](https://openid.net/specs/openid-connect-core-1_0.html#Introduction) says why that falls short. OAuth 2.0 and RFC 6750 "define mechanisms to obtain and use Access Tokens to access resources but do not define standard methods to provide identity information. Notably, without profiling OAuth 2.0, it is incapable of providing information about the authentication of an End-User."

[RFC 6749 §10.16](https://www.rfc-editor.org/rfc/rfc6749.html#section-10.16) shows the danger: a token obtained for another app, or stolen, can be handed to an app that treats tokens as proof of identity. In its words, "Any public client that makes the assumption that only the resource owner can present it with a valid access token for the resource is vulnerable to this type of attack." Signing users in needs a token addressed to the app that says who signed in, which OpenID Connect adds.

The consent screen is the other side of this. The MITRE ATT&CK technique [Steal Application Access Token (T1528)](https://attack.mitre.org/techniques/T1528/) includes this abuse of consent: "Adversaries can leverage OAuth authorization by constructing a malicious application designed to be granted access to resources with the target user's OAuth token."

> [!WARNING]
> A consent screen grants real access. Approving an unknown app's request to read mail gives that app the mailbox, with no password stolen; once the token is granted, the app "can gain potentially long-term access to features of the user account" (same page).

The defenses MITRE lists:

- **Audit:** administrators "should perform an audit of all OAuth applications and the permissions they have been granted to access organizational data", to set a baseline and then periodically, and "Suspicious applications should be investigated and removed."
- **Restrict consent:** require an administrator's approval instead of letting users approve third-party apps themselves.
- **Training:** "Users need to be trained to not authorize third-party applications they don't recognize", and to be wary of broad requests such as reading email.

## Try It: Check PKCE's Test Vector

RFC 7636 [Appendix B](https://www.rfc-editor.org/rfc/rfc7636.html#appendix-B) gives a sample verifier and the challenge it should produce. `tr` turns ordinary base64 into base64url (`+` and `/` become `-` and `_`) and drops the `=` padding:

```bash
printf 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' \
  | openssl dgst -sha256 -binary \
  | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

That is the `code_challenge` printed in the RFC. The verifier is the RFC's published example; a real one is never shown or logged.

A fresh verifier is 32 random bytes, encoded the same way (counted here, not printed):

```bash
openssl rand 32 | base64 | tr '+/' '-_' \
  | tr -d '=\n' | wc -c
```

```text
      43
```

43 characters, as RFC 7636 [§4.1](https://www.rfc-editor.org/rfc/rfc7636.html#section-4.1) describes. Both commands gave the same results with macOS's built-in `openssl` (LibreSSL) and with OpenSSL. The point: in step 1 the authorization server sees only the hash, which can't be turned back into the verifier; the verifier first appears in step 4, in the app's direct request to the token endpoint.

## What to Take Away

- OAuth 2.0 gives an app its own limited token instead of your password, and that access can be revoked on its own.
- Four roles: resource owner, client (the app), authorization server, resource server (the API).
- An access token is for the API, not the app. A bearer token works for whoever holds it.
- A scope can be granted narrower than asked; a refresh token can never widen it.
- Use the authorization code flow with PKCE, for every kind of client.
- Current guidance (RFC 9700) requires exact redirect matching, advises against the implicit grant and forbids the password grant.
- OAuth alone doesn't sign anyone in; a consent screen grants real access.

Workload identities and the tokens they use are covered in [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](/blog/2026/11/28/non-human-identities-securing-machine-sprawl/). The free [Securing AI agents and MCP servers](https://quiz.cswithvarun.com/#/blog/securing-agents-mcp) topic asks about tokens an agent uses on a user's behalf. **Go deeper** (part of a paid plan): the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic has practice questions on OAuth roles, grants, PKCE and scopes.

**Next in this series:** [*Identity 101: OpenID Connect, Signing In with Someone Else's Account*](/blog/2026/12/09/identity-101-openid-connect/), on how OpenID Connect adds sign-in on top of OAuth 2.0, and the checks an app must make on the ID token it receives.
