---
layout: post
title: "Cryptography 101: Symmetric Encryption, From Block Ciphers to Authenticated Encryption"
date: 2026-12-08 22:16:00 +0530
tags: [Cryptography, Cryptography 101, Encryption, AES, Cybersecurity]
description: "How one shared key encrypts and decrypts, what a block cipher such as AES does on its own, why modes of operation and IVs exist, why encryption without integrity can be changed undetected, and how authenticated encryption (AEAD) fixes that."
excerpt: "How one shared key encrypts and decrypts, what a block cipher such as AES does on its own, why modes of operation and IVs exist, why encryption without integrity can be changed undetected, and how authenticated encryption (AEAD) fixes that."
series: cryptography-101
---

*Previously in this series: [Cryptography 101: Hash Functions, What They Guarantee and What They Don't](/blog/2026/12/08/cryptography-101-hash-functions/), on what a hash proves, how HMAC adds a key, and why passwords need a slow, salted scheme.*

Hash functions and HMAC check that data hasn't changed. They don't hide it. Hiding it, **confidentiality**, is the job of encryption. For the data itself, that usually means a **symmetric** cipher: one shared key that both locks and unlocks. [NIST SP 800-175B Rev. 1 §4.5](https://doi.org/10.6028/NIST.SP.800-175Br1) notes that symmetric-key algorithms are used for encryption "especially those involving the protection of large amounts of data".

This post starts with that shared key and what it costs, looks at what a block cipher such as AES does on its own, explains why it needs a mode of operation and an IV, and then shows the gap every design has to close: encryption alone doesn't stop anyone from changing the data. Authenticated encryption closes that gap.

## One Key for Both Directions

[SP 800-175B §3.2](https://doi.org/10.6028/NIST.SP.800-175Br1) defines the family: "Symmetric-key algorithms (sometimes called secret-key algorithms) use a single key to both apply cryptographic protection and to remove or check the protection". Whoever can decrypt can also encrypt, so the key has to stay secret on both ends.

That brings a cost. The same document (§3.3) notes that "for symmetric-key algorithms, a unique key does need to be generated for each relationship". If every pair in a group must talk privately, n parties need n(n−1)/2 keys:

```text
parties   pairs, and so keys
   2              1
   4              6
  10             45
 100          4,950
```

Every one of those keys has to reach both of its holders without anyone else seeing it. Post 4 shows how public-key cryptography solves that.

A key must also be hard to guess. [RFC 5116 §2.1](https://www.rfc-editor.org/rfc/rfc5116.html#section-2.1) requires that "A secret key K ... MUST be generated in a way that is uniformly random or pseudorandom."

> [!NOTE]
> **A password is not a key.** [RFC 8018 §3](https://www.rfc-editor.org/rfc/rfc8018.html#section-3) puts it plainly: "a password is not directly applicable as a key", and "passwords are often chosen from a relatively small space". A key derived from a password has to go through a password-based key derivation function with a salt ([§4.1](https://www.rfc-editor.org/rfc/rfc8018.html#section-4.1), and post 2), because people choose guessable passwords.

## A Block Cipher Encrypts One Block

**AES** is the block cipher that NIST standardizes in [FIPS 197](https://doi.org/10.6028/NIST.FIPS.197-upd1), which describes it as "a symmetric block cipher that can encrypt (encipher) and decrypt (decipher) digital information. The AES algorithm is capable of using cryptographic keys of 128, 192, and 256 bits to encrypt and decrypt data in blocks of 128 bits."

A **block cipher** is a keyed function on fixed-size blocks: 16 bytes in, 16 bytes out, reversible only with the key. On its own it is deterministic. As [SP 800-175B §3.2.1.5](https://doi.org/10.6028/NIST.SP.800-175Br1) says, "the same input block will always produce the same output block when the same key is used", and so "certain kinds of data patterns in the plaintext, such as repeated blocks, would be apparent in the ciphertext."

Not every symmetric cipher works in blocks. A **stream cipher** such as ChaCha20 ([RFC 8439 §2.4](https://www.rfc-editor.org/rfc/rfc8439.html#section-2.4)) produces a **keystream** from the key and a nonce, and XORs it with the plaintext.

## Modes of Operation and the IV

Real messages are longer than one block, and must not show their patterns. **Modes of operation** handle both. SP 800-175B §3.2.1.5 says they "combine the cryptographic primitive algorithm with a symmetric key and variable starting values (commonly known as initialization vectors)". Three are worth knowing by name:

- **ECB** (Electronic Codebook) encrypts each block on its own. [NIST SP 800-38A §6.1](https://doi.org/10.6028/NIST.SP.800-38A) states the consequence: "In the ECB mode, under a given key, any given plaintext block always gets encrypted to the same ciphertext block. If this property is undesirable in a particular application, the ECB mode should not be used." Two database records with the same content, under the same key, would encrypt to the same bytes.
- **CBC** (Cipher Block Chaining) mixes each plaintext block with the previous ciphertext block, starting from an **initialization vector (IV)**. Its rule (§6.2): "The IV need not be secret, but it must be unpredictable".
- **CTR** (Counter) encrypts a series of counter blocks and XORs the result with the plaintext. Its rule (§6.5): "across all of the messages that are encrypted under the given key, all of the counters must be distinct."

The IV is not a second secret key. An IV or nonce is usually sent in the clear next to the ciphertext; RFC 5116 §2.1 says "The nonce MAY be stored or transported with the ciphertext". What matters is the rule for it: unpredictable for CBC, never repeated under one key for CTR and GCM.

## Encryption Isn't Integrity

SP 800-38A calls its five modes "confidentiality modes", and the name is exact: they hide data, and that is all. Its Appendix D notes that "for the OFB and CTR modes, the decryption of any ciphertext block is vulnerable to the introduction of specific bit errors into that ciphertext block if its integrity is not protected."

Stated as a property: with CTR, a changed ciphertext bit becomes the same changed plaintext bit, in the same position, and decryption reports no error. In ECB and CBC a change garbles the block instead (Appendix D), but these modes don't report that either: the receiver gets wrong plaintext and has no built-in way to tell.

The same holds for disk encryption. SP 800-175B's references describe the XTS mode for storage devices: "The mode does not provide authentication of the data or its source."

Plain encryption decrypts tampered data without complaint. Only an integrity check can reject it.

## Authenticated Encryption (AEAD)

The fix is to build a keyed integrity check, the same idea as post 2's HMAC, into the encryption itself. [RFC 5116 §1](https://www.rfc-editor.org/rfc/rfc5116.html#section-1) defines it: "Authenticated encryption ... is a form of encryption that, in addition to providing confidentiality for the plaintext that is encrypted, provides a way to check its integrity and authenticity."

**AEAD** (Authenticated Encryption with Associated Data) takes four inputs (§2.1): the key, a nonce, the plaintext, and **associated data**. The associated data is "information that needs to be authenticated, but does not need to be kept confidential", and for a network protocol "could include addresses, ports, sequence numbers, protocol version numbers". It stays readable, and any change to it is caught.

```text
            key, nonce
                |
plaintext ---> AEAD encrypt ---> ciphertext + tag
assoc. data -->     |             (assoc. data sent as is)
                    v
            AEAD decrypt ---> plaintext, or FAIL
```

Decryption fails closed. It has "only a single output, either a plaintext value P or a special symbol FAIL that indicates that the inputs are not authentic" ([§2.2](https://www.rfc-editor.org/rfc/rfc5116.html#section-2.2)). An application that gets FAIL gets no plaintext at all, so it has nothing altered to act on.

The nonce rule is strict: "Each nonce provided to distinct invocations of the Authenticated Encryption operation MUST be distinct, for any particular value of the key" (§2.1, which also allows a scheme where every nonce is empty).

**GCM** (Galois/Counter Mode) is an AEAD mode for AES. [NIST SP 800-38D §3](https://doi.org/10.6028/NIST.SP.800-38D) explains that it provides confidentiality "using a variation of the Counter mode of operation" and authenticity "using a universal hash function". Its nonce, which it calls an IV, carries the warning (§8): "if even one IV is ever repeated, then the implementation may be vulnerable to the forgery attacks ... In practice, this requirement is almost as important as the secrecy of the key."

So GCM is safe only while every nonce under a key is new; protocols such as TLS build nonces from counters so they never repeat. In TLS 1.3, each record's nonce comes from a 64-bit record sequence number, combined with a fixed IV for that direction of the connection ([RFC 9846 §5.3](https://www.rfc-editor.org/rfc/rfc9846.html#section-5.3)).

The other common AEAD is **ChaCha20-Poly1305**, which [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439.html) defines as "a 'combined mode', or Authenticated Encryption with Associated Data (AEAD) algorithm".

## Try It: Two Equal Blocks in ECB and CBC

The `openssl enc` command can show ECB's property directly. The input is 32 bytes of `A`, two identical 16-byte blocks, and `-nopad` stops OpenSSL from adding a padding block. `xxd` prints the result 16 bytes to a line, one block a line:

```bash
printf 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' \
  | openssl enc -aes-128-ecb \
      -K 000102030405060708090a0b0c0d0e0f \
      -nopad \
  | xxd
```

The two output lines are identical: line 1 equals line 2, because the same block under the same key gives the same ciphertext. Running it again gives the same two lines.

Now the same input in CBC, with a fresh random IV from `openssl rand`:

```bash
printf 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' \
  | openssl enc -aes-128-cbc \
      -K 000102030405060708090a0b0c0d0e0f \
      -iv "$(openssl rand -hex 16)" \
      -nopad \
  | xxd
```

Here the two lines differ, and both change on every run, because each run starts from a new IV. Both commands behave the same with macOS's built-in `/usr/bin/openssl` (LibreSSL) and with OpenSSL.

> [!WARNING]
> This is a demonstration only. The key `000102…0f` is a well-known test pattern, not a secret: never use it, or ECB, for real data. And real keys never go on a command line, where they can end up in shell history and may be visible to other programs on the machine.

`openssl enc` doesn't do GCM, so there is no command for AEAD here. Storing, rotating and protecting keys is a subject of its own: [AWS Cloud Security 101: Protecting Data at Rest and in Transit](/blog/2026/12/08/aws-security-101-protecting-data/) shows it in practice, with AWS KMS.

## What to Take Away

- Symmetric: one shared key encrypts and decrypts.
- n parties talking pairwise need n(n-1)/2 keys.
- Keys come from a random generator; a password needs a salted key derivation function first.
- AES: 128-bit blocks; keys of 128, 192 or 256 bits.
- A block cipher alone, and ECB, show repeated blocks.
- IVs and nonces are public; their rules are not optional (unpredictable for CBC, unique for CTR/GCM).
- Encryption alone decrypts tampered data silently.
- AEAD (GCM, ChaCha20-Poly1305) returns plaintext or FAIL, and authenticates associated data too.
- GCM needs a new nonce for every message under a key.

**Go deeper** (part of a paid plan): the story [How HTTPS keeps you safe](https://quiz.cswithvarun.com/#/story/https-safety) includes a step on the symmetric encryption that protects each HTTPS record, and the [Cryptography](https://quiz.cswithvarun.com/#/cyber-security/cryptography) topic has practice questions on ciphers, modes and nonces.

**Next in this series:** [*Cryptography 101: Public-Key Cryptography, Key Pairs, Key Exchange and Signatures*](/blog/2026/12/08/cryptography-101-public-key-cryptography/), on how two parties agree on a key in public, and what a digital signature proves.
