---
layout: post
title: "AWS IAM 101: How AWS Decides to Allow or Deny a Request"
date: 2026-12-08 12:26:00 +0530
tags: [AWS, AWS IAM 101, IAM, IAM Policies, Cloud Security]
description: "What happens when a request reaches AWS: everything starts denied, an Allow opens it, and a single explicit Deny closes it again. How identity policies, resource policies, permissions boundaries, SCPs and session policies combine, and why a request to another account must be allowed on both sides."
excerpt: "What happens when a request reaches AWS: everything starts denied, an Allow opens it, and a single explicit Deny closes it again. How identity policies, resource policies, permissions boundaries, SCPs and session policies combine, and why a request to another account must be allowed on both sides."
series: aws-iam-101
---

*Previously in this series: [AWS IAM 101: Reading a Policy](/blog/2026/12/08/aws-iam-101-reading-a-policy/), on the elements of a policy statement and the ARNs inside it.*

A single request can be covered by several policies at once: a user's own policy, the policies of the groups the user is in, a bucket policy on the resource, and perhaps limits set for the whole organization. Some of them may allow the request and one may deny it.

AWS resolves this the same way every time. This post sets out the rules, the order in which AWS checks the policy types, the policy types that can only take permissions away, and what changes when the request crosses into another account.

## Three Rules to Start With

The IAM User Guide's page on [how AWS evaluates requests to allow or deny access](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html) opens with a three-line summary:

- "By default, all requests are implicitly denied with the exception of the AWS account root user, which has full access."
- "Requests must be explicitly allowed by a policy or set of policies following the evaluation logic below to be allowed."
- "An explicit deny overrides an explicit allow."

Two kinds of "no" appear here, and [the difference between explicit and implicit denies](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_AccessPolicyLanguage_Interplay.html) matters:

- **Explicit deny**: "A request results in an explicit deny if an applicable policy includes a Deny statement."
- **Implicit deny**: "An implicit denial occurs when there is no applicable Deny statement but also no applicable Allow statement."

So having no policy that matches doesn't mean there is no rule and the request goes through. With no matching Allow, the answer is no. That is the implicit deny.

And an explicit Deny is final. If any policy that applies has a Deny statement matching the request, the request is denied. No Allow anywhere can override it, however specific. The evaluation page says: "If the enforcement code finds even one explicit deny that applies, the enforcement code returns a final decision of Deny". In the words of the explicit-deny page, "the Deny statement trumps the Allow statement."

## The Order AWS Checks Things

The evaluation page then lists the steps AWS's enforcement code follows. Simplified, for a request within one account, they run like this:

1. **Any explicit Deny, anywhere.** The code looks for a matching Deny in every policy that applies. "These include AWS Organizations SCPs and RCPs, resource-based policies, identity-based policies, IAM permissions boundaries, and session policies." One match ends the evaluation with Deny.
2. **Organization limits.** If the account is in an organization, its resource control policies (RCPs) and service control policies (SCPs) must allow the action. If they don't, the answer is Deny.
3. **Resource-based policies.** Within the same account, an Allow in a resource-based policy, such as a bucket policy, can be enough on its own: "For most resources, you only need an explicit Allow for the principal in either an identity-based policy or a resource-based policy to grant access."
4. **Identity-based policies.** "If there are no identity-based policies or no statements in identity-based policies that allow the requested action, then the request is implicitly denied". For a user, "these include user policies and policies from groups to which the user belongs." This is where post 1's groups come back: a group's policies count as the user's own.
5. **Permissions boundary**, if the user or role has one: it must allow the action too.
6. **Session policy**, if the request is made with a session that has one: it must allow the action too.

This is a simplified version of AWS's list. The page has more detail on each step, particularly on how a resource-based policy interacts with the later steps, and it is the reference to check against.

## Same Account: Identity Policy or Resource Policy Can Allow

Within one account, the identity-based policy and the resource-based policy work together, not against each other. The [policy evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html) page puts it this way: "The resulting permissions are the union of the permissions of the two types. If an action is allowed by an identity-based policy, a resource-based policy, or both, then AWS allows the action. An explicit deny in either of these policies overrides the allow."

So a user in the account can read an object if the user's policy allows it, or if the bucket policy names the user and allows it, or both. There are exceptions. The evaluation page names two: "IAM role trust policies and KMS key policies are exceptions to this logic, because they must explicitly allow access for principals." Post 4 shows why a role's trust policy has to say yes on its own.

## Limits That Never Grant: Permissions Boundaries, SCPs and Session Policies

Three policy types only ever take permissions away. Each sets a ceiling, and something else still has to grant access below it.

**Permissions boundaries.** [Permissions boundaries for IAM entities](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html) describes one as "an advanced feature for using a managed policy to set the maximum permissions that an identity-based policy can grant to an IAM entity." It is set on a user or a role, and "it limits the user's permissions but does not provide permissions on its own." When a user has both a permissions policy and a boundary, the evaluation logic page says, "the resulting permissions are the intersection of the two categories."

A boundary is a ceiling. A user whose boundary allows S3 still can't use S3 until a permissions policy allows it too.

**Service control policies (SCPs).** These come from AWS Organizations and apply to accounts in an organization. The [SCP page](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html) is direct: "SCPs do not grant permissions to the IAM users and IAM roles in your organization. No permissions are granted by an SCP." And "A user without any IAM permission policies has no access, even if the applicable SCPs allow all services and all actions." An SCP sets the most that users and roles in member accounts can be allowed. They still need IAM policies that grant the access.

SCPs can limit even the root user of a member account. "An SCP restricts permissions for IAM users and roles in member accounts, including the member account's root user." So in a standalone account the root user has full access, but in a member account of an organization, SCPs limit the root user too. They have limits of their own: "SCPs don't affect users or roles in the management account", and they "do not affect any service-linked role."

**Session policies.** A session policy can be passed when temporary credentials are requested. The [policies page](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html) says "Session policies limit permissions for a created session, but do not grant permissions." The session gets "the intersection of the identity-based policies for the IAM entity (user or role) used to create the session and the session policies."

A boundary caps what identity-based policies can grant, and an explicit Deny in it blocks the action outright. Within one account, a resource-based policy that names a user directly is a documented exception to the cap; the boundaries page has the details.

## Across Accounts: Both Sides Must Say Yes

The union rule above is for requests within one account. When a principal in one account uses a resource in another, the rule is stricter. [Cross-account policy evaluation logic](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html) names the two sides: "the account where the principal exists is called the trusted account. The account where the resource exists is the trusting account."

Then it sets the rule: "For cross-account requests, the requester in the trusted AccountA must have an identity-based policy. That policy must allow them to make a request to the resource in the trusting AccountB. Additionally, the resource-based policy in AccountB must allow the requester in AccountA to access the resource." AWS evaluates the request in both accounts, and "The request is allowed only if both evaluations return a decision of Allow."

| Where the request goes | Identity policy allows | Resource policy allows | Result |
| --- | --- | --- | --- |
| Same account | yes | no | Allow (union) |
| Same account | no | yes | Allow (union), for most resources |
| Another account | yes | no | Deny |
| Another account | no | yes | Deny |
| Another account | yes | yes | Allow |

The table assumes no explicit Deny and no SCP, boundary or session policy in the way.

A bucket policy that names another account only opens the door from the bucket's side. The other account must still allow its own user or role to make the request. The policies page says the same about any resource-based policy: "Adding a cross-account principal to a resource-based policy is only half of establishing the trust relationship."

## Example: An Allow, an Implicit Deny and an Explicit Deny

The explicit-deny page prints this policy:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowGetList",
      "Effect": "Allow",
      "Action": [
        "iam:Get*",
        "iam:List*"
      ],
      "Resource": "*"
    },
    {
      "Sid": "DenyReports",
      "Effect": "Deny",
      "Action": "iam:*Report",
      "Resource": "*"
    }
  ]
}
```

Walk three requests through the rules (the page names the last two):

- **`iam:ListUsers`** matches `AllowGetList` and not `DenyReports`. Allowed.
- **`iam:CreatePolicy`** matches no statement. Nothing denies it, but nothing allows it either: an implicit deny.
- **`iam:GetOrganizationsAccessReport`** matches both: `Get*` allows it and `*Report` denies it. The explicit Deny wins. The page adds that another policy granting access to reports wouldn't help: "report-related requests are still denied because of this explicit deny."

A second example, from the boundaries page, shows a ceiling with nothing under it. A user named Shirley has a permissions boundary that allows `s3:*`, `cloudwatch:*` and `ec2:*`, and a permissions policy that allows only `iam:CreateUser`. The two never overlap. The page's conclusion: "Given these two policies, Shirley does not have permission to perform any operations in AWS."

> [!IMPORTANT]
> Permissions boundaries, SCPs and session policies never grant anything. A request still needs an Allow from an identity-based or resource-based policy, and no explicit Deny anywhere.

## What to Take Away

```text
- Every request starts implicitly denied; an Allow is needed to open it.
- One matching explicit Deny, in any policy that applies, ends the evaluation with Deny.
- Same account: identity policy OR resource policy can allow (with exceptions such as role trust policies).
- Boundaries, SCPs and session policies are ceilings; they never grant.
- SCPs limit a member account's root user too, but not the management account.
- Across accounts, the trusted and the trusting account must both allow the request.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic includes an organization-wide guardrail, and the [Firewalls, IDS/IPS and VPNs](https://quiz.cswithvarun.com/#/cyber-security/firewalls-ids-vpn) topic shows implicit deny in another setting.

**Next in this series:** [*AWS IAM 101: Roles and Temporary Credentials*](/blog/2026/12/08/aws-iam-101-roles-temporary-credentials/), on how a role is assumed and where its short-lived credentials come from.
