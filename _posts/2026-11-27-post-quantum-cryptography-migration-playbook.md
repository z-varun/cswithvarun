---
layout: post
title: "Post-Quantum Cryptography Migration: Inventory, Hybrid TLS, and Crypto-Agility"
date: 2026-11-27 09:00:00 +0530
tags: [Cybersecurity, Post-Quantum Cryptography, TLS, Cloud Security, DevSecOps]
description: "Why post-quantum migration is an operational engineering project right now, not a 2035 problem: building a cryptographic inventory, deploying hybrid ML-KEM TLS, and designing for crypto-agility."
excerpt: "Why post-quantum migration is an operational engineering project right now, not a 2035 problem: building a cryptographic inventory, deploying hybrid ML-KEM TLS, and designing for crypto-agility."
quiz_url: "https://quiz.cswithvarun.com/#/blog/post-quantum-migration"
quiz_title: "Post-quantum cryptography migration"
last_modified_at: 2026-12-07 11:15:00 +0530
---

For a decade, post-quantum cryptography (PQC) lived in research papers and conference keynotes. That changed once NIST finalized **FIPS 203 (ML-KEM)** for key encapsulation, **FIPS 204 (ML-DSA)** for digital signatures, and **FIPS 205 (SLH-DSA)** for stateless hash-based signatures—and governments and enterprise procurement frameworks began attaching hard deprecation dates to RSA and ECC.

Even if a cryptographically relevant quantum computer is years away, **harvest-now, decrypt-later (HNDL)** is an active threat today. Any encrypted traffic captured on the wire today—long-lived customer PII, financial settlement data, intellectual property, or regulated healthcare records—can be stored cheaply and decrypted later if it relies solely on classical RSA or ECDHE key exchange.

Migrating an organization's cryptography does not take a sprint. Historically, phasing out SHA-1 and TLS 1.0 took the industry nearly a decade. Starting with inventory, hybrid TLS, and crypto-agility now is how you avoid an emergency rewrite under regulatory deadlines.

## What Breaks Under Quantum Computing (and What Doesn't)

A common mistake is treating every cryptographic primitive as equally urgent. They aren't:

| Primitive Class | Examples | Quantum Impact | Migration Priority |
| --- | --- | --- | --- |
| **Asymmetric Key Exchange** | ECDHE, RSA key transport | Broken by Shor's algorithm; vulnerable to **HNDL today** | **Immediate** (Hybrid `X25519MLKEM768`) |
| **Asymmetric Signatures** | RSA-2048/4096, ECDSA, Ed25519 | Broken by Shor's algorithm (auth forged once CRQC exists) | **Medium-term** (ML-DSA / SLH-DSA; high priority for root CAs & long-lived firmware signing) |
| **Symmetric Encryption** | AES-256-GCM, ChaCha20-Poly1305 | Weakened in theory by Grover's algorithm (NIST expects AES-128 to remain secure) | **Low** (Standardize on 256-bit keys; retire AES-128 where mandated) |
| **Cryptographic Hashes** | SHA-256, SHA-384, SHA-3 | Minor impact from Grover's | **Low** (Prefer SHA-256/384+; retire SHA-1/MD5) |

Notice the prioritization: **TLS key exchange and long-lived code/firmware signing roots** come first. Symmetric AES-256 is already quantum-resistant.

## Step 1: Build a Cryptographic Bill of Materials (CBOM)

You cannot migrate algorithms you don't know you are running. Most enterprises discover RSA-2048 hardcoded in forgotten internal microservices, ancient Java keystores, third-party VPN appliances, and SAML IdP integrations.

Start generating a **Cryptographic Bill of Materials (CBOM)** automatically across three layers:

1. **Network & Edge Discovery:** Scan every public and internal TLS listener, load balancer, ingress controller, and VPN gateway for negotiated TLS versions, cipher suites, key sizes, and key-exchange groups.
2. **Code & Dependency Scanning:** Flag hardcoded algorithm names (`RSA`, `PKCS1v15`, `SHA1`, `DES`), static key files, and outdated crypto libraries (`OpenSSL < 3.5`, legacy `BouncyCastle`, old Go/Rust TLS crates) in CI.
3. **PKI & Secrets Inventory:** Audit internal Certificate Authorities (Vault PKI, ACM Private CA, cert-manager issuers), SSH host/user CA keys, JWT signing keys, and KMS asymmetric keys.

```bash
openssl s_client -connect www.cswithvarun.com:443 -groups X25519MLKEM768:X25519 </dev/null 2>/dev/null \
  | grep -E "Protocol|Cipher|Negotiated TLS1.3 group|Peer Temp Key|Peer signature type"
```

This needs an OpenSSL 3.5+ client. A hybrid edge prints `Negotiated TLS1.3 group: X25519MLKEM768`; a classical one prints `Peer Temp Key: X25519`.

Running that single probe across your public endpoints immediately tells you which edges already negotiate hybrid post-quantum key exchange and which legacy appliances drop or reject larger ClientHello packets.

> [!WARNING]
> Hybrid `X25519MLKEM768` ClientHello packets are roughly **1.2 KB larger** than classical X25519 handshakes and often span multiple TCP packets. Legacy firewalls, deep packet inspection middleboxes, and unpatched load balancers sometimes stall or reset connections when a ClientHello exceeds a single MTU. Test middleboxes explicitly before flipping PQC on globally.

## Step 2: Turn On Hybrid Key Exchange at the Edge First

You do not need to wait for pure post-quantum certificates to stop harvest-now, decrypt-later. **Hybrid key exchange (`X25519MLKEM768`)** combines classical X25519 with NIST FIPS 203 ML-KEM-768 inside the standard TLS 1.3 handshake. An attacker must break *both* algorithms to recover session keys.

Where to enable it first for maximum coverage with minimal code changes:
- **CDN & Edge Proxies:** Cloudflare and AWS CloudFront support `X25519MLKEM768` out of the box, as do Go 1.24+ stdlib `crypto/tls` and NGINX built on OpenSSL 3.5+. Envoy 1.40+ includes it in its default curves; on older releases, add it to `ecdh_curves`.
- **Origin-to-Edge & Service Mesh mTLS:** Upgrade Envoy/Istio/Linkerd and Go/BoringSSL runtimes so east-west traffic between services carrying sensitive PII also uses hybrid TLS 1.3.
- **SSH Bastions:** OpenSSH has defaulted to the hybrid `sntrup761x25519-sha512` since 9.0. Version 9.9 added `mlkem768x25519-sha256`, and OpenSSH 10.0+ uses it by default once client and server are updated.

## Step 3: Engineer for Crypto-Agility, Not a One-Off Swap

The real lesson of PQC migration isn't memorizing ML-KEM parameter sets—it's eliminating hardcoded cryptography so the *next* algorithm transition takes configuration changes instead of a multi-year rewrite.

Design principles for crypto-agile services:

- **Never hardcode algorithms or key lengths in business logic.** Keep cryptographic operations behind an internal wrapper or KMS/Vault abstraction where key type and version are driven by configuration and key metadata.
- **Keep certificate and token lifetimes short.** Systems already running automated 24-hour to 30-day certificates via `cert-manager`, ACME, or SPIFFE can rotate to new signature algorithms smoothly. Systems with manually renewed 3-year certificates always become migration blockers.
- **Expect larger artifacts.** ML-DSA public keys and signatures are significantly larger than ECDSA/Ed25519 (kilobytes instead of dozens of bytes). Check database column widths (`VARCHAR(256)` truncating JWTs or signatures), HTTP header size limits, and DNS/UDP packet sizes before switching signature algorithms.

```yaml
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: payments-api-tls
  namespace: payments
spec:
  secretName: payments-api-tls
  duration: 720h
  renewBefore: 240h
  privateKey:
    algorithm: ECDSA
    size: 384
    rotationPolicy: Always
  issuerRef:
    name: internal-vault-issuer
    kind: ClusterIssuer
  dnsNames:
    - payments-api.internal.example.com
```

Short-lived, automatically rotated certificates with `rotationPolicy: Always` mean that once cert-manager and your internal Vault PKI support ML-DSA, migrating is a two-field change to `privateKey` (`algorithm` and `size`), rolled out on the next renewal cycle rather than by hand.

> [!TIP]
> Add a **PQC readiness check to vendor security questionnaires** right now. Even if your own services are crypto-agile, third-party SaaS APIs, HSM vendors, payment gateways, and VPN appliances frequently become the slowest link in compliance timelines.

## A Pragmatic 12-Month PQC Roadmap

1. **Quarter 1:** Generate a baseline CBOM across public edges, internal PKI, KMS keys, and critical repositories. Classify data stores by retention horizon (anything confidential for 7+ years is top priority).
2. **Quarter 2:** Enable hybrid `X25519MLKEM768` on all public CDNs, ALBs, and ingress controllers; test and remediate broken middleboxes.
3. **Quarter 3:** Upgrade base container images and language runtimes (Go, OpenSSL 3.5+, OpenSSH) to get hybrid key exchange across internal mTLS and SSH.
4. **Quarter 4:** Pilot ML-DSA / SLH-DSA in non-production PKI and artifact-signing pipelines to surface header-size, storage, and latency constraints early.

Treat post-quantum readiness as a steady platform hygiene program rather than a panic project, and by the time mandates bite, your infrastructure will already be ready.
