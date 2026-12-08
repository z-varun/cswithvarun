---
layout: post
title: "Cryptography 101: What Cryptography Protects, and the Attacker It Assumes"
date: 2026-12-08 21:56:00 +0530
tags: [Cryptography, Cryptography 101, Security, Fundamentals]
description: "The jobs cryptography does (confidentiality, integrity, authentication and support for non-repudiation), what it can't do, the attacker every Internet protocol is designed against, and why security rests on the key, not on a secret algorithm."
excerpt: "The jobs cryptography does (confidentiality, integrity, authentication and support for non-repudiation), what it can't do, the attacker every Internet protocol is designed against, and why security rests on the key, not on a secret algorithm."
series: cryptography-101
---

*This is the first post in Cryptography 101, a five-part series for students and developers who are new to cryptography. It starts with what cryptography is for; later posts cover hash functions, symmetric encryption, public-key cryptography, and how certificates and TLS put them together.*

"Encrypted" is often used as if it meant "secure". It doesn't. Encryption does one job, and cryptography as a whole does a few more, each with its own tools and its own limits. Knowing which job a tool does, and which it leaves undone, is most of what it takes to read a security design.

This post names those jobs as the standards define them, lists what cryptography can't do, describes the attacker Internet protocols are designed against, and explains why everything rests on a secret key rather than a secret algorithm.

## Four Jobs, Named Precisely

NIST's guide to using cryptographic standards, [SP 800-175B Rev. 1 §1](https://doi.org/10.6028/NIST.SP.800-175Br1), lists what cryptography can offer. It "can be used to provide several security services: confidentiality, identity authentication, data integrity authentication, source authentication, and support for non-repudiation."

**Confidentiality** is "the property whereby sensitive information is not disclosed to unauthorized entities. A confidentiality service can be provided by a cryptographic process called encryption." Only someone with the right key can read the data.

**Data integrity authentication** (also called integrity verification) is "a service that is used to determine that data has not been altered in an unauthorized manner since it was created, transmitted, or stored." The Internet Security Glossary, [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html), defines data integrity more broadly, to cover accidents too: "The property that data has not been changed, destroyed, or lost in an unauthorized or accidental manner."

The word that matters in the NIST definition is *determine*. An integrity check can't stop an attacker from changing the bytes; it makes sure the receiver notices and rejects them.

## Authentication Means Two Different Things

SP 800-175B separates two kinds of authentication:

- **Identity authentication** provides "assurance of the identity of an entity interacting with a system".
- **Source authentication** provides "assurance of the source of information to a receiving entity".

Logging in is identity authentication. Cryptography is just as often used for source authentication: proving where a message came from. RFC 4949's entry for "data origin authentication service" notes that this service is "independent of any association between the originator and the recipient, and the data in question may have originated at any time in the past." A signed file found on a disk years later can still be checked for where it came from.

**Non-repudiation** builds on source authentication. SP 800-175B calls it "A special case of source authentication … whereby support for assurance of the source of the information is provided to a third party." The receiver can show someone else, such as an auditor, where the data came from.

> [!NOTE]
> Cryptography only *supports* non-repudiation. A footnote in SP 800-175B §4.2 is explicit: "A real determination of non-repudiation is a legal decision with many aspects to be considered." A digital signature is evidence a third party can check; whether it settles a dispute is a legal question.

## What Cryptography Doesn't Do

**Availability** is not on NIST's list. An attacker who can drop traffic can always stop a message from arriving, and no amount of encryption or signing forces it through. Cryptography makes tampering visible; it does not make delivery certain.

**Encryption alone gives confidentiality, not integrity.** NIST's specification of block cipher modes, [SP 800-38A](https://doi.org/10.6028/NIST.SP.800-38A), says in its Appendix D that for two common modes (OFB and CTR), "the decryption of any ciphertext block is vulnerable to the introduction of specific bit errors into that ciphertext block if its integrity is not protected." An attacker who can't read a message may still change what it decrypts to. Post 3 explains why, and how authenticated encryption closes that gap.

**Confidentiality doesn't hide everything.** The TLS 1.3 specification, [RFC 9846 §1](https://www.rfc-editor.org/rfc/rfc9846.html#section-1), states plainly that "TLS does not hide the length of the data it transmits". Sizes and timing of encrypted traffic remain visible to anyone watching the network.

Encryption keeps the content secret. Whether the content can be changed unnoticed, who sent it, and how much was sent are separate questions.

## The Attacker Internet Protocols Assume

Every security design is built against some idea of the attacker, called a **threat model**. For Internet protocols, the IETF's guidelines for writing security considerations, [RFC 3552 §3](https://www.rfc-editor.org/rfc/rfc3552.html#section-3) (Best Current Practice 72), set the standard one:

> "we assume that the attacker has nearly complete control of the communications channel over which the end-systems communicate. This means that the attacker can read any PDU (Protocol Data Unit) on the network and undetectably remove, change, or inject forged packets onto the wire."

That is a strong attacker: anything on the path is assumed able to read, drop, change and inject.

The same section also says what the model leaves out: "In general, we assume that the end-systems engaging in a protocol exchange have not themselves been compromised."

> [!WARNING]
> Cryptography protects data between two endpoints it trusts. Malware on one of those endpoints sees the data before encryption or after decryption.

TLS states its goals against exactly this attacker. RFC 9846 §1 lists authentication, confidentiality and integrity, then adds: "These properties should be true even in the face of an attacker who has complete control of the network, as described in [RFC3552]." Post 5 returns to that sentence.

## Security Rests on the Key

If the attacker controls the network, the defense has to rest on something the attacker doesn't have. SP 800-175B §1.4 says what: "The security of the cryptographic protection relies on the secrecy of the key. Security should not rely on the secrecy of the algorithm as the algorithm specification may be publicly available."

This idea is often called **Kerckhoffs's principle**. Its practical meaning: a well-designed system stays secure even when everyone knows how it works, as long as the key stays secret. If a vendor's algorithm is published, nothing should change. If a key leaks, everything it protected is exposed.

**Keys must be unpredictable.** [RFC 4086](https://www.rfc-editor.org/rfc/rfc4086.html) (Best Current Practice 106), on randomness for security, notes in its abstract that "the security of these systems is dependent on generating secret quantities for passwords, cryptographic keys, and similar quantities." A key an attacker can guess is no secret.

**Keys must be managed.** NIST's key management recommendation, [SP 800-57 Part 1 Rev. 5](https://doi.org/10.6028/NIST.SP.800-57pt1r5), puts it bluntly: "Poor key management may easily compromise strong algorithms." The [AWS Cloud Security 101 post on protecting data](/blog/2026/12/08/aws-security-101-protecting-data/) shows what that looks like with a managed key service.

## The Toolbox, and Where This Series Goes

SP 800-175B §4.2 sums up the main ones: "Hash functions … can be used to provide some assurance of data integrity. Message Authentication Code (MAC) algorithms … can provide both data integrity and source authentication services. Digital signature algorithms can be used to provide data integrity authentication, identity authentication, and source authentication services, as well as support for non-repudiation".

| Goal | Tool | Covered in |
| --- | --- | --- |
| Confidentiality | Encryption | Post 3 |
| Integrity | MACs and authenticated encryption; signatures | Posts 2, 3 and 4 |
| Source authentication | MACs (shared key); signatures (key pair) | Posts 2 and 4 |
| Support for non-repudiation | Signatures only | Post 4 |
| All of them on one connection | TLS | Post 5 |

Why "signatures only" for non-repudiation? With a MAC, both sides hold the same key, so either could have produced the check value. SP 800-175B notes that from the receiver's side, "either entity A or entity B could be the source, since both know the key." A third party can't tell them apart. A signature is made with a key only the signer holds.

## Try It: Follow One Message

Alice sends Bob a payment instruction across a network the RFC 3552 attacker controls:

```text
Alice ----------> [ attacker ] ----------> Bob
                   can read
                   can drop
                   can change
                   can inject
```

Walk through what the attacker tries, and which job stops it:

1. **Read the instruction.** Stopped by confidentiality: with encryption, the attacker sees ciphertext (and its length), not the content.
2. **Change the amount.** Not stopped, but detected by integrity: Bob's check fails, and he rejects the message.
3. **Send a new instruction that claims to be from Alice.** Detected by source authentication: the attacker doesn't hold the key Alice uses, so the forged message fails Bob's check.
4. **Drop the instruction.** Always possible. Bob may notice that nothing arrived, but no cryptographic tool can make the message get through.

## What to Take Away

- Cryptography gives confidentiality, integrity, identity and source authentication, and support for non-repudiation. Not availability.
- Integrity checks detect changes; they don't prevent them.
- Encryption alone doesn't give integrity, and doesn't hide sizes.
- The standard attacker reads, drops, changes and injects traffic, but the endpoints are trusted.
- Security rests on a secret, unpredictable, well-managed key, never on a secret algorithm.

For the security goals in a wider setting, try the free topic [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) on the quiz site. **Go deeper** (part of a paid plan): the story [How HTTPS keeps you safe](https://quiz.cswithvarun.com/#/story/https-safety), which starts with an attacker on the same café Wi-Fi.

**Next in this series:** [*Cryptography 101: Hash Functions, What They Guarantee and What They Don't*](/blog/2026/12/08/cryptography-101-hash-functions/), on fingerprints for data, keyed checks, and why stored passwords need a different kind of hash.
