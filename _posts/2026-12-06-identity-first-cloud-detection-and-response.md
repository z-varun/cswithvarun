---
layout: post
title: "Identity-First Cloud Detection and Response: Stopping Token Replay and Lateral Movement"
date: 2026-12-06 09:00:00 +0530
tags: [Cybersecurity, Cloud Security, Detection Engineering, IAM, Incident Response]
description: "Why network firewalls miss modern cloud intrusions, how token theft and cross-account IAM pivoting show up in audit logs, and how to build high-signal Identity Threat Detection and Response (ITDR)."
excerpt: "Why network firewalls miss modern cloud intrusions, how token theft and cross-account IAM pivoting show up in audit logs, and how to build high-signal Identity Threat Detection and Response (ITDR)."
---

Traditional intrusion detection was built around packets, ports, and endpoint malware: look for suspicious binaries on disk, malicious C2 domains in firewall logs, or port scans across internal subnets.

Modern cloud breaches rarely trip any of those alarms. An attacker steals a valid AWS STS session token from an SSRF or CI runner, extracts an Okta session cookie from an infostealer, or hijacks a GitHub OAuth token. From that moment on, every API call they make goes over legitimate HTTPS directly to `sts.amazonaws.com`, `iam.googleapis.com`, or `graph.microsoft.com` using valid credentials. There is no malware binary, no C2 beacon, and no firewall rule violated.

In cloud infrastructure, **identity is the control plane—and identity telemetry is your primary intrusion-detection signal**. That is the core of **Identity Threat Detection and Response (ITDR)** and Cloud Detection and Response (CDR).

## Anatomy of a Cloud Identity Intrusion

Watch how fast a real cloud credential compromise unfolds across audit logs (`CloudTrail`, `GCP Cloud Audit Logs`, `Entra ID Sign-In Logs`):

```text
T+00:00  Credential leaked (CI log, SSRF IMDS, phished SSO session)
T+00:02  Caller probes identity: sts:GetCallerIdentity / iam:GetUser
T+00:04  Automated recon burst: iam:ListRoles, s3:ListAllMyBuckets, secretsmanager:ListSecrets
T+00:07  Persistence or escalation: iam:CreateAccessKey, iam:AttachRolePolicy, sts:AssumeRole
T+00:12  Data access / exfiltration: s3:GetObject bulk reads, rds:CreateDBSnapshot + share
```

The entire sequence frequently completes in **under 15 minutes**—long before a daily CSPM scan runs. Catching it requires real-time streaming detections over control-plane and identity-provider logs.

## Five High-Signal Identity Detections Every Cloud Team Needs

Skip noisy rules like "alert on every `AccessDenied` error" (broken scripts trigger thousands a day). Focus on behavioral patterns that almost never occur legitimately:

### 1. Out-of-Boundary Workload Token Replay
An EC2 instance role or EKS Pod Identity token is minted inside your VPC and should *only* be used from AWS infrastructure inside your VPC/NAT IPs. Seeing that exact `ASIA...` temporary credential presented from an external residential ISP, VPS provider, or foreign ASN is a near-100% fidelity indicator of token theft.

### 2. Multi-Service Discovery Bursts (`AccessDenied` + `List*` Spike)
Legitimate applications call the exact two or three APIs they were coded to use. Compromised credentials immediately run automated enumeration tools (like Pacu or ScoutSuite), generating a rapid burst of `List*` / `Describe*` calls across 5+ unrelated cloud services (`IAM`, `EC2`, `S3`, `SecretsManager`, `KMS`, `Lambda`)—often accompanied by a cluster of `AccessDenied` errors from a single principal within 60 seconds.

### 3. Stealth Persistence Mechanisms
Alert immediately on any out-of-band identity persistence outside your Terraform CI runner:
- Creating new static IAM access keys (`CreateAccessKey`, GCP `CreateServiceAccountKey`)
- Modifying an IAM role's trust policy (`UpdateAssumeRolePolicy`) to trust an unknown external account ID
- Adding a new MFA device, OAuth app consent, or federated IdP trust in Okta / Entra ID
- Creating a public or cross-account KMS/RDS/EBS snapshot share

### 4. Session Hijacking & Device-Context Drift
An Okta or Entra ID session starts on a managed macOS corporate device from a known corporate IP/ASN, and 3 minutes later the exact same session token appears from an unmanaged Linux browser fingerprint on a consumer VPN ASN.

### 5. Control-Plane Tampering / Defense Evasion
Any attempt to weaken logging or guardrails—`StopLogging`, `DeleteTrail`, `PutEventSelectors`, disabling GuardDuty/SCC, or modifying organization SCPs—should always be a P0 page.

## Writing Clean Detections as Code

Treat detection rules like production software: version-controlled in Git, peer-reviewed, and backed by unit tests using anonymized log fixtures.

Here is a concrete SQL/Sigma-style detection catching **AWS workload token replay from outside approved networks**:

```sql
SELECT
  eventTime,
  userIdentity.arn AS principal_arn,
  userIdentity.accessKeyId AS access_key_id,
  sourceIPAddress,
  userAgent,
  eventSource,
  eventName
FROM cloudtrail_events
WHERE
  userIdentity.type = 'AssumedRole'
  AND userIdentity.accessKeyId LIKE 'ASIA%'
  AND userIdentity.sessionContext.sessionIssuer.arn LIKE '%:role/prod-eks-%'
  AND sourceIPAddress NOT IN (SELECT ip FROM approved_vpc_egress_ips)
  AND sourceIPAddress NOT LIKE '%.amazonaws.com'
  AND eventSource != 'sts.amazonaws.com'
```

And a matching **automated containment playbook** triggered via webhook/SOAR when the alert fires:

1. **Attach a timestamped inline `Deny` policy** (`aws:TokenIssueTime < <now>`) to the compromised IAM role—instantly invalidating every currently active stolen STS token without breaking freshly minted legitimate pods after remediation.
2. **Revoke active IdP sessions** (Okta `DELETE /api/v1/users/{id}/sessions` or Entra `revokeSignInSessions`) if a human principal is involved.
3. **Snapshot forensic context** (CloudTrail window, pod metadata, container logs) before terminating or isolating the compromised workload so you don't destroy root-cause evidence.

> [!WARNING]
> Do not rely solely on deleting an IAM user or removing a role's permissions to stop an active STS token! Existing AWS STS tokens remain valid until they expire unless you explicitly attach a **revoke-older-sessions inline Deny policy** conditioned on `aws:TokenIssueTime`. Always bake `TokenIssueTime` revocation into your incident-response runbook and test it quarterly.

## Prevent Lateral Movement with Cloud Perimeter Guardrails

Detection is faster when your IAM layer shrinks the playground upfront. Use **AWS Resource Control Policies (RCPs)**, **Service Control Policies (SCPs)**, and **GCP VPC Service Controls** to enforce hard data perimeters:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EnforceOrgBoundaryOnS3Access",
      "Effect": "Deny",
      "Action": "s3:*",
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:PrincipalOrgID": "o-example12345"
        },
        "BoolIfExists": {
          "aws:PrincipalIsAWSService": "false"
        }
      }
    }
  ]
}
```

Adding a VPC-endpoint condition (`aws:SourceVpce`) on sensitive data buckets and Secrets Manager goes one step further: even if an attacker steals a valid `ASIA...` session token, **calling `s3:GetObject` or `secretsmanager:GetSecretValue` from outside your VPC is denied cryptographically by AWS before a single byte leaves the account**.

## Incident Readiness Checklist for Identity-First Defense

- Stream IdP logs (Okta/Entra), CloudTrail / Cloud Audit Logs, Kubernetes audit logs, and GitHub audit logs into one central SIEM with **under 2 minutes ingestion latency**.
- Deploy and unit-test the five core detections above (token replay, discovery bursts, out-of-band persistence, session drift, log tampering).
- Pre-build and test automated `aws:TokenIssueTime` revocation and IdP session-kill scripts in a staging account.
- Enforce `aws:PrincipalOrgID` and `aws:SourceVpce` / GCP VPC Service Controls around crown-jewel data stores so stolen tokens cannot be replayed externally.

In modern cloud environments, attackers don't break in—they log in with stolen tokens. When your detection engineering, automated revocation, and data perimeters all speak identity natively, a leaked credential turns from a company-ending breach into a 3-minute contained incident.
