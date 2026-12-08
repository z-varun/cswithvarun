---
layout: post
title: "Cryptography 101: Putting It Together, Certificates and How TLS Uses Them"
tags: [Cryptography, Cryptography 101, TLS, PKI, Certificates]
description: "How a certificate binds a name to a public key, how a client checks a chain of signatures back to a trust anchor, and how one TLS 1.3 connection uses every tool from this series: key exchange, signatures, hashing, key derivation and authenticated encryption."
excerpt: "How a certificate binds a name to a public key, how a client checks a chain of signatures back to a trust anchor, and how one TLS 1.3 connection uses every tool from this series: key exchange, signatures, hashing, key derivation and authenticated encryption."
series: cryptography-101
---

*Previously in this series: Cryptography 101: Public-Key Cryptography, Key Pairs, Key Exchange and Signatures, on key pairs, Diffie-Hellman and what a digital signature proves.*

The first four posts each added one kind of tool: hashes and MACs, symmetric and authenticated encryption, key pairs, key agreement and signatures. This last post shows them working together, in the place most people meet cryptography every day: a TLS connection.

It starts with the problem post 4 left open, how to know whose public key you are holding, and answers it with certificates. Then it takes one TLS 1.3 connection apart by job. The handshake message by message is a separate story (linked at the end), and what HTTPS hides and reveals is in [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/).

## The Problem Left Over from Post 4

A public key can be shown to anyone, but it must not be swapped. Diffie-Hellman on its own has the same gap: [RFC 4949](https://www.rfc-editor.org/rfc/rfc4949.html) notes that "without additional mechanisms to authenticate each party to the other, a protocol based on the algorithm may be vulnerable to a man-in-the-middle attack."

Something has to tie a key to a name. [RFC 5280 §3.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-3.1), the profile for certificates on the internet, states the need: "Users of a public key require confidence that the associated private key is owned by the correct remote subject". And the answer: "This confidence is obtained through the use of public key certificates, which are data structures that bind public key values to subjects. The binding is asserted by having a trusted CA digitally sign each certificate."

The signer is a **certificate authority (CA)**.

## A Certificate Is a Signed Statement

A certificate is a set of fields, the **tbsCertificate** ("to be signed"), followed by the CA's signature over them. The fields include the names of the subject and the issuer, the subject's public key and a validity period. [RFC 5280 §4.1.1.3](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1.1.3) says what the signature means: "By generating this signature, a CA certifies the validity of the information in the tbsCertificate field. In particular, the CA certifies the binding between the public key material and the subject of the certificate."

This is post 4's signature, applied to a statement about a key. It covers a digest of all the signed fields (post 2), so changing any of them, a name, a date or the key, makes it fail to verify. The lifetime is among them: "A certificate has a limited valid lifetime, which is indicated in its signed contents" ([§3.1](https://www.rfc-editor.org/rfc/rfc5280.html#section-3.1)).

> [!NOTE]
> A certificate holds a public key and is itself public. Anyone can have a copy of a site's certificate. Only the holder of the matching private key can use it to prove who they are, and TLS makes the server do exactly that. RFC 5280 §3.1 notes that, because anyone can check a certificate's signature and lifetime, certificates "can be distributed via untrusted communications and server systems".

## Checking the Chain

A site's certificate is usually signed not by a CA the client already trusts but by an intermediate CA, whose certificate is signed by another, and so on. The client follows the signatures until it reaches a **trust anchor**: a CA key it already holds, typically in the operating system's or browser's store.

```text
  trust anchor (held by the client)
        |  signs
        v
  intermediate CA certificate
        |  signs
        v
  server certificate: name + public key
```

This is **path validation** ([RFC 5280 §6](https://www.rfc-editor.org/rfc/rfc5280.html#section-6)): "Valid paths begin with certificates issued by a trust anchor", and the goal is to verify the binding between the subject's name and its public key "based on the public key of the trust anchor." Of its many steps, three carry the idea:

1. **Signatures.** Each certificate's signature verifies with the public key of the certificate above it, up to the trust anchor.
2. **Validity period.** "The certificate validity period includes the current time" ([§6.1.3](https://www.rfc-editor.org/rfc/rfc5280.html#section-6.1.3)).
3. **Name.** For HTTPS, [RFC 9110 §4.3.4](https://www.rfc-editor.org/rfc/rfc9110.html#section-4.3.4) says "a client MUST verify that the service's identity is an acceptable match for the URI's origin server." The matching rules are in [RFC 9525](https://www.rfc-editor.org/rfc/rfc9525.html), which obsoletes RFC 6125, the document RFC 9110 cites.

The name check is separate from the chain checks. A chain can be valid all the way to a trust anchor and still belong to another site; only the name check catches that. Revocation and Certificate Transparency are further layers, left to the links at the end.

## One TLS Connection, Every Tool

[RFC 9846 §1](https://www.rfc-editor.org/rfc/rfc9846.html#section-1), the TLS 1.3 specification (it obsoletes RFC 8446), lists what TLS provides, in post 1's terms. **Authentication:** "The server side of the channel is always authenticated; the client side is optionally authenticated." **Confidentiality:** data "is only visible to the endpoints." **Integrity:** it "cannot be modified by attackers without detection." All of it "even in the face of an attacker who has complete control of the network": post 1's attacker.

In a full handshake with a certificate, each job goes to a different tool:

| Tool (post) | Where TLS 1.3 uses it | What it gives |
| --- | --- | --- |
| Key exchange (4) | Key shares in ClientHello and ServerHello | A shared secret, agreed in public |
| Hashing (2) | Transcript hash | A digest of the handshake so far |
| Key derivation (2, 4) | HKDF, the key schedule | Separate keys from that secret |
| Signature (4) | CertificateVerify | Proof the server holds the private key |
| MAC (2) | Finished | Confirms the keys, ties identity to them |
| Authenticated encryption (3) | Every record after the handshake | Confidentiality and integrity |

In the specification's words:

- **Key exchange.** The ClientHello carries "a list of asymmetric key exchange shares" ([§2](https://www.rfc-editor.org/rfc/rfc9846.html#section-2)); the server answers with its own. This phase is to "Establish shared keying material and select the cryptographic parameters. Everything after this phase is encrypted."
- **Hashing.** The handshake messages are hashed in order ([§4.1](https://www.rfc-editor.org/rfc/rfc9846.html#section-4.1)):

  ```text
  Transcript-Hash(M1, M2, ... Mn) =
      Hash(M1 || M2 || ... || Mn)
  ```

  The signature and the MAC below cover this digest, so a message changed in transit shows up.
- **Key derivation.** "Keys are derived from two input secrets using the HKDF-Extract and Derive-Secret functions" ([§7.1](https://www.rfc-editor.org/rfc/rfc9846.html#section-7.1)). HKDF is built on HMAC ([RFC 5869](https://www.rfc-editor.org/rfc/rfc5869.html)), so post 2's MAC is also the key factory.
- **Signature.** CertificateVerify is "A signature over the entire handshake using the private key corresponding to the public key in the Certificate message" (§2), "explicit proof that an endpoint possesses the private key corresponding to its certificate" ([§4.5.2](https://www.rfc-editor.org/rfc/rfc9846.html#section-4.5.2)). This is why a copied certificate is useless without its private key.
- **MAC.** Finished is "A MAC (Message Authentication Code) over the entire handshake", which among other things "binds the endpoint's identity to the exchanged keys" (§2).
- **Authenticated encryption.** "In TLS 1.3, as opposed to previous versions of TLS, all ciphers are modeled as 'Authenticated Encryption with Associated Data' (AEAD)" ([§5.2](https://www.rfc-editor.org/rfc/rfc9846.html#section-5.2)). A TLS 1.3 cipher suite names "the pair of the AEAD algorithm and hash algorithm to be used with HKDF" ([Appendix B.4](https://www.rfc-editor.org/rfc/rfc9846.html#appendix-B.4)).

> [!IMPORTANT]
> In TLS 1.3 the certificate's key only signs. The keys that encrypt the data come from the key exchange, fresh for each connection, so a private key stolen later doesn't unlock recorded sessions. [Appendix F.1](https://www.rfc-editor.org/rfc/rfc9846.html#appendix-F.1) calls this "Forward secret with respect to long-term keys", provided the session keys themselves have been erased.

This is specific to TLS 1.3. [§1.3](https://www.rfc-editor.org/rfc/rfc9846.html#section-1.3) notes that "Static RSA and Diffie-Hellman cipher suites have been removed"; with static RSA in TLS 1.2, the certificate's key did protect the session secret.

## What TLS Still Leaves to You

TLS protects content, not every fact about it: "TLS does not hide the length of the data it transmits" (RFC 9846 §1). And a client that skips the name check accepts a valid certificate for any site. What an observer still sees during an HTTPS visit, and what the padlock means, is in [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/).

What quantum computing means for TLS is covered in [Post-Quantum Cryptography Migration: Inventory, Hybrid TLS, and Crypto-Agility](/blog/2026/11/27/post-quantum-cryptography-migration-playbook/).

## Try It: openssl s_client

`openssl s_client` opens a TLS connection and prints what it learned. The `openssl` built into macOS (LibreSSL) and OpenSSL lay the output out differently, so the fields are described in words:

```bash
openssl s_client -connect example.com:443 \
  -servername example.com < /dev/null
```

Match each to a row of the table:

- **Certificate chain.** Numbered entries from `0`, each with an `s:` (subject) and an `i:` (issuer) line. Entry 0's subject is `CN=example.com`, and each entry's issuer is the next entry's subject: the chain of signatures. Issuer names vary by site.
- **Protocol** and **Cipher.** Both showed `TLSv1.3`. The suite name gives an AEAD and a hash, spelled differently by each tool.
- **Key exchange.** OpenSSL printed a `Negotiated TLS1.3 group:` line; LibreSSL printed `Server Temp Key:` instead.
- **Signature.** OpenSSL printed `Peer signature type:`, the algorithm used in CertificateVerify. LibreSSL printed no such line.
- **Verify return code.** Both printed this line:

```text
Verify return code: 0 (ok)
```

That `0 (ok)` covers the chain: signatures up to a trust anchor and validity periods. It does not mean the name was checked. Here OpenSSL checked the name only when asked, with `-verify_hostname` (macOS's built-in `openssl` printed `unknown option -verify_hostname`). Told to expect a name the certificate doesn't hold, the same connection reported:

```bash
openssl s_client -connect example.com:443 \
  -servername example.com \
  -verify_hostname not-example.org < /dev/null
```

```text
Verify return code: 62 (hostname mismatch)
```

Same chain, still reaching a trust anchor; only the name check failed.

## What to Take Away

```text
- A certificate is a CA's signature over a name, a
  public key and a validity period.
- Anyone can copy a certificate; only the private key
  holder can use it.
- A client checks signatures up to a trust anchor,
  validity periods and, separately, the name.
- TLS 1.3: key exchange, a transcript hash, HKDF, a
  signature in CertificateVerify, a MAC in Finished,
  AEAD for every record.
- The certificate's key signs; it doesn't encrypt the
  traffic, so stealing it later doesn't open old
  sessions.
```

**Go deeper** (part of a paid plan): [The TLS handshake, step by step](https://quiz.cswithvarun.com/#/story/tls-handshake) follows the handshake message by message; [How PKI works: the chain of trust](https://quiz.cswithvarun.com/#/story/pki-chain-of-trust) and the [PKI, TLS and certificates](https://quiz.cswithvarun.com/#/cyber-security/pki-tls) topic cover how a CA issues a certificate, revocation and Certificate Transparency.

**Next:** this is the last post in Cryptography 101. The series box above lists all five posts, to go back over any of them.
