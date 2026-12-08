---
layout: post
title: "Identity 101: SAML and Enterprise Single Sign-On"
date: 2026-12-09 01:04:00 +0530
tags: [Identity, Identity 101, SAML, Single Sign-On, Federation]
description: "What single sign-on and federation mean, how SAML 2.0 carries a signed assertion from an identity provider to an application through the browser, what the application must check before it trusts one, why the identity provider's signing key is so valuable, and why turning off an account at the identity provider doesn't end every session at once."
excerpt: "What single sign-on and federation mean, how SAML 2.0 carries a signed assertion from an identity provider to an application through the browser, what the application must check before it trusts one, why the identity provider's signing key is so valuable, and why turning off an account at the identity provider doesn't end every session at once."
series: identity-101
---

*Previously in this series: [Identity 101: OpenID Connect, Signing In with Someone Else's Account](/blog/2026/12/09/identity-101-openid-connect/), on how an ID token adds sign-in to OAuth 2.0 and how an app must check it.*

Post 1 split sign-in into roles: a verifier that checks the user's authenticators, and a relying party that acts on the result. In a company, one identity provider often signs everyone in, and many applications accept its word instead of keeping passwords of their own.

This last post covers how that works with SAML 2.0: the browser flow, the checks an application must make before it trusts what arrives, why the identity provider's signing key is so valuable, and why disabling an account in one place doesn't end every session at once.

## Single Sign-On and Federation

[NIST SP 800-63C-4](https://pages.nist.gov/800-63-4/sp800-63c.html#def-and-acr), the federation volume of the Digital Identity Guidelines, defines **single sign-on** as "An authentication process by which one account and its authenticators are used to access multiple applications in a seamless manner, generally implemented with a federation protocol."

**Federation** is the mechanism underneath ([introduction](https://pages.nist.gov/800-63-4/sp800-63c.html#introduction)): "Federation is the process of authenticating a subscriber to a relying party (RP) without the RP directly verifying the subscriber's authenticators." What the application receives instead is an **assertion**: "A statement from an IdP to an RP that contains information about an authentication event for a subscriber" ([SP 800-63-4 glossary](https://pages.nist.gov/800-63-4/sp800-63.html#def)).

The trade-off follows: one strong sign-in protects every connected application, and one account taken over opens all of them.

## SAML's Parts

The [SAML V2.0 Technical Overview](https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html) (informative; the requirements are in the Core, Bindings and Profiles specifications) describes SAML as "a framework for exchanging security information between online business partners." For single sign-on (§3.1), "SAML defines the roles called identity provider (IdP) and service provider (SP)." Each standard has its own names for the two roles:

| Role | SAML | OpenID Connect | NIST SP 800-63C |
| --- | --- | --- | --- |
| Signs the user in and vouches for them | Identity provider (IdP) | OpenID Provider (OP) | Identity provider (IdP) |
| Accepts that statement | Service provider (SP) | Relying Party (RP) | Relying party (RP) |

The statement itself is the **assertion**. [SAML Core §2](https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf) says "An assertion is a package of information that supplies zero or more statements made by a SAML authority", and defines three kinds of statement: authentication, attribute and authorization decision.

Three more words come from the Technical Overview (§4.3). **Protocols** are the request and response messages. **Bindings** "detail exactly how the various SAML protocol messages can be carried over underlying transport protocols", such as HTTP redirects and HTML form posts. **Profiles** combine assertions, protocols and bindings for one use case. Sign-in in a browser uses the **Web Browser SSO** profile.

## Two Ways In: SP-Initiated and IdP-Initiated

A sign-in can start at either end (Technical Overview §5.1.1). In the **SP-initiated** flow, the user opens the application first, and "the SP sends the user to an IdP to authenticate. The IdP builds an assertion representing the user's authentication at the IdP and then sends the user back to the SP with the assertion."

With the HTTP Redirect binding for the request and the HTTP POST binding for the response (the Overview's first example, §5.1.2), the flow looks like this:

```text
Browser               App (SP)                IdP
   |  1. open a page      |                    |
   |--------------------->|                    |
   |  2. redirect to IdP, |                    |
   |     with a request   |                    |
   |<---------------------|                    |
   |  3. request ---------------------------->|
   |  4. user signs in at the IdP              |
   |  5. HTML form holding the signed          |
   |     response <----------------------------|
   |  6. POST the response|                    |
   |--------------------->|                    |
   |  7. app checks it and starts a session    |
```

In the common browser flow the assertion travels through the user's browser. That is why it must be signed, and why the app checks who it was meant for. SP 800-63C-4 calls this the [front channel](https://pages.nist.gov/800-63-4/sp800-63c.html#front-channel): "In the SAML Web SSO profile defined in [SAML-WebSSO], the SAML assertion is presented in the front channel."

In the **IdP-initiated** flow, "the user is visiting an IdP where they are already authenticated and they click on a link to a partner SP", and the application receives an **unsolicited response**. The [OWASP SAML Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html#unsolicited-response-ie-idp-initiated-sso-considerations-for-service-providers) names the cost: "Unsolicited Response is inherently less secure by design due to the lack of login CSRF protection." With no request of its own to match, the application can't tell whether the user meant to sign in.

## What the Application Must Check

An assertion in SAML's Web Browser SSO profile is a **bearer** assertion: it works for whoever presents it. SP 800-63C-4's section on [bearer assertions](https://pages.nist.gov/800-63-4/sp800-63c.html#bearer) spells out the risk: "If an attacker can capture or manufacture a valid assertion or assertion reference that represents a subscriber and can successfully present that assertion or reference to the RP, then the attacker could impersonate the subscriber at that RP."

[SAML Profiles §4.1.4.3](https://docs.oasis-open.org/security/saml/v2.0/saml-profiles-2.0-os.pdf) begins "Regardless of the SAML binding used, the service provider MUST do the following:", and the list includes:

- **Signature.** "Verify any signatures present on the assertion(s) or the response". Over the POST binding, §4.1.4.5 adds that "the enclosed assertion(s) MUST be signed."
- **Recipient.** "Verify that the Recipient attribute in any bearer <SubjectConfirmationData> matches the assertion consumer service URL to which the <Response> or artifact was delivered".
- **Time window.** "Verify that the NotOnOrAfter attribute in any bearer <SubjectConfirmationData> has not passed, subject to allowable clock skew between the providers".
- **Request match.** "Verify that the InResponseTo attribute in the bearer <SubjectConfirmationData> equals the ID of its original <AuthnRequest> message", unless the response is unsolicited. An IdP-initiated sign-in can't offer this check.
- **Audience.** "The assertion(s) containing a bearer subject confirmation MUST contain an <AudienceRestriction> including the service provider's unique identifier as an <Audience>" (§4.1.4.2), and [SAML Core §2.5.1.4](https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf) says that condition is valid "if and only if the SAML relying party is a member of one or more of the audiences specified". An assertion meant for another application at the same company fails.
- **Replay.** Over the POST binding, "The service provider MUST ensure that bearer assertions are not replayed" (§4.1.4.5): the app keeps the IDs of assertions it has used for as long as they would still be valid.

A valid signature says who issued the assertion. The app still has to check it was meant for this app, is still in its time window, answers a request the app made, and hasn't been used before. These are post 4's checks on an ID token, in XML instead of JSON.

### Signature Wrapping, as an Idea

An XML signature covers one part of a document. If the code that checks the signature and the code that reads the user's name look at different elements, the application can trust a part that was never signed: **XML Signature Wrapping**. The [OWASP cheat sheet's "Validate Signatures" section](https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html#validate-signatures) lists the defenses:

- Validate the document against the schema before using it, and "Always use local, trusted copies of schemas for validation."
- Obtain the identity provider's signing key "directly from the identity provider" and store it locally, ignoring any key the message itself offers.
- "Never use getElementsByTagName to select security related elements in an XML document without prior validation."

In practice: a maintained SAML library, configured with the identity provider's key in advance, not hand-written XML handling.

## The Identity Provider's Signing Key

Every application trusts the identity provider's signature, which makes its signing key one of an organization's most valuable secrets. MITRE ATT&CK lists its misuse as [T1606.002, Forge Web Credentials: SAML Tokens](https://attack.mitre.org/techniques/T1606/002/): "An adversary may forge SAML tokens with any permissions claims and lifetimes if they possess a valid SAML token-signing certificate." The same page notes that an adversary with enough permissions to set up a new federation trust can use a signing certificate of their own instead.

Because the application sees only the assertion, never the sign-in, a forged assertion can also get around multi-factor authentication: MITRE's page says forging may "bypass multi-factor and other authentication protection mechanisms." The defenses:

- **Protect the key.** The OWASP cheat sheet's [signing key section](https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html#signing-key-protection) calls signing keys "a top security asset and target of attackers" and suggests a hardware security module, which lets an application use a key without it being exported or copied. SP 800-63C-4 ([Cryptographic Key Storage](https://pages.nist.gov/800-63-4/sp800-63c.html#key-storage)) requires keys to be stored "in a secure fashion."
- **Guard the identity provider like the most privileged system.** MITRE's mitigations include restricting administrative access to it, auditing it, and reducing the number of highly privileged accounts.
- **Watch the trust configuration.** A new federation trust or a changed signing certificate should be rare and planned; one nobody planned is worth investigating.
- **Be ready to replace the key.** SP 800-63C-4 expects key updates to follow a process "defined by the trust agreement". Replacing it means updating the trust at every connected application, so know the steps before they are needed.

OpenID Connect has the same weak point: the provider's signing keys, published at the `jwks_uri` from post 4, are just as valuable.

## Sessions and Offboarding Across Many Apps

Signing in creates two sessions, and SP 800-63C-4 ([Reauthentication and Session Requirements in Federated Environments](https://pages.nist.gov/800-63-4/sp800-63c.html#federation-session)) says "In a federated environment, the RP manages its sessions separately from any sessions at the IdP." The same section adds: "The IdP terminating the subscriber's session at the IdP will not necessarily terminate any sessions that subscriber might have at downstream RPs."

Disabling the account at the identity provider stops new sign-ins. Sessions already open at each app last until that app ends them or is told to. What tells the application is **provisioning**: when a provisioning API is in use ([SP 800-63C-4, Provisioning APIs](https://pages.nist.gov/800-63-4/sp800-63c.html#provisioning-api)), "the IdP SHALL signal to the RP when the state of a subscriber account has been changed, such as when the account has been terminated or disabled." The same section gives **SCIM**, the System for Cross-domain Identity Management ([RFC 7644](https://www.rfc-editor.org/rfc/rfc7644.html)), as an example of such an API, and its [enterprise single sign-on example](https://pages.nist.gov/800-63-4/sp800-63c.html#enterprise-sso) (§9.5) uses a SCIM-based one: "when the subscriber account is terminated at the IdP, the provisioning API signals to the RP that the corresponding RP subscriber account is to be terminated immediately."

An application outside single sign-on, with its own passwords, isn't reached by any of this: offboarding has to find it separately.

## SAML or OpenID Connect?

Both are federation protocols in SP 800-63C-4's sense. Its [section on federation assurance levels](https://pages.nist.gov/800-63-4/sp800-63c.html#fal) names both: "Examples of assertions used in federation protocols include the ID Token in OpenID Connect [OIDC] and the Security Assertion Markup Language [SAML] Assertion format."

A **SAML assertion** is an XML document, in the flow above carried in a form post; the Technical Overview (§3.2) calls multi-domain web single sign-on "arguably the most important use case for which SAML is applied." An **OpenID Connect ID token** is a JWT issued on top of OAuth 2.0, as post 4 showed. Which one a team uses is mostly set by what the application and the identity provider support. The checks are the same either way.

## Try It: Reading an Assertion's Fields

The file below is an illustrative assertion written for this post, with placeholder `example.com` names. It is unsigned and trimmed to the fields the checks use; a real one also carries a signature and an authentication statement.

```text
<!-- Illustrative only: unsigned, placeholder values -->
<saml:Assertion
    xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"
    ID="_example-assertion-1" Version="2.0"
    IssueInstant="2000-01-01T00:00:00Z">
  <saml:Issuer>https://idp.example.com</saml:Issuer>
  <saml:Subject>
    <saml:NameID>user-1234</saml:NameID>
    <saml:SubjectConfirmation
        Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">
      <saml:SubjectConfirmationData
          InResponseTo="_example-request-1"
          Recipient="https://app.example.com/saml/acs"
          NotOnOrAfter="2000-01-01T00:05:00Z"/>
    </saml:SubjectConfirmation>
  </saml:Subject>
  <saml:Conditions>
    <saml:AudienceRestriction>
      <saml:Audience>https://app.example.com</saml:Audience>
    </saml:AudienceRestriction>
  </saml:Conditions>
</saml:Assertion>
```

Saved as `demo-assertion.xml`, it can be read with `xmllint`, which ships with macOS (output from a macOS run):

```text
$ xmllint --noout demo-assertion.xml && echo well-formed
well-formed
$ xmllint --xpath \
    "string(//*[local-name()='Issuer'])" \
    demo-assertion.xml
https://idp.example.com
$ xmllint --xpath \
    "string(//*[local-name()='Audience'])" \
    demo-assertion.xml
https://app.example.com
$ for a in Recipient NotOnOrAfter InResponseTo; do
>   xmllint --xpath "string(//@$a)" demo-assertion.xml
> done
https://app.example.com/saml/acs
2000-01-01T00:05:00Z
_example-request-1
$ xmllint --xpath \
    "count(//*[local-name()='Signature'])" \
    demo-assertion.xml
0
```

Each value maps to a check above. **Issuer** names whose key should have signed it; **Audience** must be the application's own identifier; **Recipient** the address the response arrived at; **InResponseTo** the ID of a request the application sent; and **NotOnOrAfter** must not have passed (this placeholder time has). The signature count is `0`: over the POST binding the assertion must be signed, so an application would reject this file outright.

> [!WARNING]
> Reading fields is not validating. The commands above pick elements out by name, exactly what the OWASP cheat sheet warns against doing "without prior validation". Applications use a maintained SAML library that checks the signature against the identity provider's key and validates the schema first. Never paste a real `SAMLResponse` into a terminal or a website: it is a bearer credential until it expires.

## What to Take Away

- Federation lets an application trust an identity provider's assertion instead of checking the user's authenticators itself.
- In SAML's browser flow the assertion travels through the browser, so it is signed and the application checks it.
- A valid signature is only the first check: recipient, audience, time window, request match and replay come next.
- IdP-initiated sign-in has no request to match, so it lacks login CSRF protection.
- Whoever holds the identity provider's signing key can sign in as anyone, MFA or not: protect it, watch trust changes, and be ready to replace it.
- Disabling an account stops new sign-ins; provisioning signals and each application's own session limits end the old ones.

For federation in one cloud system, see [AWS IAM 101: Users, Groups, Roles and the Root User](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/). For spotting a stolen session after sign-in, see [Identity-First Cloud Detection and Response: Stopping Token Replay and Lateral Movement](/blog/2026/12/06/identity-first-cloud-detection-and-response/). The free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic asks about single sign-on. **Go deeper** (part of a paid plan): the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic covers SAML, federation and provisioning, and the [Identity-first cloud detection and response](https://quiz.cswithvarun.com/#/blog/identity-first-cdr) blog quiz covers sessions hijacked after sign-in.

**Next:** this is the last post in Identity 101. The series box above lists all five posts, to go back over any of them.
