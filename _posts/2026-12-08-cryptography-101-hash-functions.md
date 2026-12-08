---
layout: post
title: "Cryptography 101: Hash Functions, What They Guarantee and What They Don't"
date: 2026-12-08 22:06:00 +0530
tags: [Cryptography, Cryptography 101, Hash Functions, HMAC, Password Storage]
description: "What a cryptographic hash function is, the three resistance properties and what each one protects, why a bare hash doesn't prove who sent a file, how HMAC adds a key, and why passwords need a slow, salted hashing scheme instead of a plain hash."
excerpt: "What a cryptographic hash function is, the three resistance properties and what each one protects, why a bare hash doesn't prove who sent a file, how HMAC adds a key, and why passwords need a slow, salted hashing scheme instead of a plain hash."
series: cryptography-101
---

*Previously in this series: [Cryptography 101: What Cryptography Protects, and the Attacker It Assumes](/blog/2026/12/08/cryptography-101-what-cryptography-protects/), which named the jobs cryptography does and the attacker that Internet protocols are designed against.*

Data integrity was one of those jobs: noticing when data has been changed. The simplest tool for it is the hash function, found next to downloads, inside digital signatures and in password databases.

This post covers what a hash guarantees, what it can't show, how HMAC adds a key, and why passwords need a different kind of hash.

## A Fixed-Size Fingerprint

NIST's guide to its cryptographic standards, [SP 800-175B Rev. 1 §3.1](https://doi.org/10.6028/NIST.SP.800-175Br1): "A hash function takes an input of arbitrary length and outputs a value with a predetermined length. Common names for the output of a hash function include hash value and message digest."

SHA-256, for example, always produces 256 bits, written as 64 hexadecimal digits. The Secure Hash Standard, [FIPS 180-4](https://doi.org/10.6028/NIST.FIPS.180-4), says in its Explanation: "Any change to a message will, with a very high probability, result in a different message digest."

NIST's hash standards define two families: **SHA-2** (SHA-256 and its relatives) in FIPS 180-4, and **SHA-3** in [FIPS 202](https://doi.org/10.6028/NIST.FIPS.202), built on a different design that its §1 calls "the sponge construction". FIPS 180-4 also still contains the older SHA-1, covered below.

Infinitely many inputs share each digest, because the output has a fixed size. A good hash makes finding any two of them infeasible.

> [!NOTE]
> A hash is not encryption, and a digest can't be "decrypted". Encryption is designed to be reversed by whoever holds the key; a hash has no key and is designed so that nobody can reverse it. SP 800-175B §3.1: "it is not practical to reverse the process from the hash value back to the input."

## Three Properties, Three Different Attacks

"Secure" here means three separate properties, defined in [NIST SP 800-107 Rev. 1 §4.1](https://doi.org/10.6028/NIST.SP.800-107r1):

| Property | What is infeasible (SP 800-107 Rev. 1 §4.1) |
| --- | --- |
| Collision resistance | "to find two different inputs to the hash function that have the same hash value" |
| Preimage resistance | "Given a randomly chosen hash value, hash_value, ... to find an x so that hash(x) = hash_value" |
| Second preimage resistance | "to find a second input that has the same hash value as any other specified input" |

Preimage resistance "is also called the one-way property" (same section). The other two differ in a way that matters for signatures, which sign a digest rather than the whole document (post 4). Take a contract:

- **Second preimage.** A contract is already signed. To reuse the signature, an attacker needs a different document with the same digest as that existing one. The target is fixed.
- **Collision.** The attacker prepares both versions before anything is signed and may vary both. If their digests match, a signature on the harmless one also fits the other.

Signatures depend on resisting the collision case. [FIPS 202](https://doi.org/10.6028/NIST.FIPS.202)'s Explanation states the link: "the collision resistance of the hash function provides assurance that the original message could not have been altered to a different message with the same hash value, and hence, the same signature."

The collision attacker's extra freedom shows in the numbers. SP 800-107 Rev. 1 §4.1: "for an L-bit hash function, the expected security strength for collision resistance is L/2 bits", while preimage resistance is the full L bits. This is a property of how hashes work, not a recommendation.

Two older hash functions are no longer trusted for exactly this property:

- **MD5**: "MD5 is no longer acceptable where collision resistance is required such as digital signatures" ([RFC 6151 §2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2)).
- **SHA-1**: "attacks on SHA-1 have indicated that SHA-1 provides less security than originally thought when generating digital signatures" (SP 800-175B Rev. 1 §3.1). [SP 800-131A Rev. 2 §9](https://doi.org/10.6028/NIST.SP.800-131Ar2) treats SHA-1 as "acceptable for applications that do not require collision resistance".

## A Hash Alone Doesn't Prove Who Sent It

Download pages often list a digest next to the file. What a match proves depends on where that digest came from. [SP 800-175B Rev. 1 §4.2.1](https://doi.org/10.6028/NIST.SP.800-175Br1): "if a hash function is used alone (e.g., without the use of a secret key, as is required for HMAC, or in conjunction with the generation of digital signatures), there is no assurance that the data has not been altered by an adversary and a new hash value computed."

Anyone can compute a hash, so an attacker who can replace the file can often replace the digest beside it too. A published hash catches corruption. It catches tampering only if the attacker couldn't also change the published hash, for example because it reached you by a separate path. To prove where data came from, the check needs something the attacker doesn't have: a key.

## Adding a Key: HMAC

[FIPS 198-1](https://doi.org/10.6028/NIST.FIPS.198-1) (Abstract) describes **HMAC** as "a mechanism for message authentication using cryptographic hash functions", used "in combination with a shared secret key". The IETF publishes it as [RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html).

The sender computes a **message authentication code (MAC)**, or tag, from the message and the key. The receiver recomputes it with the same key and compares. Without the key, an attacker can't make a matching tag for a changed message. [SP 800-175B Rev. 1 §4.2.2](https://doi.org/10.6028/NIST.SP.800-175Br1) says "the integrity of the data can be verified by any entity that knows the key used to generate the MAC." That decides who learns what:

- If only the sender and one receiver hold the key, the receiver also knows who sent it: nobody else could have made the tag.
- If several receivers share the key, each can check the data wasn't changed, but then "assurance of the source cannot be obtained" (same section): any key holder could have made the tag.
- Anyone without the key can't check the tag at all.

HMAC is the standard keyed construction; home-made ways of mixing a key into a hash are no substitute. Post 4 gives the same kind of check to anyone, with a public key.

## Passwords Need a Different Kind of Hash

NIST's authentication guidelines, [SP 800-63B-4 §3.1.1.2](https://doi.org/10.6028/NIST.SP.800-63B-4), set the requirement: "Verifiers SHALL store passwords in a form that is resistant to offline attacks. Passwords SHALL be salted and hashed using a suitable password hashing scheme."

A general-purpose hash is built to be fast, which helps an attacker test guesses. A password hashing scheme is built to be slow on purpose, and its cost can be raised. The same section: "Password hashing schemes take a password, a salt, and a cost factor as inputs ... Their purpose is to make each password guess more expensive for an attacker who has obtained a hashed password file". The cost should be "as high as practical", and "It SHOULD be increased over time to account for increases in computing performance."

Alongside the hash itself:

| Stored with each password | Why (SP 800-63B-4 §3.1.1.2) |
| --- | --- |
| A salt | "to prevent multiple subscriber accounts from having the same hashed password" |
| The scheme and its cost factor | "to allow migration to new algorithms and work factors" |

The **salt** is chosen per password and is not a secret: "Both the salt value and the resulting hash SHALL be stored". [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html)'s glossary describes a salt as used "so that an exposed computational result from one instance of applying the mechanism cannot be reused by an attacker in another instance."

Storing the scheme and cost with each hash lets a site raise the cost later, for example by rehashing each password with the new settings at its owner's next login.

SP 800-63B-4 also recommends a keyed step with "a secret key known only to the verifier", where "The secret key value SHALL be stored separately from the hashed passwords." If the database leaks but the key doesn't, "brute-force attacks on the hashed passwords are impractical as long as the secret key value remains secret."

Two examples of password hashing schemes:

- **PBKDF2**, specified in [RFC 8018 §5.2](https://www.rfc-editor.org/rfc/rfc8018.html#section-5.2) and in NIST [SP 800-132](https://doi.org/10.6028/NIST.SP.800-132). It applies a pseudorandom function such as HMAC over many iterations; RFC 8018 §4.2 says the iteration count "has traditionally served the purpose of increasing the cost of producing keys from a password".
- **Argon2**, described in [RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html) as "the Argon2 memory-hard function for password hashing". Each guess is designed to need memory, not only computing time.

Good settings change as hardware gets faster, so this post gives none.

## Try It: Digests and HMAC on the Command Line

macOS includes `shasum`, and `openssl` for HMAC. Two inputs that differ by one character:

```text
$ printf 'hello world' | shasum -a 256
b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9  -
$ printf 'hello world!' | shasum -a 256
7509e5bda0c762d2bac7f90d758b5b2263fa01ccbc542ab5e3df163be08e6ca9  -
```

Both are 64 hexadecimal digits, and nothing in the second hints that only one character changed. The `-` means the input came from the pipe.

A hash has no key and no randomness, so the same input gives the same digest on every machine:

```text
$ printf abc | shasum -a 256
ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  -
```

Now the same input with HMAC-SHA256 and a demo key:

```bash
printf abc | openssl dgst -sha256 -hmac demo-key
printf abc | openssl dgst -sha256 -hmac other-demo-key
```

The tags are, in order:

```text
02b459e07f26d9590aaa7b25c23a9d74b052d2833c39bf137c08efbd5e91f537
ca611f44c477d14071fcdd2b75172f03f3ee133e631cd14e01956c52bfb45ce0
```

Each key gives a different tag, and neither matches the plain digest. The built-in `openssl` on macOS (LibreSSL) prints the tag on its own; OpenSSL puts a label such as `SHA2-256(stdin)=` in front of it. The layout differs between the two, but the tag is the same.

> [!WARNING]
> `demo-key` is a made-up key for this demonstration only. Real keys never go on a command line, where they end up in the shell history.

## What to Take Away

- A hash maps any input to a fixed-size digest. It has no key and can't be reversed.
- Signatures need collision resistance, the weakest of the three properties (L/2 bits for an L-bit hash).
- A bare hash catches corruption, not tampering, unless the digest comes by a path the attacker can't change.
- HMAC adds a shared key: only key holders can make or check a tag.
- Passwords need a slow, salted password hashing scheme with a cost that can be raised, never a plain hash.

The free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic covers password storage and the rest of password policy. **Go deeper** (part of a paid plan): the [Cryptography](https://quiz.cswithvarun.com/#/cyber-security/cryptography) topic has practice questions on hash properties, HMAC and password hashing.

**Next in this series:** [*Cryptography 101: Symmetric Encryption, From Block Ciphers to Authenticated Encryption*](/blog/2026/12/08/cryptography-101-symmetric-encryption/), on how one shared key keeps data secret, and why encryption also needs a keyed check like the one HMAC gives.
