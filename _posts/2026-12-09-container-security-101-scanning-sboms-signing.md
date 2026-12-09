---
layout: post
title: "Containers and Docker Security 101: Image Scanning, SBOMs and Signing"
date: 2026-12-09 06:02:00 +0530
tags: [Cybersecurity, Containers, Docker, Containers and Docker Security 101, Supply Chain Security]
description: "Three different questions about an image: what known vulnerabilities it carries (a scan), what it is made of (an SBOM), and who produced it and whether it changed since (a signature over its digest). What each one answers, what it can't, and where in the pipeline each check belongs."
excerpt: "Three different questions about an image: what known vulnerabilities it carries (a scan), what it is made of (an SBOM), and who produced it and whether it changed since (a signature over its digest). What each one answers, what it can't, and where in the pipeline each check belongs."
series: container-security-101
---

*Previously in this series: [Containers and Docker Security 101: Running Containers With Least Privilege](/blog/2026/12/09/container-security-101-least-privilege/), on the run-time options that take powers away from a container, and the flags that give them back.*

Posts 2 and 3 covered building an image well and running it with as little power as possible. In between, the image sits in a registry and is pulled by machines that didn't build it. Before it runs, someone should be able to answer a few questions about it.

Three checks are often named together: a vulnerability scan, a software bill of materials (SBOM) and a signature. They are easy to blur, but each one answers a different question, and none of them answers the others'. This post covers what each one tells you, what it can't, and where in the pipeline each check belongs. It stays at that level: provenance, SLSA levels and admission policies are the subject of [Software Supply Chain Hardening: SLSA Provenance, Signed Artifacts, and Useful SBOMs](/blog/2026/12/02/software-supply-chain-slsa-sboms-and-provenance/).

## Three Questions About One Image

| Question | Check | What it can't tell you |
| --- | --- | --- |
| Does it contain known vulnerabilities? | A scan | Flaws nobody has published yet, or code the scanner doesn't recognize |
| What is it made of? | An SBOM | Whether any of those parts is vulnerable, on its own |
| Who produced it, and has it changed since? | A signature over its digest | Whether the content is safe |

[NIST SP 800-190](https://doi.org/10.6028/NIST.SP.800-190), the container security guide this series uses for concepts, lists these defenses together. Among its steps against a poisoned image (§5.3) is "Validating the integrity of images before runtime by leveraging hashes and digital signatures."

## Scanning: Known Vulnerabilities, at Every Layer

A **vulnerability scan** identifies the packages and libraries in an image and matches them against published vulnerability records. Those records are usually identified by a **CVE** (Common Vulnerabilities and Exposures) id, and many carry a **CVSS** (Common Vulnerability Scoring System) score that rates severity.

SP 800-190 §4.1.1 explains why general tools aren't enough: "There is a need for container technology-specific vulnerability management tools and processes." Among the properties it lists for them:

- "Visibility into vulnerabilities at all layers of the image, not just the base layer of the image but also application frameworks and custom software the organization is using."
- "Policy-driven enforcement; organizations should be able to create “quality gates” at each stage of the build and deployment process".

A scan describes the image against the vulnerability data of that day. SP 800-190 §3.1.1: "An image created with fully up-to-date components may be free of known vulnerabilities for days or weeks after its creation, but at some time vulnerabilities will be discovered in one or more image components". So images stored in a registry and images already running need scanning again, not just new builds.

Old images in a registry "increase the likelihood of accidental deployment of a known-vulnerable version" (§3.2.2), so organizations should "prune registries of unsafe, vulnerable images that should no longer be used" (§4.2.2).

A scan produces a list, not a priority order. Deciding which findings to fix first is covered in [Continuous Threat Exposure Management (CTEM): Prioritizing Exploitability Over CVSS](/blog/2026/12/03/continuous-threat-exposure-management-ctem/).

> [!WARNING]
> "The scan is clean, so the image is secure" is wrong. A scanner matches what it can identify against vulnerabilities already published. It can't find a flaw nobody has reported, or code it doesn't recognize, and today's clean result can change tomorrow without the image changing.

## SBOMs: An Ingredient List

The NTIA's [The Minimum Elements for a Software Bill of Materials](https://www.ntia.gov/sites/default/files/publications/sbom_minimum_elements_report_0.pdf) defines it: "An SBOM is a formal record containing the details and supply chain relationships of various components used in building software." [CISA](https://www.cisa.gov/sbom) puts it more simply: "An SBOM is a nested inventory, a list of ingredients that make up software components."

The NTIA report lists the baseline fields for each component: "Supplier, Component Name, Version of the Component, Other Unique Identifiers, Dependency Relationship, Author of SBOM Data, and Timestamp." It names SPDX and CycloneDX among the formats used to produce and read SBOMs.

An SBOM and vulnerability data change at different speeds. The same report: "SBOM data is primarily static." "Vulnerability data, meanwhile, is dynamic and evolves over time." Its advice: "It is recommended that vulnerability data be tracked in separate data structures from the SBOM." Keep the ingredient list, and check it against new vulnerability data again and again.

Not every match is a real risk. NTIA again: "Not all vulnerabilities in components create risks in the software that depends on them." A supplier can say so in a **VEX** document, which CISA describes as "an attestation, a form of a security advisory that indicates whether a product or products are affected by a known vulnerability or vulnerabilities."

For images, the build is a good time to record one. Docker's [SBOM attestations](https://docs.docker.com/build/metadata/attestations/sbom/) page: "SBOM attestations describe what software artifacts an image contains and the artifacts used to create the image." And, on why the build sees more than the finished image: "When scanning happens as part of the build, you can detect software you used to build the image, which may not show up in the final image." That matters after a multi-stage build (post 2), where the build tools are left out of the final image. But the same page also says: "By default, BuildKit only scans the final stage of an image." A record of the earlier stages has to be asked for when the build is set up.

NIST's Secure Software Development Framework, [SP 800-218](https://doi.org/10.6028/NIST.SP.800-218), task PS.3.2, makes this part of each release: "Collect, safeguard, maintain, and share provenance data for all components of each software release (e.g., in a software bill of materials [SBOM])."

> [!NOTE]
> "The SBOM lists the image's vulnerabilities" mixes up two things. An SBOM lists components. Matching them against vulnerability data is a separate, repeated step, because the components stay fixed and the vulnerability list keeps growing.

## Signatures: Who Built This, and Has It Changed?

Signing builds on digests (post 2, and [Cryptography 101: Hash Functions](/blog/2026/12/08/cryptography-101-hash-functions/)). Every part of an image is addressed by the hash of its content. The OCI image specification's [descriptor.md](https://github.com/opencontainers/image-spec/blob/main/descriptor.md) explains what that buys: with a digest obtained from a trusted source, "one can verify content from an insecure source by recalculating the digest independently, ensuring the content has not been modified." It also requires the check: "Retrieved content SHOULD be verified against this digest when consumed via untrusted sources."

A digest shows that content hasn't changed. A **signature** over the digest adds who vouched for it. The [Sigstore overview](https://docs.sigstore.dev/about/overview/): "Digital signatures are a way to verify the authenticity of a software artifact." How a signature works is in [Cryptography 101: Public-Key Cryptography](/blog/2026/12/08/cryptography-101-public-key-cryptography/).

Signing traditionally means a long-lived key pair that someone must keep safe. Sigstore also offers **keyless** signing: "Signatures are generated with ephemeral signing keys so there's no need to manage keys." The signer proves an identity (a person's account or a CI workflow), receives a short-lived certificate for a one-time key, and afterward "the artifact's digest, signature and certificate are persisted in a transparency log". To verify, a client checks the signature, verifies that "the identity in the certificate matches an expected identity", checks the certificate against Sigstore's root of trust and checks that the signing is recorded in the log. Its [container signing](https://docs.sigstore.dev/cosign/signing/signing_with_containers/) page also describes the key-pair approach, "traditional key signing from a key pair."

Where verification happens matters as much as signing. SP 800-190 §4.1.5: "Organizations should maintain a set of trusted images and registries and ensure that only images from this set are allowed to run in their environment", including "Validation of image signatures before image execution to ensure images are from trusted sources and have not been tampered with". In Kubernetes, that check runs at admission, when the cluster decides whether to accept a Pod; the supply-chain post linked above shows one.

For whoever publishes software, SP 800-218 task PS.2.1 is the other half: "Make software integrity verification information available to software acquirers."

> [!WARNING]
> "A signed image is a safe image" is wrong. A signature tells you who signed these exact bytes and that they haven't changed since. If the build was compromised before signing, the signature is valid and the image is not safe.

One more mistake: "sign the tag". Signatures cover a digest. A tag can be moved to other content after signing; the digest can't. Verify the digest, and deploy by digest, so the image checked is the image that runs.

## Where Each Check Runs

Each check belongs at a point where something can still be stopped:

```text
build     generate the SBOM, scan, sign the digest
  |
  v
registry  restrict who can push, rescan stored images,
  |       prune old ones
  v
deploy    verify the signature, admit only trusted
  |       images, by digest
  v
run       rescan against new vulnerability data
          (runtime monitoring: post 5)
```

SP 800-190 §4.2.3 ties the first two together. Any write access to a registry should require authentication, for example "only allow developers to push images to the specific repositories they are responsible for". And organizations can configure continuous integration to "allow images to be signed by the authorized personnel and pushed to a registry only after they have passed a vulnerability scan and compliance assessment."

## Try It: An SBOM, a Scan and a Digest

These examples were run with Docker Desktop on macOS, where containers run in a Linux virtual machine; any Docker setup behaves the same. The SBOM and the scan use the container images of two open-source tools, Syft (`anchore/syft`) and Trivy (`aquasec/trivy`), run with `docker run` so nothing is installed. They are simply the tools used for this example. Without a tag, those image names mean `latest`; to repeat a run exactly, pin the tool images by digest, as post 2 describes.

In an empty folder, make a tiny app image from the `alpine` base:

```bash
printf '#!/bin/sh\necho "hello from the demo app"\n' \
  > hello.sh
```

```dockerfile
FROM alpine:latest
COPY hello.sh /app/hello.sh
USER 10001:10001
ENTRYPOINT ["sh", "/app/hello.sh"]
```

Build it and save it to a file, so the tools read the file instead of talking to Docker:

```bash
docker build -t c101-p4-app:1 .
docker save c101-p4-app:1 -o app.tar
```

**An SBOM.** Generate one with no network at all: an SBOM comes from the image's contents alone. The environment variable turns off the tool's check for a newer version of itself, which would fail without a network:

```bash
docker run --rm --network none \
  -e SYFT_CHECK_FOR_APP_UPDATE=false \
  -v "$PWD:/work" anchore/syft \
  docker-archive:/work/app.tar \
  -o table -o cyclonedx-json=/work/sbom.json
```

```text
NAME                    VERSION      TYPE
alpine-baselayout       3.7.2-r1     apk
alpine-baselayout-data  3.7.2-r1     apk
alpine-keys             2.6-r0       apk
...
busybox                 1.37.0-r31   apk
...
```

The table lists every package in the image; your versions will differ with the base image you have. `sbom.json` holds the same list in CycloneDX format. Each component there has a name, a version, a publisher, package identifiers (a `purl` and a `cpe`), the layer it was found in, and a list of what depends on what, close to NTIA's baseline fields. The file's metadata records the tool that wrote it and a timestamp.

**A scan.** The scanner needs a network the first time, to download its vulnerability database: that database is the "dynamic" vulnerability data NTIA describes. The second folder keeps it between runs:

```bash
docker run --rm \
  -v "$PWD:/work:ro" \
  -v "$PWD/trivy-cache:/root/.cache" \
  aquasec/trivy image --input /work/app.tar
```

The first run prints `Downloading vulnerability DB...`. The report then looks like this (trimmed and narrowed, counts replaced with `N`):

```text
INFO  Detected OS  family="alpine" version="3.24.4"
...
Total: N (UNKNOWN: N, LOW: N, MEDIUM: N, HIGH: N, CRITICAL: N)

│ Library │ Vulnerability │ Severity │ Status │ Installed Version │ Fixed Version │ Title │
...
```

Each row is one finding: a package, a vulnerability id, a severity, a status, the installed version and, if one exists, the version with the fix. Ids and counts are left out because they change: the same `app.tar` scanned next month, with a newer database, can give a different list. In this run, every finding had a fixed version, so the base image on this machine was older than the fixes: the remedy is a fresh base and a rebuild (post 2).

**Digests.** Unpack the saved image. Every file under `blobs/sha256/` is named after the SHA-256 of its own content, so anyone can check it:

```bash
mkdir layout && tar -xf app.tar -C layout
cd layout/blobs/sha256
for f in *; do
  [ "$(shasum -a 256 "$f" | cut -c1-64)" = "$f" ] \
    && echo "ok" || echo "MISMATCH $f"
done
```

```text
ok
ok
ok
...
```

One `ok` per blob (eight in this run). That is content addressing: change one byte, and the content no longer matches its name. A signature over the top-level digest therefore covers every layer beneath it.

Afterward, remove the image (`docker image rm c101-p4-app:1`), the two tool images if you don't need them, and the folder, including `trivy-cache`.

## What to Take Away

- A scan, an SBOM and a signature answer three different questions.
- A scan finds published vulnerabilities in what it recognizes, nothing more.
- A clean scan ages: rescan stored and running images.
- An SBOM lists components; vulnerability data stays separate and keeps changing.
- A build-time SBOM can record tools the final image leaves out.
- A digest proves content is unchanged; a signature adds who vouched for it.
- A valid signature doesn't make an image safe.
- Sign and deploy by digest, never by tag.
- Verify before the image runs, and limit who can push.

The free [Supply chain hardening](https://quiz.cswithvarun.com/#/blog/supply-chain-hardening) quiz practices signing, digests and SBOMs. **Go deeper** (part of a paid plan): the [Software supply-chain security](https://quiz.cswithvarun.com/#/cyber-security/supply-chain-security) topic covers SBOMs, signatures, provenance and transparency logs, and the [Vulnerability management and penetration testing](https://quiz.cswithvarun.com/#/cyber-security/vulnerability-management) topic covers CVE, CVSS and what scanners miss.

**Next in this series:** [*Containers and Docker Security 101: Runtime Security and the Limits of Isolation*](/blog/2026/12/09/container-security-101-runtime-security/), on why a shared kernel is a weaker boundary than a virtual machine, how containers escape, and how to watch them while they run.
