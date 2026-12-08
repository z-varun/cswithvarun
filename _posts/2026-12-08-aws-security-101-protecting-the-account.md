---
layout: post
title: "AWS Cloud Security 101: Protecting the Account"
date: 2026-12-08 13:06:00 +0530
tags: [AWS, AWS Cloud Security 101, Cloud Security, MFA, AWS Organizations]
description: "The first things to secure in an AWS account: the root user and why it is reserved for a short list of tasks, MFA for every person who signs in, account contacts, and what AWS Organizations and service control policies are (and what they are not)."
excerpt: "The first things to secure in an AWS account: the root user and why it is reserved for a short list of tasks, MFA for every person who signs in, account contacts, and what AWS Organizations and service control policies are (and what they are not)."
series: aws-security-101
---

*Previously in this series: [AWS Cloud Security 101: The Shared Responsibility Model](/blog/2026/12/08/aws-security-101-shared-responsibility-model/), on what AWS secures and what stays with the customer.*

Everything else in an AWS account, from servers to buckets to logs, can be changed by whoever controls the account. So the first part of the customer's half of the model is the account itself: who can sign in, how strongly, and what limits apply even to administrators.

This post covers the one identity every account starts with, the root user, and how to lock it down. It then covers MFA for everyone else, the contacts AWS uses to reach an account's owners, and the guardrails that AWS Organizations adds when there is more than one account. How IAM users, roles and policies work is the subject of the separate series [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/); this post stays with protecting the account.

## The Root User

Every account begins with a single identity. The IAM User Guide's page on the [AWS account root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html) puts it this way: "When you first create an Amazon Web Services (AWS) account, you begin with a single sign-in identity that has complete access to all AWS services and resources in the account. This identity is called the AWS account *root user*."

Its credentials are the ones used to sign up: "The email address and password that you used to create your AWS account are the credentials you use to sign in as your root user."

The Well-Architected Framework's best practice [Protect account root users, and establish alternate contacts](https://docs.aws.amazon.com/wellarchitected/latest/framework/fnd02-bp01.html) explains why it needs special care: the root user "has full administrative access to all resources and cannot be restricted by standard security policies." Policies that narrow what an IAM user or role can do don't narrow the root user within its own account. (An organization-wide guardrail can, for member accounts; that comes later in this post.)

A common mistake is to use the root user for daily administration. It is meant for the few tasks that require it. Everyday work, including administration, belongs to other identities. AWS says so in both places: the root user page says "We strongly recommend that you don't use the root user for your everyday tasks", and the Framework says "The AWS root user must not be used for everyday tasks, even administrative ones." AWS's [root user best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html) give the alternative: "Instead of accessing the root user, create an administrative user for everyday tasks."

## Root-Only Tasks

Some things only the root user can do. The root user page introduces the list: "you can perform the tasks listed below only when you sign in as the root user of an account." The [full list](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html#root-user-tasks) is on that page, and it has exceptions for accounts that belong to an organization. Three entries show the kind of task it holds:

- "Close your AWS account." For a standalone account, closing it needs the root user.
- "Restore IAM user permissions." The page explains: "If the only IAM administrator accidentally revokes their own permissions, you can sign in as the root user to edit policies and restore those permissions."
- "Edit or delete an Amazon S3 bucket policy that denies all principals". A bucket policy that locks everyone out, including the administrators, can be removed this way.

Not every account setting needs root. The same page is specific: standalone accounts "require root credentials to update the email address, root user password, and root user access keys." But "Other account settings, such as account name, contact information, alternate contacts, payment currency preference, and AWS Regions, don't require root user credentials." The list is long and has exceptions, so it is better to check the page than to memorize it.

## Lock It Down: MFA, No Access Keys

Two habits protect the root user. Both come from the root user best practices page.

**MFA.** The page's section on multi-factor authentication says: "Because a root user can perform privileged actions, it's crucial to add MFA for the root user as a second authentication factor in addition to the email address and password as sign-in credentials." AWS recommends MFA on the root user, and on every human sign-in, which is the next section.

**No access keys.** Access keys let a program call AWS without a password. For the root user, AWS advises against them: "We strongly recommend that you do not create access keys for your root user because the root user has full access to all AWS services and resources in the account, including billing information." The Framework goes further: "Do not create access keys for the root user. If root user access keys already exist, delete them immediately".

There is a third, easily missed part of the root user's security: the email address and phone number on the account. The Framework explains why: "Password reset and MFA device replacement rely on the email address and phone number associated with the account, so these communication channels are part of your security perimeter." Whoever controls that mailbox can start a password reset. The best-practices page has a section titled "Use a group email address for root user credentials", which recommends "an email address that is managed by your business and forwards received messages directly to a group of users", so that access doesn't depend on one person.

> [!IMPORTANT]
> The root user's email inbox and phone number are part of the account's security, not just contact details. Losing control of either can lose control of the account.

## MFA for Every Person

The same reasoning applies to everyone else who signs in. The IAM User Guide's [security best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) say, in the section "Require multi-factor authentication (MFA)": "for scenarios in which you need an IAM user or root user in your account, require MFA for additional security."

Not all MFA is equal. The same section adds: "We recommend that you use phishing-resistant MFA such as passkeys and security keys wherever possible."

AWS also recommends a different kind of sign-in for people in the first place: "Require your human users to use temporary credentials when accessing AWS." That usually means signing in through an identity provider or IAM Identity Center rather than as an IAM user with a long-term password. How that works is covered in [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/).

The Framework's best practice [Use strong sign-in mechanisms](https://docs.aws.amazon.com/wellarchitected/latest/framework/fnd02-bp02.html) states the goal in one line. Its desired outcome is MFA "for all human identities accessing AWS, including root users, IAM users, IAM Identity Center users, and any third-party identity provider integrations."

## Guardrails: AWS Organizations and SCPs

Larger setups use more than one account. [AWS Organizations](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html) "helps you centrally manage and govern your environment as you grow and scale your AWS resources." The same page explains why several accounts help security: "AWS accounts are natural boundaries for permission, security, costs, and workloads."

The Framework's best practice [Separate workloads using accounts](https://docs.aws.amazon.com/wellarchitected/latest/framework/sec01-bp01.html) is direct about it: "An account is the strongest isolation boundary available to you." It explains that "Resources in one account cannot access resources in another unless you deliberately grant that access."

An organization can also set limits on its member accounts with **service control policies** (SCPs). The Organizations User Guide's page on [SCPs](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html) says they "offer central control over the maximum available permissions for the IAM users and IAM roles in your organization."

Two points about SCPs are often misread.

**An SCP never grants anything.** The page is explicit: "SCPs do not grant permissions to the IAM users and IAM roles in your organization. No permissions are granted by an SCP." An SCP sets the most that identities in a member account can do. Permissions still have to come from IAM policies. The page gives the consequence: if an action is blocked by an SCP above the account, a user or role there "can't use that permission, even if the account administrator attaches the `AdministratorAccess` IAM policy with \*/\* permissions to the user."

**It doesn't apply everywhere.** "SCPs don't affect users or roles in the management account. They affect only the member accounts in your organization." The management account, the one that created the organization, is outside their reach. Inside a member account, though, they reach further than ordinary policies: "An SCP restricts permissions for IAM users and roles in member accounts, including the member account's root user." That is the exception mentioned earlier: in a member account, even the root user is capped.

How an SCP is written, and how it combines with other policies, belongs to [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/).

## Account Contacts

AWS sometimes needs to reach an account's owners about billing, operations or security. Besides the root user's email address, an account can have alternate contacts. The AWS Account Management Reference Guide's page on [alternate contacts](https://docs.aws.amazon.com/accounts/latest/reference/manage-acct-update-contact-alternate.html) describes three kinds: a "Billing contact", an "Operations contact" and a "Security contact".

They don't need to be individuals: "An alternate contact doesn't have to be a specific person. You could instead add an email distribution list if you have a team that manages billing, operations and security related issues." The Framework asks for both kinds to be kept current: "Update both the primary contact information used for account recovery and the alternate contacts used for security notifications."

## Example: The First Hour With a New Account

Each line below comes from one of the AWS pages quoted above. It is a checklist of what to do, not of how; the pages linked above have the steps.

```text
[ ] Add MFA to the root user (prefer a passkey or security key).
[ ] Confirm the root user has no access keys; delete any that exist.
[ ] Use a group email address for the root user, managed by the
    business, and know who controls the account's phone number.
[ ] Create an administrative identity for everyday work, and stop
    signing in as root.
[ ] Require MFA for every person who signs in.
[ ] Set the billing, operations and security alternate contacts
    (a distribution list is fine).
```

For several accounts, two more points apply: an SCP caps what a member account can do but never grants anything, and it doesn't reach the management account at all.

## What to Take Away

```text
- The root user has complete access; use it only for root-only tasks.
- AWS recommends MFA on the root user and on every human sign-in,
  phishing-resistant where possible.
- Root user access keys should not exist.
- The account's email and phone are part of its security.
- Accounts are isolation boundaries.
- SCPs cap permissions in member accounts (root user included),
  never grant them, and don't apply to the management account.
```

**Go deeper:** the free [Passwords and authentication](https://quiz.cswithvarun.com/#/cyber-security/passwords-authentication) topic covers what counts as MFA and why some factors resist phishing. The [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic (part of a paid plan) has questions on the root account and on separate accounts.

**Next in this series:** [*AWS Cloud Security 101: VPCs, Security Groups and Network ACLs*](/blog/2026/12/08/aws-security-101-vpc-security-groups-nacls/), on the network controls that decide which traffic reaches a server.
