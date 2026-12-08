---
layout: post
title: "Cryptography 101: Public-Key Cryptography, Key Pairs, Key Exchange and Signatures"
date: 2026-12-08 22:26:00 +0530
tags: [Cybersecurity, Cryptography, Cryptography 101, Public-Key Cryptography, Digital Signatures]
description: "How a key pair splits one secret into a private half and a public half, how two parties agree on a key in public with Diffie-Hellman, what a digital signature proves, why signing isn't 'encrypting with the private key', and why public keys still need protecting."
excerpt: "How a key pair splits one secret into a private half and a public half, how two parties agree on a key in public with Diffie-Hellman, what a digital signature proves, why signing isn't 'encrypting with the private key', and why public keys still need protecting."
series: cryptography-101
---

*Previously in this series: [Cryptography 101: Symmetric Encryption, From Block Ciphers to Authenticated Encryption](/blog/2026/12/08/cryptography-101-symmetric-encryption/), on keeping data secret and detecting changes with one shared key.*

Symmetric encryption leaves two problems open. Both sides must already hold the same secret key, so something has to deliver it without anyone else seeing it. And every pair of parties needs its own key, so the number of keys grows quickly.

**Public-key cryptography**, also called asymmetric cryptography, answers both: each party has two related keys instead of one shared secret. This post covers what the two keys are for, why they don't replace symmetric encryption, how two strangers agree on a key in public with Diffie-Hellman, and what a digital signature proves.

## A Key Pair: One Private, One Public

A **key pair** is a private key and a public key that belong together. [NIST SP 800-175B Rev. 1](https://doi.org/10.6028/NIST.SP.800-175Br1), §3.3, describes how each is treated: "The private key is retained and used by the entity who 'owns' the key pair; it must be kept secret and its integrity protected. The public key is usually distributed to other entities and requires integrity protection but not confidentiality protection".

Which key does what depends on the job: "a digital signature is computed using a private key, and the signature is verified using the public key". And "For those asymmetric algorithms also capable of encryption, the encryption is performed using the public key, and the decryption is performed using the private key". So anyone can encrypt to you or check your signature; only you can decrypt or sign.

This is what solves the key-count problem. With symmetric keys, every pair of parties needs its own key, so n parties need n(n-1)/2 keys. With key pairs, as SP 800-175B puts it, "A unique key pair does not need to be generated for each relationship": each party needs one key pair per purpose. The publication's own examples (§3.2 and §3.3): 1,000 entities need 499,500 pairwise symmetric keys, against 1,000 key pairs for each purpose.

Key pairs are also behind everyday sign-ins: [Passkeys Explained: How They Work and Why They Resist Phishing](/blog/2026/12/08/passkeys-explained/) shows a site storing only a public key and the device proving it holds the private one.

> [!WARNING]
> "A public key needs no protection" is wrong. A public key can be shown to anyone, but it must not be swapped. If an attacker can replace it with their own, they read what was meant for you, and their signatures pass as yours. Its integrity is what matters, and that is what certificates, the subject of the next post, provide.

## Why Not Use It for Everything

Why keep symmetric encryption at all? Speed. SP 800-175B §3.3 says these algorithms "tend to be much slower than symmetric-key algorithms so are not used to process large amounts of data."

The usual answer combines the two, which the same section says achieves "better efficiency than is possible when using only asymmetric algorithms, while reducing the number of keys required when using only symmetric algorithms." The public-key step sets up a symmetric key; the symmetric key protects the data.

Even RSA encryption is typically used this way. [RFC 8017 §7](https://www.rfc-editor.org/rfc/rfc8017.html#section-7), the RSA standard: "A typical application is a key establishment protocol, where the message contains key material to be delivered confidentially from one party to another."

## Agreeing on a Key in Public: Diffie-Hellman

There are two ways for two parties to end up with a shared secret key. [NIST SP 800-56A Rev. 3](https://doi.org/10.6028/NIST.SP.800-56Ar3), §3.1, defines both:

- **Key transport:** "one party (the sender) selects a value for the secret keying material and then securely distributes that value to another party". Sending a key encrypted with RSA is key transport.
- **Key agreement:** "the resultant secret keying material is a function of information contributed by both participants so that neither party can predetermine the value of the secret keying material independently from the contributions of the other party."

**Diffie-Hellman** is the classic key agreement method. [RFC 7748 §6.1](https://www.rfc-editor.org/rfc/rfc7748.html#section-6.1) describes it with the X25519 function. Simplified:

```text
Alice                          Bob
secret: 32 random bytes a      secret: 32 random bytes b
K_A from a  ----- K_A ----->
            <---- K_B ------   K_B from b
K from a and K_B               K from b and K_A

Both get the same K. K itself never crosses the network.
```

The RFC: "Both now share K … as a shared secret." They don't use K directly as an encryption key; they "use a key-derivation function that includes K, K_A, and K_B to derive a symmetric key."

Why can't an eavesdropper work out K? [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html), the Internet Security Glossary, under "Diffie-Hellman-Merkle": "Passive wiretapping cannot learn the shared k, because k is not transmitted, and neither are the private keys needed to compute k."

The same entry names the catch: "without additional mechanisms to authenticate each party to the other, a protocol based on the algorithm may be vulnerable to a man-in-the-middle attack." Diffie-Hellman on its own proves nothing about who is on the other end, so real protocols add authentication, typically a signature (below).

> [!NOTE]
> "Diffie-Hellman encrypts the message" is wrong. RFC 4949 is direct: "Diffie-Hellman-Merkle does key establishment, not encryption." The key it produces is then used by a symmetric cipher.

When both sides make fresh key pairs for each exchange and discard them afterwards, they also get **forward secrecy**: in SP 800-56A §7.6, assurance that the derived keying material "is secure against the future compromise of the static private key-agreement keys (if any) of the participants". Stealing a server's long-term key later doesn't unlock past sessions.

## Digital Signatures

A **digital signature** is the public-key counterpart of a handwritten signature. [FIPS 186-5](https://doi.org/10.6028/NIST.FIPS.186-5), the Digital Signature Standard, says in its abstract: "Digital signatures are used to detect unauthorized modifications to data and to authenticate the identity of the signatory." Its explanation adds: "Anyone can verify the signature by employing the signatory's public key. Only the user that possesses the private key can perform signature generation."

In practice the signature is often computed over a digest, not the whole message. FIPS 186-5 again: "A hash function is often used in the signature generation process to obtain a condensed version of the data to be signed". That is where the hash functions from post 2 come in.

A signature differs from a MAC (also from post 2) in who can check it:

| Question | MAC | Digital signature |
| --- | --- | --- |
| Key to create | Shared secret key | Signer's private key |
| Key to verify | The same shared secret key | Signer's public key |
| Who can verify | Only holders of the secret key | Anyone with the public key |
| Can a verifier also create one? | Yes | No |

That last row is why thousands of people can check a signed software release without being able to forge one.

The main signature families are RSA signatures ([RFC 8017](https://www.rfc-editor.org/rfc/rfc8017.html)), and ECDSA and EdDSA (FIPS 186-5; [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032.html) for EdDSA).

> [!IMPORTANT]
> Signing is often explained as "encrypting with the private key". Signing and encryption are separate operations. SP 800-175B notes that "Not all public-key algorithms are capable of multiple functions", and ECDSA and EdDSA are signature algorithms only: they can sign but can't encrypt at all.

The guidance is also to keep one key pair per purpose. SP 800-175B §3.3 says that using the same key pair for signatures and key establishment "is ill-advised", because it "may weaken the security provided by one or both of the processes". [RFC 8017 §6](https://www.rfc-editor.org/rfc/rfc8017.html#section-6) says the same for RSA: using one key pair in more than one scheme "is NOT RECOMMENDED for new applications."

## Where the Hard Problems Come From

Public-key algorithms rest on math problems believed to be hard. RFC 4949 says the difficulty of breaking RSA "is believed to be equivalent to the difficulty of factoring integers that are the product of two large prime numbers", and that of Diffie-Hellman "is considered to be equal to the difficulty of computing discrete logarithms modulo a large prime". Elliptic-curve methods such as X25519, ECDSA and EdDSA use a discrete logarithm problem too, in the group of points on an elliptic curve; SP 800-56A covers both kinds under the name "Discrete Logarithm Cryptography".

A large enough quantum computer would solve these problems. What is being done about that is covered in [Post-Quantum Cryptography Migration: Inventory, Hybrid TLS, and Crypto-Agility](/blog/2026/11/27/post-quantum-cryptography-migration-playbook/).

## Try It: Sign and Verify a File with ssh-keygen

The `ssh-keygen` that comes with OpenSSH, built into macOS, can sign files. In an empty folder, make a throwaway Ed25519 key pair named `demo`, with no passphrase (fine for a demo, nothing else):

```bash
ssh-keygen -t ed25519 -f demo -N '' -C demo
```

This writes `demo`, the private key, and `demo.pub`, the public key: one line starting `ssh-ed25519`.

Sign a small file. `-n file` is a namespace, which the `ssh-keygen` manual says is "used to prevent signature confusion across different domains of use":

```bash
echo 'Release notes, version A.' > note.txt
ssh-keygen -Y sign -f demo -n file note.txt
```

```text
Signing file note.txt
Write signature to note.txt.sig
```

`note.txt.sig` is a text block starting `-----BEGIN SSH SIGNATURE-----`. To verify, list the signer's name and public key in an "allowed signers" file, then check:

```bash
echo "demo $(cat demo.pub)" > allowed
ssh-keygen -Y verify -f allowed -I demo -n file \
  -s note.txt.sig < note.txt
```

```text
Good "file" signature for demo with ED25519 key SHA256:...
```

(The fingerprint after `SHA256:` differs for every key.) Verifying needed only the public key. Now change the file and verify again:

```bash
echo 'Release notes, version B.' > note.txt
ssh-keygen -Y verify -f allowed -I demo -n file \
  -s note.txt.sig < note.txt
```

```text
Signature verification failed: incorrect signature
Could not verify signature.
```

One changed character, and the signature fails. Delete the `demo` files afterwards.

## What to Take Away

- Private key: kept secret. Public key: shared.
- A public key needs integrity, not secrecy.
- One key pair per party and purpose.
- Public-key operations are slow: they set up symmetric keys.
- Key transport: one side picks the key. Key agreement: both sides contribute.
- Diffie-Hellman agrees on a key; it doesn't encrypt or authenticate.
- Fresh key pairs per exchange: forward secrecy.
- Anyone can verify a signature; only the private key can make one.
- Signing isn't "encrypting with the private key".

**Go deeper** (part of a paid plan): the story [How HTTPS keeps you safe](https://quiz.cswithvarun.com/#/story/https-safety) includes the key exchange as one of its steps, and the [Post-quantum cryptography](https://quiz.cswithvarun.com/#/cyber-security/post-quantum-cryptography) topic covers what comes after these algorithms.

**Next in this series:** [*Cryptography 101: Putting It Together, Certificates and How TLS Uses Them*](/blog/2026/12/08/cryptography-101-certificates-and-tls/), on how a certificate vouches for a public key and how one TLS connection uses everything in this series.
