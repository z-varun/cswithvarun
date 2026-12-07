---
layout: post
title: "Software Supply Chain Hardening: SLSA Provenance, Signed Artifacts, and Useful SBOMs"
date: 2026-12-02 09:00:00 +0530
tags: [Cybersecurity, Supply Chain, DevSecOps, CI/CD, Kubernetes]
description: "Moving beyond checkbox SBOMs: how to enforce SLSA Build Level 2 provenance (Level 3 with an isolated reusable build workflow), keyless Cosign artifact signing, pinned CI actions, and Kubernetes admission verification end to end."
excerpt: "Moving beyond checkbox SBOMs: how to enforce SLSA Build Level 2 provenance (Level 3 with an isolated reusable build workflow), keyless Cosign artifact signing, pinned CI actions, and Kubernetes admission verification end to end."
quiz_url: "https://quiz.cswithvarun.com/#/blog/supply-chain-hardening"
quiz_title: "Supply chain hardening: provenance, signed artifacts and SBOMs"
last_modified_at: 2026-12-07 11:15:00 +0530
---

Modern attackers rarely waste time hunting for a remote zero-day in your hardened public API when they can compromise a single CI/CD action, hijack an unpinned transitive npm or PyPI dependency, or push a tampered container image into your registry.

Software supply chain security has matured rapidly in response—driven both by high-profile ecosystem compromises (compromised GitHub Actions, malicious open-source maintainer takeovers, poisoned AI model packages) and regulatory pressure like the EU Cyber Resilience Act and federal procurement security requirements.

Yet many teams still treat supply chain security as a paperwork exercise: generating an SBOM JSON file at the end of a pipeline, dumping it into an S3 bucket nobody queries, and calling it a day. Real supply chain hardening connects **three concrete cryptographic links**: hardened build pipelines, signed SLSA provenance, and automated admission verification before anything runs in production.

## 1. Lock Down the Build Pipeline First

Signing an artifact produced by a compromised CI pipeline only gives you a **cryptographically signed backdoor**. Harden the build environment before adding signatures:

- **Pin every third-party CI action by full commit SHA and every base image by its `@sha256:` digest.** Mutable tags like `@v4` or `:latest` can be silently repointed by an attacker who hijacks an upstream repository or maintainer token.
- **Default to read-only `GITHUB_TOKEN` permissions.** Grant `contents: read` at the workflow root and elevate `packages: write` or `id-token: write` only on the single job that publishes and signs the release artifact.
- **Run ephemeral, isolated build runners.** Never reuse long-lived self-hosted runners across untrusted pull requests and production release builds.
- **Isolate build egress.** Use egress-monitoring or allowlist tooling on release runners so a compromised `postinstall` script cannot exfiltrate CI secrets or download second-stage payloads.

> [!CAUTION]
> Never run `pull_request_target` workflows that check out and execute untrusted fork code with access to repository secrets or write tokens. It remains one of the single most exploited CI/CD misconfigurations.

## 2. Generate Verifiable SLSA Provenance and Keyless Signatures

**SLSA (Supply-chain Levels for Software Artifacts)** provenance answers a simple, high-value question at deploy time: *"Was this exact container digest actually built by our official CI workflow from an approved commit on `main`—or did someone push it from a laptop?"*

With **Sigstore Cosign** (keyless OIDC signing backed by Fulcio short-lived certificates and Rekor transparency logs) and GitHub's native artifact attestations, you get tamper-evident signatures without managing long-lived GPG signing keys. On its own, this gives you SLSA Build Level 2 provenance. Level 3 calls for a hardened build platform that keeps runs isolated from one another; on GitHub Actions, the documented route is moving the build into an isolated, shared reusable workflow. (Artifact attestations work on public repositories, or on private ones with GitHub Enterprise Cloud.)

{% raw %}
```yaml
name: Build, Attest, and Sign
on:
  push:
    branches: ["main"]

permissions:
  contents: read

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
      id-token: write
      attestations: write
      artifact-metadata: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - name: Log in to GHCR
        uses: docker/login-action@8aa5831fb8d48d8f76594c7ddde61ae58019f550 # v4.8.0
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/setup-buildx-action@f87e5991a6d7451dcb8d9637bfbc97413f497069 # v4.4.1
      - name: Build and push container image
        id: push
        uses: docker/build-push-action@c3c9e263c25d99ce0380d002d59b67737d91b0dc # v7.4.0
        with:
          push: true
          tags: ghcr.io/acme-org/payments-api:${{ github.sha }}
          sbom: true
      - name: Attest SLSA build provenance
        uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6 # v4.2.2
        with:
          subject-name: ghcr.io/acme-org/payments-api
          subject-digest: ${{ steps.push.outputs.digest }}
          push-to-registry: true
      - uses: sigstore/cosign-installer@881c63bd87e38389154debd8331404ce7ca8a3ab # v4.1.4
      - name: Sign digest with Cosign (keyless OIDC)
        run: cosign sign --yes ghcr.io/acme-org/payments-api@${{ steps.push.outputs.digest }}
```
{% endraw %}

Notice what this workflow achieves with zero static secrets:
- Every GitHub Action is pinned to an immutable 40-character commit SHA.
- Only the `release` job receives `id-token: write` and `packages: write`.
- The container image, its SPDX SBOM, its SLSA provenance attestation, and its Sigstore signature are all cryptographically bound to the exact immutable `@sha256:...` digest.

## 3. Enforce Verification at Kubernetes Admission Time

Signing artifacts in CI delivers zero security value unless your production runtime **refuses to run unsigned or unverified artifacts**.

Wire a Kubernetes admission controller (such as **Kyverno** or **Sigstore policy-controller**) directly into every production cluster so no pod can schedule unless its image digest matches a valid signature from your exact CI workflow and repository:

```yaml
apiVersion: policies.kyverno.io/v1
kind: ImageValidatingPolicy
metadata:
  name: verify-production-image-signatures
spec:
  validationActions: [Deny]
  matchConstraints:
    resourceRules:
      - apiGroups: ['']
        apiVersions: ['v1']
        operations: ['CREATE', 'UPDATE']
        resources: ['pods']
  matchImageReferences:
    - glob: 'ghcr.io/acme-org/payments-api*'
  validationConfigurations:
    mutateDigest: true
    verifyDigest: true
    required: true
  attestors:
    - name: cosign
      cosign:
        keyless:
          identities:
            - subject: 'https://github.com/acme-org/payments-api/.github/workflows/release.yml@refs/heads/main'
              issuer: 'https://token.actions.githubusercontent.com'
        ctlog:
          url: 'https://rekor.sigstore.dev'
  validations:
    - expression: >-
        images.containers.map(image, verifyImageSignatures(image, [attestors.cosign])).all(e, e > 0)
      message: 'Image is not signed by the payments-api release workflow'
```

This uses Kyverno's `ImageValidatingPolicy`: the legacy `ClusterPolicy` `verifyImages` rules were deprecated in Kyverno 1.17, and Kyverno 1.20 no longer enforces them. The policy checks the Cosign signature only; verifying the SLSA provenance attestation itself is a separate check you layer on once signatures are enforced.

Setting `mutateDigest: true` automatically resolves image tags to immutable digests at admission time, stopping TOCTOU (time-of-check to time-of-use) tag swaps between admission verification and node pull.

## 4. Make SBOMs Operationally Useful (Not Shelfware)

An SBOM is only useful if you can query it across your entire fleet in **under 30 seconds** when the next Log4Shell-scale zero-day drops on a Friday evening.

Turn SBOMs from compliance artifacts into an incident-response superpower:
- **Standardize on CycloneDX or SPDX** attached directly as OCI referrers alongside each container image in your registry.
- **Ingest every deployed image's SBOM into a central searchable index** (Dependency-Track, GUAC, or your CNAPP) keyed by live production cluster and namespace.
- **Pair SBOMs with VEX (Vulnerability Exploitability eXchange)** documents so once your security team verifies a transitive CVE is unreachable in your build, you record a machine-readable `not_affected` statement instead of re-triaging the same finding every week.

> [!TIP]
> Protect your private registries against **dependency confusion** too: mirror public packages through a single internal proxy (Artifactory, Google Artifact Registry, or Nexus), scope private package namespaces explicitly (`@acme/...`), and block developers and CI runners from resolving internal package names against public registries.

## Supply Chain Hardening Rollout

1. Pin all GitHub Actions / CI plugins by commit SHA and enable Dependabot or Renovate to keep pinned SHAs updated automatically.
2. Require immutable digests + SBOM + SLSA provenance on all new builds.
3. Deploy Kubernetes image signature verification with `validationActions: [Audit]` first, fix any stray unverified third-party images (mirror and re-sign vetted third-party images internally), then flip to `[Deny]`.
4. Test your SBOM query workflow with a 15-minute tabletop drill: pick a random transitive library and time how long it takes to list every affected production service and owning team.

Supply chain security isn't about trusting every open-source maintainer on the internet—it is about making sure nothing enters production without verifiable, automated proof of where it came from and how it was built.
