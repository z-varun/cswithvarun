---
layout: post
title: "AWS IAM 101: Roles and Temporary Credentials"
date: 2026-12-08 12:36:00 +0530
tags: [AWS, AWS IAM 101, IAM, IAM Roles, AWS STS]
description: "How a role is used: the trust policy that says who may assume it, the permissions policy that says what it can do, AssumeRole and STS, credentials that expire on their own, instance profiles for EC2, and why all of this beats a long-term access key. Plus how aws sts get-caller-identity shows who AWS thinks you are."
excerpt: "How a role is used: the trust policy that says who may assume it, the permissions policy that says what it can do, AssumeRole and STS, credentials that expire on their own, instance profiles for EC2, and why all of this beats a long-term access key. Plus how aws sts get-caller-identity shows who AWS thinks you are."
series: aws-iam-101
---

*Previously in this series: [AWS IAM 101: How AWS Decides to Allow or Deny a Request](/blog/2026/12/08/aws-iam-101-how-aws-decides/), on implicit and explicit deny and how policy types combine.*

Post 1 described a role as an identity with no password and no access keys of its own, which anyone allowed can assume. That raises practical questions. Who is allowed? What does assuming it actually return? And how does code running on a server get a role's credentials without anyone pasting a key into it?

This post answers them with the pieces from posts 2 and 3: a role's two policies, the AWS Security Token Service (STS) call that hands out credentials, the credentials themselves, roles for EC2, and one command that shows which identity a set of credentials belongs to.

## Two Policies on Every Role: Trust and Permissions

The STS API Reference for [AssumeRole](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html) puts it in one sentence: "When you create a role, you create two policies: a role trust policy that specifies who can assume the role, and a permissions policy that specifies what can be done with the role."

The two are different kinds of policy, in post 2's terms. The [IAM roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html) page calls the trust policy "a required resource-based policy that is attached to a role in IAM", and the principals it names can include "users, roles, accounts, and services". The permissions policies are the other kind: "Permissions policies are identity-based policies that define what actions and resources the role can use."

So the trust policy decides only who may become the role. What the role can then do comes from its permissions policies. A trust policy names its principals in a `Principal` element and allows the action `sts:AssumeRole`; the example below shows one.

Because the trust policy controls who can become a principal in the account, its `Principal` deserves care. A wildcard principal in a trust policy lets anyone try to assume the role. The [Principal](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html) page warns against wildcards in resource-based policies, adding: "This is especially true for IAM role trust policies, because they allow other principals to become a principal in your account."

## AssumeRole and STS: Getting Temporary Credentials

A principal that wants to use a role calls STS's `AssumeRole`. The API reference describes what comes back: "Returns a set of temporary security credentials that you can use to access AWS resources. These temporary credentials consist of an access key ID, a secret access key, and a security token."

In the API's sample response, the `Credentials` object holds four fields: `AccessKeyId`, `SecretAccessKey`, `SessionToken` and `Expiration`. The sample access key ID starts with `ASIA`. The [IAM identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html) page lists that prefix for "Temporary (AWS STS) access key IDs", and `AKIA` for an IAM user's long-term "Access key". It also warns that "Prefixes may vary based on when they were created", so a prefix is a clue, not proof.

Assuming a role is itself a request, so post 3's rules apply to it. From another account, both sides must allow it: the role's trust policy must trust the caller, and "The administrator must attach a policy that allows the user to call AssumeRole for the ARN of the role in the other account." In the same account, either one is enough, "because the role's trust policy acts as an IAM resource-based policy."

Once the role is assumed, the caller's own permissions step aside. The roles page: "A user who assumes a role temporarily gives up his or her own permissions and instead takes on the permissions of the role."

How long the credentials last is chosen when they are requested: the caller can ask for a lifetime, up to the maximum the role allows. The `AssumeRole` reference has the current values.

## Temporary Credentials Expire on Their Own

[Temporary security credentials in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp.html) explains how they differ from long-term keys. "Temporary security credentials are short-term, as the name implies." And "After the credentials expire, AWS no longer recognizes them or allows any kind of access from API requests made with them."

They are "not stored with the user but are generated dynamically and provided to the user when requested." The same page lists what that buys: "You do not have to distribute or embed long-term AWS security credentials with an application." And because of their limited lifetime, "you do not have to update them or explicitly revoke them when they're no longer needed."

They are not tied to a Region either: "No matter which Region your credentials come from, they work globally."

Temporary credentials are not just an access key pair that expires. They have three parts: an access key ID, a secret access key and a session token, and a request must carry all three. [Use temporary credentials with AWS resources](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_use-resources.html) says so directly: "When you make a call using temporary security credentials, the call must include a session token, which is returned along with those temporary credentials."

## Roles for EC2: Instance Profiles

A common place to meet a role is code running on an Amazon EC2 instance. [Use an IAM role to grant permissions to applications running on Amazon EC2 instances](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2.html) gives the reason: "When you use a role, you don't have to distribute long-term credentials (such as sign-in credentials or access keys) to an Amazon EC2 instance."

The link between the instance and the role is an **instance profile**. "The instance profile contains the role and can provide the role's temporary credentials to an application that runs on the instance." The page on [instance profiles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-ec2_instance-profiles.html) adds: "An instance profile can contain only one IAM role, although a role can be included in multiple instance profiles."

The application on the instance "obtains temporary security credentials from Amazon EC2 instance metadata", and no one has to refresh them by hand: "The temporary security credentials available on the instance automatically update before they expire so that a valid set is always available."

Two details explain things beginners trip over:

- **Two names for one thing.** When a role for EC2 is created in the console, "the console automatically creates an instance profile and gives it the same name as the role." With the CLI or the API, the role and the instance profile are created as separate steps.
- **One role per instance.** "Only one role can be assigned to an Amazon EC2 instance at a time, and all applications on the instance share the same role and permissions."

Attaching a role is also a permission in its own right: "To launch an instance with a role, the developer must have permission to launch Amazon EC2 instances and permission to pass IAM roles." That second permission is `iam:PassRole`; the page has the details.

## Why Roles Beat Long-Term Access Keys

AWS's [security best practices in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) include "Require workloads to use temporary credentials with IAM roles to access AWS". On a compute service such as EC2 or Lambda, "AWS delivers the temporary credentials of an IAM role to that compute resource", so "there is no need to distribute long lived credentials for an IAM user to your workloads running on AWS."

Long-term keys are for the cases that need them: "Where possible, we recommend relying on temporary credentials instead of creating long-term credentials such as access keys." Where they are used, they don't belong in code. The [IAM users](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users.html) page: "do not embed access keys directly into your application code."

The difference that matters most is what happens when a credential leaks. An IAM user's access key keeps working until someone deactivates or deletes it; the IAM users page says that if a user "has active access keys, they continue to function". Temporary credentials stop working when they expire.

## Who Am I? The get-caller-identity Command

When it is unclear which credentials a tool is using, one call answers it. [GetCallerIdentity](https://docs.aws.amazon.com/STS/latest/APIReference/API_GetCallerIdentity.html) "Returns details about the IAM user or role whose credentials are used to call the operation." It returns three fields:

- `Account`: "The AWS account ID number of the account that owns or contains the calling entity".
- `Arn`: "The AWS ARN associated with the calling entity".
- `UserId`: "The unique identifier of the calling entity. The exact value depends on the type of entity that is making the call."

It has one unusual property: "No permissions are required to perform this operation. If an administrator attaches a policy to your identity that explicitly denies access to the sts:GetCallerIdentity action, you can still perform this operation." So a successful call proves only that the credentials are valid and shows whose they are. It says nothing about what they may do.

## Example: A Trust Policy and Two Callers

The EC2 roles page prints this trust policy for a role used by an EC2 instance:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "abcdTrustPolicy",
      "Effect": "Allow",
      "Action": "sts:AssumeRole",
      "Principal": {"Service": "ec2.amazonaws.com"}
    }
  ]
}
```

It has a `Principal`, so it is a resource-based policy, attached to the role itself. The principal is the EC2 service, the action is `sts:AssumeRole`, and there is no `Resource` element: in effect, the resource is the role the policy is attached to. Nothing in it says what the role can do; that is the permissions policy's job.

The AWS CLI reference for [`sts get-caller-identity`](https://docs.aws.amazon.com/cli/latest/reference/sts/get-caller-identity.html) shows the command called with an IAM user's credentials:

```bash
aws sts get-caller-identity
```

```json
{
    "UserId": "AIDASAMPLEUSERID",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/DevAdmin"
}
```

The STS API Reference shows the same call made with credentials from `AssumeRole`, for a role named `my-role-name` and a session named `my-role-session-name`. Its sample is the API's raw XML response; the CLI shows the same three fields as JSON. The values change like this:

```text
Arn:     arn:aws:sts::123456789012:assumed-role/my-role-name/my-role-session-name
UserId:  ARO123EXAMPLE123:my-role-session-name
```

The service in the ARN is now `sts`, not `iam`, the resource type is `assumed-role`, and the session name is on the end. `UserId` is the role's unique ID, a colon, then the session name. Seeing `assumed-role` in the output means the caller is using a role's temporary credentials, not a user's own keys.

> [!TIP]
> When a request is denied unexpectedly, `aws sts get-caller-identity` confirms which identity actually made it before any policy is changed.

## What to Take Away

```text
- A role has a trust policy (who may assume it) and permissions policies (what it can do).
- AssumeRole returns an access key ID, a secret access key and a session token, with an expiry.
- Temporary credentials stop working when they expire; an access key works until it is deactivated or deleted.
- On EC2, an instance profile delivers the role's credentials through instance metadata.
- get-caller-identity needs no permissions: it shows who you are, not what you may do.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on attached roles versus long-lived keys and on instance metadata. On the blog, [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](https://www.cswithvarun.com/blog/2026/11/28/non-human-identities-securing-machine-sprawl/) shows a trust policy that lets a CI pipeline assume a role through OIDC instead of storing keys, and [Identity-First Cloud Detection and Response](https://www.cswithvarun.com/blog/2026/12/06/identity-first-cloud-detection-and-response/) covers detecting misuse of cloud identities.

**Next in this series:** [*AWS IAM 101: Least Privilege in Practice*](/blog/2026/12/08/aws-iam-101-least-privilege/), the last post, on narrowing permissions to what a task needs.
