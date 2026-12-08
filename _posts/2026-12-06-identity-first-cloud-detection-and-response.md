---
layout: post
title: "Identity-First Cloud Detection and Response: Stopping Token Replay and Lateral Movement"
date: 2026-12-06 09:00:00 +0530
tags: [Cybersecurity, Cloud Security, Detection Engineering, IAM, Incident Response]
description: "Why network firewalls miss modern cloud intrusions, how token theft and cross-account IAM pivoting show up in audit logs, and how to build high-signal Identity Threat Detection and Response (ITDR)."
excerpt: "Why network firewalls miss modern cloud intrusions, how token theft and cross-account IAM pivoting show up in audit logs, and how to build high-signal Identity Threat Detection and Response (ITDR)."
last_modified_at: 2026-12-08 10:10:00 +0530
---

Traditional intrusion detection was built around packets, ports, and endpoint malware: look for suspicious binaries on disk, malicious C2 domains in firewall logs, or port scans across internal subnets.

Many modern cloud breaches never trip those alarms. An attacker steals a valid AWS STS session token from an SSRF or CI runner, extracts an Okta session cookie from an infostealer, or hijacks a GitHub OAuth token. From that moment on, every API call they make goes over legitimate HTTPS directly to `sts.amazonaws.com`, `iam.googleapis.com`, or `graph.microsoft.com` using valid credentials. There is no malware binary, no C2 beacon, and no firewall rule violated.

In cloud infrastructure, **identity is the control plane—and identity telemetry is your primary intrusion-detection signal**. That is the core of **Identity Threat Detection and Response (ITDR)** and Cloud Detection and Response (CDR).

## Anatomy of a Cloud Identity Intrusion

Here is how fast a typical cloud credential compromise can unfold across audit logs (`CloudTrail`, `GCP Cloud Audit Logs`, `Entra ID Sign-In Logs`), as an illustrative timeline:

```text
T+00:00  Credential leaked (CI log, SSRF IMDS, phished SSO session)
T+00:02  Caller probes identity: sts:GetCallerIdentity / iam:GetUser
T+00:04  Automated recon burst: iam:ListRoles, s3:ListAllMyBuckets, secretsmanager:ListSecrets
T+00:07  Persistence or escalation: iam:CreateAccessKey, iam:AttachRolePolicy, sts:AssumeRole
T+00:12  Data access / exfiltration: s3:GetObject bulk reads, rds:CreateDBSnapshot + share
```

The entire sequence can complete in **minutes**: Sysdig's 2023 Global Cloud Threat Report measured an average of about 10 minutes from reconnaissance to attack. That is long before a daily CSPM scan runs. Catching it requires real-time streaming detections over control-plane and identity-provider logs.

## Five High-Signal Identity Detections Every Cloud Team Needs

Skip noisy rules like "alert on every `AccessDenied` error" (broken scripts can trigger thousands a day). Focus on behavioral patterns that rarely occur legitimately:

### 1. Out-of-Boundary Workload Token Replay
An EC2 instance role or EKS Pod Identity credential is delivered to a specific workload (via IMDS or the Pod Identity Agent) and should *only* be used from that workload's VPC CIDRs, VPC endpoints, or NAT egress IPs. Seeing that exact `ASIA...` temporary credential presented from an external residential ISP, VPS provider, or foreign ASN is a strong indicator of token theft, though on-premises egress and deliberate credential export can also cause it. GuardDuty ships this check for EC2 instance credentials as `UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS`.

### 2. Multi-Service Discovery Bursts (`AccessDenied` + `List*` Spike)
Legitimate applications usually call a small, fixed set of APIs. Stolen credentials are often run through automated enumeration tools (like Pacu or ScoutSuite), which produce a rapid burst of `List*` / `Describe*` calls across many unrelated cloud services (`IAM`, `EC2`, `S3`, `SecretsManager`, `KMS`, `Lambda`), often with a cluster of `AccessDenied` errors from a single principal. Thresholds such as 5+ services within 60 seconds are a starting point to tune.

### 3. Stealth Persistence Mechanisms
Alert immediately on any out-of-band identity persistence outside your Terraform CI runner:
- Creating new static IAM access keys (`CreateAccessKey`, GCP `CreateServiceAccountKey`)
- Modifying an IAM role's trust policy (`UpdateAssumeRolePolicy`) to trust an unknown external account ID
- Adding a new MFA device, OAuth app consent, or federated IdP trust in Okta / Entra ID
- Creating a public or cross-account RDS/EBS snapshot share, or opening a KMS key policy or grant to an outside account

### 4. Session Hijacking & Device-Context Drift
An Okta or Entra ID session starts on a managed macOS corporate device from a known corporate IP/ASN, and 3 minutes later the exact same session token appears from an unmanaged Linux browser fingerprint on a consumer VPN ASN.

### 5. Control-Plane Tampering / Defense Evasion
Any attempt to weaken logging or guardrails—`StopLogging`, `DeleteTrail`, `PutEventSelectors`, disabling GuardDuty/SCC, or modifying organization SCPs—deserves an immediate page.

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
  AND sourceIPAddress NOT LIKE 'AWS Internal%'
```

Two practical notes. `approved_vpc_egress_ips` must hold your NAT IPs *and* the private IPs seen through VPC endpoints, so in production swap the `NOT IN` for a CIDR-match function. And keep STS events in scope: `sts:GetCallerIdentity` is often one of an attacker's first calls.

And a matching **automated containment playbook** triggered via webhook/SOAR when the alert fires:

1. **Attach a timestamped inline `Deny` policy** (`aws:TokenIssueTime < <now>`) to the compromised IAM role. Within seconds to minutes, this denies every session issued before the cutoff, including the stolen ones, while sessions minted afterwards keep working. Expect legitimate workloads to be denied until they refresh credentials, and close the original access path (SSRF, IMDS exposure) first or the attacker simply re-mints.
2. **Revoke active IdP sessions** (Okta `DELETE /api/v1/users/{id}/sessions?oauthTokens=true` or Entra `revokeSignInSessions`) if a human principal is involved. Access tokens already issued can stay valid until they expire: Entra's are cut short only by apps that support Continuous Access Evaluation, and Okta's `oauthTokens=true` revokes tokens only for apps that check them with Okta.
3. **Snapshot forensic context** (CloudTrail window, pod metadata, container logs) before terminating or isolating the compromised workload so you don't destroy root-cause evidence.

> [!WARNING]
> Rotating a leaked key or waiting for expiry does not stop an active STS session: role sessions can last up to 12 hours. Stripping the role's permissions does stop it, but it also takes down every legitimate workload using that role. A **revoke-older-sessions inline Deny policy** conditioned on `aws:TokenIssueTime` kills only the sessions issued before the incident. Always bake `TokenIssueTime` revocation into your incident-response runbook and test it quarterly.

## Prevent Lateral Movement with Cloud Perimeter Guardrails

Detection is faster when your IAM layer shrinks the playground upfront. Use **AWS Resource Control Policies (RCPs)**, **Service Control Policies (SCPs)**, and **GCP VPC Service Controls** to enforce hard data perimeters. For example, this RCP denies S3 access to any principal outside your organization (it applies to buckets in member accounts, not the management account, and the second condition exempts AWS service principals):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EnforceOrgBoundaryOnS3Access",
      "Effect": "Deny",
      "Principal": "*",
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

Adding a VPC-endpoint condition (`aws:SourceVpce`) on sensitive data buckets and Secrets Manager goes one step further: even if an attacker steals a valid `ASIA...` session token, **calling `s3:GetObject` or `secretsmanager:GetSecretValue` from outside your VPC is denied by IAM policy evaluation before a single byte leaves the account**.

## Incident Readiness Checklist for Identity-First Defense

- Stream IdP logs (Okta/Entra), CloudTrail / Cloud Audit Logs, Kubernetes audit logs, and GitHub audit logs into one central SIEM with the **lowest ingestion latency your pipeline allows**. CloudTrail delivery to S3 averages about 5 minutes, so use EventBridge for near-real-time detections. EventBridge rules in the default state don't receive read-only events, so discovery-burst and `GetCallerIdentity` rules need the `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS` rule state.
- Deploy and unit-test the five core detections above (token replay, discovery bursts, out-of-band persistence, session drift, log tampering).
- Pre-build and test automated `aws:TokenIssueTime` revocation and IdP session-kill scripts in a staging account.
- Enforce `aws:PrincipalOrgID` (blocks outside identities) and `aws:SourceVpce` / GCP VPC Service Controls (blocks stolen in-org tokens used off-network) around crown-jewel data stores.

In modern cloud environments, attackers often don't break in: they log in with stolen tokens. When your detection engineering, automated revocation, and data perimeters all speak identity natively, a leaked credential can turn from a major breach into a quickly contained incident.
