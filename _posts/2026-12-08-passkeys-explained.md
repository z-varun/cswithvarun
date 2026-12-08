---
layout: post
title: "Passkeys Explained: How They Work and Why They Resist Phishing"
date: 2026-12-08 20:41:00 +0530
tags: [Cybersecurity, Passkeys, Authentication, WebAuthn, FIDO2]
description: "What a passkey is, how it signs a person in with a key pair instead of a password, how FIDO2 and WebAuthn fit together, why a passkey can't be used on a lookalike site, the difference between synced and device-bound passkeys, and the account risks that remain."
excerpt: "What a passkey is, how it signs a person in with a key pair instead of a password, how FIDO2 and WebAuthn fit together, why a passkey can't be used on a lookalike site, the difference between synced and device-bound passkeys, and the account risks that remain."
quiz_url: "https://quiz.cswithvarun.com/#/blog/passkeys-explained"
quiz_title: "Passkeys explained"
---

A password is a shared secret. The person knows it, the website checks it, and anyone else who learns it can use it. That is what makes phishing work: a convincing copy of a sign-in page asks for the secret, and the person types it in.

A passkey removes the shared secret. This post covers how sign-in with one works, the standards behind it, why it resists phishing, synced and device-bound passkeys, and what can still go wrong with an account that uses one.

## What a Passkey Is

The FIDO Alliance, the industry group behind the standards, describes passkeys as [a replacement for passwords](https://fidoalliance.org/passkeys/): a sign-in credential based on FIDO standards that the person approves with the same fingerprint, face or PIN they use to unlock their device.

The W3C's [Web Authentication specification](https://www.w3.org/TR/webauthn-3/#sctn-terminology) (WebAuthn) gives the technical meaning. "Passkey" is one of the names it lists for a *discoverable credential*: "a public key credential source that is discoverable and usable in authentication ceremonies where the Relying Party does not provide any credential IDs". In plain terms, the device can find the credential for that site without being told which one to use. A *Relying Party* is the website or app that the person signs in to.

## How It Works: Two Keys and a Challenge

A passkey is a key pair. Apple's [page on passkey security](https://support.apple.com/en-us/102195) puts it simply: "One of these keys is public, and is stored on the server. This public key is not a secret. The other key is private, and is what is needed to actually sign in. The server never learns what the private key is."

The WebAuthn specification calls the two steps of using one *ceremonies* ([§1](https://www.w3.org/TR/webauthn-3/#sctn-intro)):

- **Registration.** The person's authenticator (a phone, a computer, or a security key) creates a new key pair for that one account on that one site. The public key goes to the site, which stores it with the account.
- **Authentication.** The site sends a random *challenge*. The authenticator asks the person to unlock it, signs the challenge with the private key, and sends the signature back. The site checks the signature with the public key it stored.

```text
Registration
  device: make a key pair for this site
  device -> site: public key
Sign-in
  site -> device: random challenge
  person: unlock device (face, fingerprint, PIN)
  device -> site: challenge signed with private key
  site: check signature with stored public key
```

The challenge is new each time. Web Authentication "is dependent upon randomized challenges to avoid replay attacks" ([§13.4.3](https://www.w3.org/TR/webauthn-3/#sctn-cryptographic-challenges)), so a signature captured from one sign-in doesn't work for the next.

The private key is meant to stay with the authenticator. The specification says a credential private key "is expected to never be exposed to any other party, not even to the owner of the authenticator" ([§4](https://www.w3.org/TR/webauthn-3/#sctn-terminology)).

The fingerprint or face check happens locally too. Google's [passkey help page](https://support.google.com/accounts/answer/13548313?hl=en) says: "Your biometric data, used for fingerprint or face unlock, stays on your device and is never shared with Google."

## FIDO2 and WebAuthn: Who Does What

- **WebAuthn** is the W3C standard for the browser side: the API a website calls to create and use these credentials.
- **CTAP**, the FIDO Alliance's Client to Authenticator Protocol, is how a browser or operating system talks to an authenticator.
- **FIDO2** is the two together, as the FIDO Alliance's [specifications page](https://fidoalliance.org/specifications/) describes them.

An authenticator built into the device is a *platform authenticator*; one reached "over a transport such as Universal Serial Bus (USB), Bluetooth Low Energy (BLE), or Near Field Communications (NFC)" is a *roaming authenticator* ([§1](https://www.w3.org/TR/webauthn-3/#sctn-intro)). The specification's *hybrid* transport "supports, for example, authentication on a desktop computer using a smartphone", which is how a person can sign in on a computer with the passkey on their phone.

## Why It Resists Phishing

A phishing page looks like the real site but lives at another address. A passkey is tied to the address where it was created.

Each credential is scoped to the site that registered it. The specification's introduction says: "the public key credential can only be accessed by origins belonging to that Relying Party. This scoping is enforced jointly by conforming User Agents and authenticators." The browser tells the authenticator which site is asking, so a lookalike domain asks for a credential that doesn't exist there. Microsoft's help page gives the consequence for a person: "While you may be tricked into landing on a similar looking website, your device won't present your passkey to the malicious website."

The site's address is also part of what gets signed. The authenticator "ensures that all operations are scoped to a particular origin, and cannot be replayed against a different origin, by incorporating the origin in its responses" ([§5](https://www.w3.org/TR/webauthn-3/#sctn-api)). The specification then requires the site to check it: "the Relying Party MUST validate the origin member of the client data" ([§13.4.9](https://www.w3.org/TR/webauthn-3/#sctn-validating-origin)).

And there is nothing to hand over. Google's page puts it from the person's side: "Unlike passwords, passkeys can’t be shared, copied, written down, or accidentally given to someone else. This makes them more secure against phishing."

## Synced and Device-Bound Passkeys

Passkeys come in two kinds, and the difference matters most when a device is lost. The FIDO Alliance [says](https://fidoalliance.org/passkeys/) passkeys can be synced across a person's devices or bound to one device.

The specification draws the line with a flag set when the credential is created ([§4](https://www.w3.org/TR/webauthn-3/#sctn-terminology)): "A backup eligible public key credential source is referred to as a multi-device credential whereas one that is not backup eligible is referred to as a single-device credential." Its use cases add the everyday names: multi-device credentials are "commonly referred to as synced passkeys", and the others "commonly referred to as device-bound passkeys" ([§1.2](https://www.w3.org/TR/webauthn-3/#sctn-use-cases)).

| | Synced passkey | Device-bound passkey |
|---|---|---|
| Where the private key lives | Copied to the person's devices through a credential manager | One authenticator only, such as a security key |
| After losing one device | Still on the other devices | Gone with that device |
| What protects it | The device unlock and the credential manager's account | The device unlock and physical possession |

Each platform vendor runs a credential manager that syncs passkeys: iCloud Keychain at [Apple](https://support.apple.com/en-us/102195), Google Password Manager at [Google](https://support.google.com/chrome/answer/13168025?hl=en) ("Your passkeys are securely backed up and synced to your Google Account"), and Microsoft Password Manager or another synced credential manager at [Microsoft](https://support.microsoft.com/en-us/accounts-billing/security/what-are-passkeys-why-they-matter). A hardware security key is the usual device-bound case, and all three document saving a passkey to one.

## Recovery, and the Risks That Remain

A passkey closes off phishing of the sign-in itself. It does not make the whole account safe, and several paths stay open.

**Losing the only copy.** The specification is direct: "A single-device credential is not resilient to single device loss. Relying Parties SHOULD ensure that each user account has additional authenticators registered and/or an account recovery process in place" ([§6.1.3](https://www.w3.org/TR/webauthn-3/#sctn-credential-backup)). Microsoft's advice for anyone keeping passkeys on a device is to "create passkeys on your other devices too (e.g., phone, tablet, laptop) to act as a digital spare key." 

**The other ways in.** Adding a passkey does not remove what was there before. Google's page says: "If you add a passkey to your Google Account, it doesn’t change or remove any authentication or recovery factors currently on your account." A password, recovery email or recovery phone number that still works is still a way in, and can still be phished or misused.

**The sync account.** A synced passkey is only as safe as the account that syncs it, which is why Apple requires two-factor authentication for any Apple Account that uses iCloud Keychain ([Apple](https://support.apple.com/en-us/102195)). That account's own recovery matters too.

**Whoever can unlock the device.** A passkey trusts the device's unlock. Google warns: "Only create passkeys on devices you personally own and use. Even if you sign out of your Google Account, once you create a passkey, anyone who can unlock your device can access your Google Account." It also advises against creating one on a shared device. And for a lost device: "If you lose a device with your passkey, or created a passkey on a shared device by mistake, remove the passkey on your Google Account."

## How to Start

A passkey is created for one account on one site, so the first step happens at a site that supports them. The steps differ by site, device and browser, but they usually take one of two forms:

- **From the account's security settings.** A service that supports passkeys typically offers to create one in its sign-in or security settings.
- **From a prompt at sign-in.** A site that supports passkeys may offer to create one after a normal sign-in.

Either way, the device may ask where to save the passkey (a credential manager or a security key), then asks the person to unlock it.

After the first one, a few habits follow from the sections above: add a second passkey on another device or a security key, review the sign-in and recovery methods still active on the account, and remove a passkey when its device is lost or given away.

The vendors' own help pages have the current steps:

- Apple: [Use passkeys to sign in to websites and apps on iPhone](https://support.apple.com/guide/iphone/use-passkeys-to-sign-in-to-websites-and-apps-iphf538ea8d0/ios) and [About the security of passkeys](https://support.apple.com/en-us/102195).
- Google: [Sign in with a passkey instead of a password](https://support.google.com/accounts/answer/13548313?hl=en) and [Manage passkeys in Chrome](https://support.google.com/chrome/answer/13168025?hl=en).
- Microsoft: [What are passkeys and why they matter](https://support.microsoft.com/en-us/accounts-billing/security/what-are-passkeys-why-they-matter) and [Create and save a passkey](https://support.microsoft.com/en-us/accounts-billing/security/create-save-passkey).

For cloud administrators, [AWS Cloud Security 101: Protecting the Account](/blog/2026/12/08/aws-security-101-protecting-the-account/) covers AWS's recommendation of phishing-resistant MFA, such as passkeys and security keys.

## What to Take Away

```text
- A passkey is a key pair. The site keeps the public
  key; the private key stays with the person.
- Sign-in signs a fresh challenge. No secret is sent,
  so there is nothing to type into a fake page.
- WebAuthn is the browser API, CTAP links the browser
  to the authenticator; together they are FIDO2.
- A passkey works only for the site that created it.
- Synced passkeys survive losing one device;
  device-bound ones need a spare or a recovery path.
- Old passwords and recovery methods still work, so
  they still need protecting.
```
