---
layout: post
title: "Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets"
date: 2026-11-28 09:00:00 +0530
tags: [Cybersecurity, IAM, Non-Human Identities, Cloud Security, DevSecOps]
description: "Why machine identities are a common target in cloud attacks—and how to eliminate static keys with OIDC federation, SPIFFE, and automated lifecycle governance."
excerpt: "Why machine identities are a common target in cloud attacks—and how to eliminate static keys with OIDC federation, SPIFFE, and automated lifecycle governance."
last_modified_at: 2026-12-08 11:29:00 +0530
---

Most organizations have spent years hardening human authentication: hardware security keys, phishing-resistant MFA, conditional access, and automated offboarding when an employee leaves.

Meanwhile, right beside those carefully guarded human accounts sit thousands of **Non-Human Identities (NHIs)**: cloud IAM service accounts, CI/CD OAuth apps, GitHub personal access tokens, Stripe and Slack API keys, Kubernetes service account tokens, database users, and AI agent credentials. Unlike humans, NHIs usually can't use MFA, are often not offboarded when a microservice is retired, and can hold over-privileged static keys.

Attackers know this. A cloud intrusion can start with a leaked CI token, an exposed `.env` file, or an over-scoped service account, and move laterally entirely as machines.

## Why Traditional IAM Fails for Machine Identities

Human IAM tooling assumes every identity maps to an HR record with a manager, a start date, a single device, and a termination date. NHIs break most of those assumptions:

- **No clear owner.** A service account created three years ago for a data migration script has no `owner` tag. Often nobody knows if deleting it will break production, so it stays alive indefinitely.
- **Static long-lived secrets.** Static AWS IAM access keys (`AKIA...`), GCP JSON service account keys, and classic PATs can live indefinitely unless someone explicitly rotates or expires them.
- **Blast-radius creep.** Teams sometimes grant `AdministratorAccess` or `roles/editor` to a CI runner "temporarily to unblock the deploy" and never tighten it back down.
- **Shadow sprawl across SaaS and AI tools.** Developers spin up OAuth integrations, webhook secrets, and MCP server tokens outside central IT visibility.

> [!IMPORTANT]
> If an NHI has no recorded owner, no expiration or rotation schedule, and no audit of unused permissions, it is not an asset—it is standing attack surface.

## Step 1: Kill Static Credentials with Workload Identity Federation

One of the highest-impact NHI security moves is eliminating static keys wherever OIDC workload identity exists, starting with **CI/CD pipelines** and **Kubernetes workloads**.

Instead of storing an AWS access key pair in GitHub Actions secrets, authenticate GitHub Actions directly to AWS STS via OIDC with a tight subject (`sub`) condition locking the role to a single repository and branch:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:acme-org/payments-service:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

Apply the exact same pattern everywhere workloads run:
- **AWS EKS:** EKS Pod Identity or IRSA (short-lived STS tokens scoped per Kubernetes ServiceAccount).
- **GCP GKE:** Workload Identity Federation (zero downloaded JSON key files; enforce the `iam.managed.disableServiceAccountKeyCreation` org policy, on by default for orgs created since May 2024).
- **Azure AKS:** Microsoft Entra Workload ID.
- **Multi-cloud / On-prem:** SPIFFE/SPIRE issuing short-lived X.509 SVIDs (1-hour default) or JWT SVIDs (5-minute default).

> [!CAUTION]
> Watch out for overly broad OIDC `sub` wildcards like `StringLike` on `repo:acme-org/*`! A wildcard trust policy lets *any* branch or pull request in *any* repo in your GitHub organization assume a production deployment role. Always lock production deploy roles to specific repositories, protected branches, or GitHub Environments with required reviewers.

## Step 2: Enforce Mandatory Ownership and Lifecycle Metadata

Treat every NHI like a managed infrastructure resource declared in Terraform—never clicked into existence in a console without metadata. Enforce mandatory tags with Terraform OPA checks; SCPs and GCP Org Policies can help enforce tagging:

```rego
package terraform.nhi

deny contains msg if {
  resource := input.resource_changes[_]
  resource.type in {"aws_iam_role", "aws_iam_user"}
  resource.change.actions[_] in {"create", "update"}
  tags := object.get(resource.change.after, "tags_all", {})
  required := {"owner-team", "service", "environment", "data-classification"}
  missing := required - {k | tags[k]}
  count(missing) > 0
  msg := sprintf("%s is missing mandatory NHI tags: %v", [resource.address, missing])
}
```

The rule reads `tags_all`, which in a Terraform plan holds the resource's own `tags` together with any set through the AWS provider's `default_tags`, so tags applied either way count. It uses OPA 1.0 syntax; on an older OPA, add `import rego.v1` below the `package` line.

Once every machine identity has a real `owner-team` and `service`, you can automate quarterly ownership attestations and auto-disable identities that have recorded zero API activity for 90 days.

## Step 3: Right-Size Permissions Using Actual Usage Logs

Static IAM reviews often fall short because engineers guess what permissions a service might need and err on the side of wildcards. Cloud audit logs (`CloudTrail`, `GCP Cloud Audit Logs`, `Azure Activity Logs`) show what each NHI called at the management level over the last 90 days. Data-level calls, such as reading S3 objects, are only logged if you turn them on, so check those separately before removing a permission.

Run an automated least-privilege feedback loop:
1. Pull 90-day observed API actions per role/service account (AWS IAM Access Analyzer policy generation or GCP IAM Recommender).
2. Compare granted permissions against observed permissions and flag high-risk unused privileges (`iam:*`, `kms:Decrypt`, `secretsmanager:GetSecretValue`, `s3:*` across all buckets).
3. Open an automated pull request in your IaC repository proposing the tightened policy—making the right fix a 1-click merge for the owning team.
4. Keep an explicit break-glass process for rare disaster-recovery permissions rather than leaving them attached to daily workload roles.

## Step 4: Detect Machine Behavioral Anomalies

Human accounts usually log in from known corporate devices during business hours. Machine identities are often even more predictable, which can make anomalous machine behavior easier to detect if you monitor for it:

- **Unexpected source network:** A Kubernetes workload token used from a residential IP, Tor exit node, or unfamiliar AWS account.
- **Unusual User-Agent or SDK fingerprint:** A Terraform CI role suddenly executing `aws-cli` reconnaissance calls (`iam:ListUsers`, `ec2:DescribeInstances`, `secretsmanager:ListSecrets`).
- **Off-pattern burst or cross-service access:** A billing service account suddenly querying HR or analytics buckets it has never touched in 180 days.

Correlating token issuance (where the token was minted) with token usage (where it was presented) can catch credential theft and replay far sooner.

## NHI Hardening Checklist

- Block creation of new static cloud service-account keys via cloud Organization Policies / SCPs.
- Migrate all CI/CD pipelines and Kubernetes workloads to OIDC / Workload Identity with strict `sub` / environment bindings.
- Inventory third-party SaaS OAuth apps, webhooks, and AI/MCP tokens alongside cloud IAM.
- Require owner, service, and environment tags on every NHI via IaC policy-as-code.
- Auto-quarantine unused NHIs after 90 days of inactivity and alert on out-of-band token replay immediately.

You cannot have zero trust if your humans authenticate with FIDO2 keys while 4,000 undocumented service accounts sit around with permanent static tokens. Fix the machine identity layer, and you close a major path for cloud lateral movement.
