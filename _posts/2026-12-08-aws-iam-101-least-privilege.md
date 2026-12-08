---
layout: post
title: "AWS IAM 101: Least Privilege in Practice"
date: 2026-12-08 12:46:00 +0530
tags: [AWS, AWS IAM 101, IAM, Least Privilege, Cloud Security]
description: "Granting only what a task needs, step by step: start from AWS managed policies and narrow them, use conditions, read what IAM's last accessed information and IAM Access Analyzer's policy generation tell you, remove unused credentials, and require MFA."
excerpt: "Granting only what a task needs, step by step: start from AWS managed policies and narrow them, use conditions, read what IAM's last accessed information and IAM Access Analyzer's policy generation tell you, remove unused credentials, and require MFA."
series: aws-iam-101
---

*Previously in this series: [AWS IAM 101: Roles and Temporary Credentials](/blog/2026/12/08/aws-iam-101-roles-temporary-credentials/), on trust policies, AssumeRole and credentials that expire on their own.*

The first four posts explained how IAM works: who can act, how a policy reads, how AWS decides, and how roles hand out credentials. This last post is about using that knowledge to grant less.

Least privilege is easy to state and harder to do, because nobody knows in advance exactly which actions a task will need. AWS's documentation describes a practical path: start from something that works, then narrow it using what the identity actually does. This post follows that path and ends with two habits that apply whatever the permissions are: removing what nobody uses, and requiring MFA.

## What Least Privilege Means

AWS's [security best practices in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) define it under "Apply least-privilege permissions": "When you set permissions with IAM policies, grant only the permissions required to perform a task. You do this by defining the actions that can be taken on specific resources under specific conditions". Those are the three dials from post 2: Action, Resource and Condition.

The same section treats it as a direction rather than a one-off step: "You might start with broad permissions while you explore the permissions that are required for your workload or use case. As your use case matures, you can work to reduce the permissions".

AWS documents two starting points. The page on [policies and permissions](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html), under "Grant least privilege", recommends starting small: "Start with a minimum set of permissions and grant additional permissions as necessary. Doing so is more secure than starting with permissions that are too lenient and then trying to tighten them later." It then offers the other route: "As an alternative to least privilege, you can use AWS managed policies or policies with wildcard * permissions to get started with policies." This post follows that second route, starting broad with AWS managed policies and narrowing from there, as AWS's best practices also describe. Starting from a minimum set and adding permissions is AWS's other documented path, and the page calls it the more secure one.

## Start From AWS Managed Policies, Then Narrow

The best practices include "Get started with AWS managed policies and move toward least-privilege permissions". The section is frank about the limits of that start: "Keep in mind that AWS managed policies might not grant least-privilege permissions for your specific use cases because they are available for use by all AWS customers. As a result, we recommend that you reduce permissions further by defining customer managed policies that are specific to your use cases."

So attaching an AWS managed policy is not least privilege just because AWS wrote it. AWS managed policies are written for every customer, so they usually grant more than one task needs. They are a starting point.

[Managed policies and inline policies](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_managed-vs-inline.html) suggests how to make the step: "A great way to create a customer managed policy is to start by copying an existing AWS managed policy." The copy is a customer managed policy, which can then be cut down. The broadest managed policy, `AdministratorAccess`, is the clearest case for this caution; the same page says: "We recommend that you use this policy only for the account administrator."

## Narrow With Resources and Conditions

The first cut is usually the Resource element. Post 2 showed that `"Resource": "*"` covers every resource the listed actions can reach; naming specific ARNs instead, wherever the action supports it, narrows the statement without touching its actions.

The second is conditions. The best practices include "Use conditions in IAM policies to further restrict access": "you can grant access to actions and resources, but only if the access request meets specific conditions. For example, you can write a policy condition to specify that all requests must be sent using TLS."

MFA is a common condition. Post 2's example policy allowed reading a bucket only when `aws:MultiFactorAuthPresent` was true. The same idea works on roles: the [AssumeRole](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html) reference describes a case where "the trust policy of the role being assumed includes a condition that tests for MFA authentication. If the caller does not include valid MFA information, the request to assume the role is denied."

One rule from post 2 matters here. A condition key that isn't in the request is not skipped. The [Condition](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html) page: "A context key that is not present in the request is considered a mismatch." Its own example is a request made with an IAM user's access keys, which carries no MFA information: "the key is not present, and it won't match." So an Allow that requires MFA simply doesn't apply to that request. The page notes exceptions with some condition operators; they are outside this series.

## Last Accessed Information: What Was Used

To narrow a policy, it helps to know what the identity actually uses. [Refine permissions in AWS using last accessed information](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_last-accessed.html) describes IAM's own record: "IAM provides last accessed information to help you identify unused permissions so that you can remove them." It comes in two types, "allowed AWS service information and allowed action information", and includes "the date and time when the attempt to access an AWS API was made."

The word "attempt" matters. Last accessed information records attempts, including denied ones: "The service last accessed data includes all attempts to access an AWS API, not just the successful attempts." So it shows what an identity tried to use, not what succeeded. For what actually happened, the page points elsewhere: "Refer to your CloudTrail logs as the authoritative source for information about all API calls and whether they were successful or denied access."

It also covers only part of the picture. The report includes services allowed by the identity's own policies; "Access allowed by other policy types is not included in your report", and the excluded types include resource-based policies.

## IAM Access Analyzer Policy Generation: A Draft From Real Activity

Last accessed information shows what to remove. [IAM Access Analyzer policy generation](https://docs.aws.amazon.com/IAM/latest/UserGuide/access-analyzer-policy-generation.html) goes a step further and drafts a replacement: "IAM Access Analyzer reviews your AWS CloudTrail logs and generates a policy template that contains the permissions that the entity used in your specified date range." For a user or role, it "analyzes your CloudTrail events to identify actions and services that have been used by an IAM entity (user or role)."

The result is a template, not a finished policy. The page describes a review step: "You can further customize the policy by adding or removing permissions, specifying resources, and adding conditions to the policy template." The same page lists things to know, and three of them shape how the draft is used:

- It reads CloudTrail, so it depends on CloudTrail recording the activity.
- Some actions never appear: "The iam:PassRole action is not tracked by CloudTrail and is not included in generated policies." A workload that passes a role, as in post 4, needs that permission added by hand.
- It is not an audit tool: "Do not use policy generation for auditing purposes; use CloudTrail instead."

So policy generation drafts a policy from what an identity actually did in a chosen period. A person still has to fill in the resources, add what was missed and test it.

## Remove What Nobody Uses

Narrowing permissions is half of the job; the other half is removing identities and credentials that are no longer needed. The best practices include "Regularly review and remove unused users, roles, permissions, policies, and credentials": "IAM provides last accessed information to help you identify the users, roles, permissions, policies, and credentials that you no longer need so that you can remove them."

For IAM users, the [IAM users](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users.html) page is specific: "The security best practice is to remove passwords and access keys when IAM users no longer need them." Its credential report "lists all IAM users in your account and the status of their various credentials", including when each password or access key was last used.

Long-term keys that must stay get looked after too. Under "Update access keys when needed for use cases that require long-term credentials", the best practices say: "we recommend that you update the access keys when needed, such as when an employee leaves your company."

## Require MFA

The best practices include "Require multi-factor authentication (MFA)": "for scenarios in which you need an IAM user or root user in your account, require MFA for additional security." They also name a preference: "We recommend that you use phishing-resistant MFA such as passkeys and security keys wherever possible."

MFA means two forms of identification. In the words of the IAM users page, "First, they provide the credentials that are part of their user identity (a password or access key)", and then a second factor from a device. The root user comes first: as post 1 noted, AWS recommends MFA on the root user, and on every human sign-in.

## Example: Narrowing, Step by Step

The path above, as a sequence, with no tool output invented:

1. An identity starts with an AWS managed policy that lets the work begin.
2. Last accessed information shows which services and actions it actually tried to use.
3. Policy generation drafts a customer managed policy from its CloudTrail activity.
4. A person fills in resource ARNs and conditions, adds what generation can't see (such as `iam:PassRole`), tests the policy, and replaces the broad one.

The [Condition](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html) page has a documented policy that shows how specific the end result can be:

```json
{
  "Version": "2012-10-17",
  "Statement": {
    "Sid": "AllowRemoveMfaOnlyIfRecentMfa",
    "Effect": "Allow",
    "Action": [
      "iam:DeactivateMFADevice"
    ],
    "Resource": "arn:aws:iam::*:user/${aws:username}",
    "Condition": {
      "NumericLessThanEquals": {"aws:MultiFactorAuthAge": "3600"}
    }
  }
}
```

Each of the three dials is set:

- **Action**: one action, `iam:DeactivateMFADevice`, not `iam:*`.
- **Resource**: only the caller's own user. `${aws:username}` is a [policy variable](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_variables.html): "When the policy is evaluated, the policy variables are replaced with values that come from the conditional context keys passed in the request." Variables are why the policy needs `Version` `2012-10-17` (post 2).
- **Condition**: only if the user signed in with MFA recently. The page explains the value as "the last hour (3,600 seconds)"; the number is this policy's choice, not an AWS setting. A request made with access keys carries no `aws:MultiFactorAuthAge` at all, so it doesn't match, and the statement doesn't allow it.

> [!TIP]
> Treat least privilege as a loop rather than a one-time setup: grant, observe what is used, narrow, and review again as the work changes.

## What to Take Away

```text
- Least privilege: only the actions, on the resources, under the conditions a task needs.
- AWS documents two paths: start minimal and add, or start from managed policies and narrow.
- AWS managed policies are written for every customer; treat them as a starting point.
- Last accessed information records attempts, including denied ones; CloudTrail is authoritative.
- Policy generation drafts a template; a person adds resources, iam:PassRole and tests.
- Remove unused passwords and access keys; require MFA, phishing-resistant where possible.
```

**Go deeper** (part of a paid plan): the [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) topic covers least-privilege grants and privilege creep. The free [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) topic covers least privilege as a principle. On the blog, [Non-Human Identities: Taming Service Accounts, Workload Tokens, and Shadow Secrets](https://www.cswithvarun.com/blog/2026/11/28/non-human-identities-securing-machine-sprawl/) applies the same loop to machine identities.

**Next:** this is the last post in AWS IAM 101. The series box above lists all five posts, to go back over any of them.
