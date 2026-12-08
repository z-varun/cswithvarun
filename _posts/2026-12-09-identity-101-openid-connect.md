---
layout: post
title: "Identity 101: OpenID Connect, Signing In with Someone Else's Account"
date: 2026-12-09 00:54:00 +0530
tags: [Cybersecurity, Identity, Identity 101, OpenID Connect, JWT]
description: "How OpenID Connect adds sign-in to OAuth 2.0, what an ID token says and how an app must check it, why the issuer and subject together are the only stable user identifier, how an ID token differs from an access token, and why a JWT is signed but not secret."
excerpt: "How OpenID Connect adds sign-in to OAuth 2.0, what an ID token says and how an app must check it, why the issuer and subject together are the only stable user identifier, how an ID token differs from an access token, and why a JWT is signed but not secret."
series: identity-101
---

*Previously in this series: [Identity 101: OAuth 2.0, Letting an App Act for You Without Your Password](/blog/2026/12/09/identity-101-oauth-2/), on how an app gets a limited key to some of your data without ever seeing your password.*

OAuth 2.0 gives an app an access token so it can call an API on a user's behalf. It does not tell the app who the user is. The OpenID Connect specification says so in its introduction: "without profiling OAuth 2.0, it is incapable of providing information about the authentication of an End-User."

"Sign in with" buttons need exactly that missing piece: the app wants to know who just signed in, without ever handling that person's password. **OpenID Connect** (OIDC) adds it. This post covers what OpenID Connect adds to OAuth, what an ID token says, the checks an app must make before trusting one, which claims identify a user and which don't, how an ID token differs from an access token, and why anyone holding a token can read it.

## An Identity Layer on OAuth

The abstract of [OpenID Connect Core 1.0](https://openid.net/specs/openid-connect-core-1_0.html) describes it in one line: "OpenID Connect 1.0 is a simple identity layer on top of the OAuth 2.0 protocol. It enables Clients to verify the identity of the End-User based on the authentication performed by an Authorization Server".

The app switches it on with a scope. From [§1](https://openid.net/specs/openid-connect-core-1_0.html#Introduction): "Use of this extension is requested by Clients by including the openid scope value in the Authorization Request." The same section renames two of OAuth's roles: "OAuth 2.0 Authentication Servers implementing OpenID Connect are also referred to as OpenID Providers (OPs). OAuth 2.0 Clients using OpenID Connect are also referred to as Relying Parties (RPs)."

In this series' terms, the **OpenID Provider** is the identity provider: it checks the user's password, passkey or other authenticator. The app is the **relying party**: it never sees those authenticators, and relies on the provider's word instead.

The usual flow is OAuth's authorization code flow with the `openid` scope added. [§3.1.1](https://openid.net/specs/openid-connect-core-1_0.html#CodeFlowSteps) lists its steps; redrawn:

```text
Browser              App (RP)              OpenID Provider
   |                    |                         |
   | 1. "Sign in"       |                         |
   |------------------->|                         |
   | 2. sent to provider (scope includes openid)  |
   |--------------------------------------------->|
   | 3. user signs in at the provider, consents   |
   | 4. sent back to the app with a code          |
   |<---------------------------------------------|
   |------------------->|                         |
   |                    | 5. code for tokens      |
   |                    |------------------------>|
   |                    | 6. ID token and         |
   |                    |    access token         |
   |                    |<------------------------|
   |                    | 7. app checks the ID token
   |                    |    and reads who signed in
```

Step 7 is the one this post is about. The spec's own wording for it: "Client validates the ID token and retrieves the End-User's Subject Identifier."

## The ID Token

[§2](https://openid.net/specs/openid-connect-core-1_0.html#IDToken): "The primary extension that OpenID Connect makes to OAuth 2.0 to enable End-Users to be Authenticated is the ID Token data structure. The ID Token is a security token that contains Claims about the Authentication of an End-User by an Authorization Server when using a Client, and potentially other requested Claims. The ID Token is represented as a JSON Web Token (JWT)".

A **claim** is one named statement in the token. The ones a beginner needs, all from §2:

| Claim | What it says |
| --- | --- |
| `iss` | "Issuer Identifier for the Issuer of the response": which provider made the token |
| `sub` | "A locally unique and never reassigned identifier within the Issuer for the End-User" |
| `aud` | Who the token is for: it "MUST contain the OAuth 2.0 client_id of the Relying Party as an audience value." |
| `exp` | The time "on or after which the ID Token MUST NOT be accepted by the RP" |
| `iat` | "Time at which the JWT was issued." |
| `nonce` | "String value used to associate a Client session with an ID Token, and to mitigate replay attacks." |

Three optional claims, `auth_time`, `acr` and `amr`, describe when and how the user signed in: for instance, `amr` values "might indicate that both password and OTP authentication methods were used." That ties back to post 2: an app can ask for these claims, and if it asked for `acr`, the Client "SHOULD check that the asserted Claim Value is appropriate" (§3.1.3.7).

> [!NOTE]
> "The ID token is the session" is wrong. The spec says under `exp`: "The ID Token expiration time is unrelated the lifetime of the authenticated session between the RP and the OP." (The missing "to" is in the original.) The ID token tells the app who signed in. The app then starts its own session, with its own lifetime.

## Checking an ID Token

An ID token is evidence, and the app has to test it before believing it. [§3.1.3.7](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation) lists the checks. Five of them matter most:

1. **Issuer.** "The Issuer Identifier for the OpenID Provider (which is typically obtained during Discovery) MUST exactly match the value of the iss (issuer) Claim."
2. **Audience.** "The ID Token MUST be rejected if the ID Token does not list the Client as a valid audience, or if it contains additional audiences not trusted by the Client."
3. **Signature.** "The Client MUST use the keys provided by the Issuer."
4. **Expiry.** "The current time MUST be before the time represented by the exp Claim."
5. **Nonce.** "If a nonce value was sent in the Authentication Request, a nonce Claim MUST be present and its value checked to verify that it is the same value as the one that was sent in the Authentication Request."

A valid signature settles only who made the token. A token correctly signed by the right provider but issued to a different app fails check 2, and one that has expired fails check 4.

The same section allows a shortcut for the signature. When the app receives the ID token directly from the provider's token endpoint, as in the flow above, "the TLS server validation MAY be used to validate the issuer in place of checking the token signature." That replaces the signature check in that flow. It replaces none of the others: audience, expiry and nonce are still checked.

Where do "the keys provided by the Issuer" come from? [OpenID Connect Discovery 1.0, §4](https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig): providers that support it "MUST make a JSON document available at the path formed by concatenating the string /.well-known/openid-configuration to the Issuer." That document's `jwks_uri` ([§3](https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata)) points to a set of keys that "contains the signing key(s) the RP uses to validate signatures from the OP." These are public keys: [Cryptography 101: Public-Key Cryptography, Key Pairs, Key Exchange and Signatures](/blog/2026/12/08/cryptography-101-public-key-cryptography/) explains why a public key can check a signature that only the holder of the private key could make.

> [!IMPORTANT]
> "The library checks everything" is not quite true. A library can check the signature with the provider's keys. Only the app knows which provider it trusts, its own client ID and the nonce it sent, so the issuer, audience and nonce checks need the app's own values.

## Who Is This User? Issuer Plus Subject

Once the token passes, the app has to decide which of its accounts this person is. [§5.7](https://openid.net/specs/openid-connect-core-1_0.html#ClaimStability) is direct: "The sub (subject) and iss (issuer) Claims from the ID Token, used together, are the only Claims that an RP can rely upon as a stable identifier for the End-User".

An email address looks like a natural account key, and the same section rules it out: "an Issuer MAY re-use an email Claim Value across different End-Users at different points in time, and the claimed email address for a given End-User MAY change over time. Therefore, other Claims such as email, phone_number, preferred_username, and name MUST NOT be used as unique identifiers for the End-User".

Why the issuer too, and not `sub` alone? A `sub` is unique only "within the Issuer". Two providers choose their subject identifiers independently, so they could pick the same string for two different people. [NIST SP 800-63C-4](https://pages.nist.gov/800-63-4/sp800-63c.html#federated-identifier), under "Federated Identifiers", says the same about federation in general: "it is imperative that an RP never process the subject identifier without accounting for the IdP that issued the subject identifier."

So the account key is the pair (issuer, subject). An email address is something the user has today, not who they are.

## ID Token or Access Token?

The flow above returns two tokens, and they are for different readers:

| Question | ID token | Access token |
| --- | --- | --- |
| Made for | The app that asked for it (`aud` is its client ID) | An API (post 3) |
| Says | Who signed in and, optionally, when and how | What the holder may do at that API |
| Checked by | The app | The API |

Both can be JWTs that look alike. [RFC 9068](https://www.rfc-editor.org/rfc/rfc9068.html), which profiles access tokens as JWTs, says in §5: "The JWT access token data layout described here is very similar to that of the id_token as defined by [OpenID.Core]. The explicit typing required in this profile, in line with the recommendations in [RFC8725], helps the resource server to distinguish between JWT access tokens and OpenID Connect ID Tokens." An API that uses that profile "MUST verify that the "typ" header value is "at+jwt" or "application/at+jwt" and reject tokens carrying any other value" (§4).

The risk of a token reaching the wrong reader has a name in [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html), JSON Web Token Best Current Practices. §2.7, "Substitution Attacks": "There are attacks in which one recipient will be given a JWT that was intended for it and will attempt to use it at a different recipient for which that JWT was not intended." The defense, §3.9: the recipient "MUST validate the audience value, and if the audience value is not present or not associated with the recipient, it MUST reject the JWT."

So an API should accept only access tokens issued for it. An ID token was made for the app that asked for it, and sending it to an API as a key mixes up the two jobs.

## A JWT Is Signed, Not Secret

[RFC 7519](https://www.rfc-editor.org/rfc/rfc7519.html), the JWT standard, §3: "A JWT is represented as a sequence of URL-safe parts separated by period ('.') characters. Each part contains a base64url-encoded value." A signed JWT has three parts: a **header** (which algorithm signed it), the **claims** and the **signature**.

Base64url is an encoding, not encryption. Anyone who holds a signed token can decode its first two parts and read every claim, with no key at all. The key is needed only to check the signature. OpenID Connect Core §2 says ID Tokens "MUST be signed" and may be "optionally both signed and then encrypted": encryption is an option the app and the provider set up between them.

The signature protects against changes, as long as the receiver checks it properly. RFC 8725 §2.1 describes a classic mistake: "The algorithm can be changed to "none" by an attacker, and some libraries would trust this value and "validate" the JWT without checking any signature." The fix, §3.1, is to decide the algorithms in advance instead of trusting the token's header: "Libraries MUST enable the caller to specify a supported set of algorithms and MUST NOT use any other algorithms when performing cryptographic operations."

> [!WARNING]
> "The token is encrypted, so it's safe to put anything in it" is wrong for a signed JWT. Signed means tamper-evident, not private. Don't put anything in a token that its holder shouldn't read, and never paste a real token into a website or a chat to "decode" it: whoever receives it can read every claim in it.

## Try It: Build and Read a Token Yourself

You can see all of this with a token you make yourself from placeholder values. It has a header and claims like a real ID token, but its third part is the literal text `not-a-real-signature`: no key is involved, and no app would accept it. In a terminal on macOS (bash or zsh):

```bash
b64url() { base64 | tr '/+' '_-' | tr -d '=\n'; }
H=$(printf '{"alg":"RS256","typ":"JWT"}' | b64url)
P=$(printf '%s' \
  '{"iss":"https://op.example.com",' \
  '"sub":"user-8f41c2","aud":"demo-client",' \
  '"nonce":"n-7Qx2v9Lk","exp":1767225600}' | b64url)
TOKEN="$H.$P.not-a-real-signature"
echo "$TOKEN"
```

`b64url` turns standard base64 into base64url: `+` and `/` become `-` and `_`, and the `=` padding goes. The token, one long line:

```text
eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL29wLmV4YW1wbGUuY29tIiwic3ViIjoidXNlci04ZjQxYzIiLCJhdWQiOiJkZW1vLWNsaWVudCIsIm5vbmNlIjoibi03UXgydjlMayIsImV4cCI6MTc2NzIyNTYwMH0.not-a-real-signature
```

Now read it back the way anyone holding it could. `unb64` reverses the swap, restores the padding and decodes:

```bash
unb64() {
  tr '_-' '/+' \
    | awk '{while (length($0) % 4) $0 = $0 "="; print}' \
    | base64 -d
}
echo "$TOKEN" | cut -d. -f1 | unb64; echo
echo "$TOKEN" | cut -d. -f2 | unb64; echo
```

```text
{"alg":"RS256","typ":"JWT"}
{"iss":"https://op.example.com","sub":"user-8f41c2","aud":"demo-client","nonce":"n-7Qx2v9Lk","exp":1767225600}
```

No key was needed. `exp` is a count of seconds since 1970 in UTC (§2); macOS's `date` converts it with `-r`:

```bash
date -u -r 1767225600
```

```text
Thu Jan  1 00:00:00 UTC 2026
```

Run each check from this post against what you decoded. The issuer has to be exactly the provider the app trusts. The audience has to be the app's own client ID, here `demo-client`. The nonce has to match the one the app sent. This `exp` has already passed, so the token fails the expiry check whatever its signature says. And the signature, the one part you couldn't read, is the one part that needs the provider's key to check.

## What to Take Away

- OAuth alone doesn't say who the user is; OpenID Connect adds the ID token.
- The `openid` scope switches it on. Provider: OpenID Provider; app: Relying Party.
- An ID token says who signed in, for which app, and until when.
- Check issuer, audience, signature, expiry and nonce. A valid signature alone isn't enough.
- The signing keys come from the provider's `jwks_uri`.
- Key accounts by (issuer, subject), never by email.
- ID tokens are for the app; access tokens are for APIs.
- The ID token isn't the session: the app runs its own.
- A signed JWT is readable by anyone who holds it.
- Fix the accepted algorithms in advance; never let the token's `alg` choose it.

For OpenID Connect tokens used by CI pipelines and workloads instead of people, see [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](/blog/2026/11/28/non-human-identities-securing-machine-sprawl/).

**Go deeper** (part of a paid plan): the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic includes questions on OpenID Connect, and the blog topic [Non-human identities](https://quiz.cswithvarun.com/#/blog/non-human-identities) covers OIDC tokens in CI.

**Next in this series:** [*Identity 101: SAML and Enterprise Single Sign-On*](/blog/2026/12/09/identity-101-saml-enterprise-sso/), on how SAML carries a signed assertion from an identity provider to an app, what the app must check, and why disabling an account doesn't end every session at once.
