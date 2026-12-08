---
layout: post
title: "AWS IAM 101: Reading a Policy"
date: 2026-12-08 12:16:00 +0530
tags: [AWS, AWS IAM 101, IAM, IAM Policies, Cloud Security]
description: "How to read an IAM policy line by line: Version, Statement, Effect, Action, Resource, Condition and Principal; how ARNs name things; the difference between identity-based and resource-based policies; and AWS managed, customer managed and inline policies."
excerpt: "How to read an IAM policy line by line: Version, Statement, Effect, Action, Resource, Condition and Principal; how ARNs name things; the difference between identity-based and resource-based policies; and AWS managed, customer managed and inline policies."
series: aws-iam-101
---

*Previously in this series: [AWS IAM 101: Users, Groups, Roles and the Root User](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/), on the identities that can act in an AWS account.*

Post 1 ended with identities that, on their own, can do nothing: a new IAM user has no permissions, and a role is only as useful as what it is allowed to do. Permissions come from policies.

A policy is a short JSON document, and once its handful of elements are familiar, most policies can be read in a minute. This post goes through those elements one at a time, explains the ARNs that name things inside them, and ends with the two ways of sorting policies: by what they are attached to, and by who manages them.

## A Policy Is a JSON Document of Statements

The IAM User Guide's page on [policies and permissions](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html) defines the term: "A policy is an object in AWS that, when associated with an identity or resource, defines their permissions." And "Most policies are stored in AWS as JSON documents."

A policy document has "Optional policy-wide information at the top of the document" and then "One or more individual statements". Each statement is a separate rule, and they don't depend on each other: "If a policy includes multiple statements, AWS applies a logical OR across the statements when evaluating them."

The [Statement](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_statement.html) element holds them: "This element is required. The Statement element can contain a single statement or an array of individual statements."

## Version: The Language, Not the Date You Wrote It

The first line of almost every policy is `"Version": "2012-10-17"`. It looks like a date stamp, but it isn't. The [Version](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_version.html) element "specifies the language syntax rules that are to be used to process a policy."

`2012-10-17` is the current version of the policy language, and AWS says "you should always include a Version element and set it to 2012-10-17. Otherwise, you cannot use features such as policy variables". The older value, `2008-10-17`, is not for new policies; under it, "variables such as ${aws:username} aren't recognized as variables and are instead treated as literal strings".

So `Version` names the version of the policy language. It stays `2012-10-17` whenever the policy was written, and it doesn't change when the policy is edited. The same page notes that it "is different from a policy version", which is the new version IAM creates when a customer managed policy is changed.

## Effect, Action and Resource: Who May Do What to Which Thing

Three elements carry most of a statement's meaning.

**Effect** is either `Allow` or `Deny`. The [Effect](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_effect.html) page: "The Effect element is required … Valid values for Effect are Allow and Deny. The Effect value is case sensitive." It also states the starting point: "By default, access to resources is denied." Post 3 builds on that sentence.

**Action** names the API operations. The [Action](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_action.html) page: "You specify a value using a service namespace as an action prefix (iam, ec2, sqs, sns, s3, etc.) followed by the name of the action". Examples are `s3:GetObject` and `iam:ChangePassword`. Unlike Effect, actions ignore case: "The prefix and the action name are case insensitive." Wildcards are allowed: `"Action": "s3:*"` "applies to all S3 actions", and `iam:*AccessKey*` matches every IAM action with "AccessKey" in its name.

**Resource** names the things the actions apply to. The [Resource](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_resource.html) page: "The Resource element in an IAM policy statement defines the object or objects that the statement applies to." And "You specify a resource using an Amazon Resource Name (ARN)."

Every statement needs an Action ("Statements must include either an Action or NotAction element"). In an identity-based policy it also needs a Resource ("Statements must include either a Resource or a NotResource element"); in a resource-based policy, the policies page says, "it depends on the resource you're using as to whether this element is required or not." `NotAction` and `NotResource` exist too; they are outside this series.

Action and Resource narrow a statement independently. `"Resource": "*"` means every resource the listed actions can apply to, however specific the actions are: `s3:GetObject` on `"*"` allows reading objects in every bucket in the account, not just one, unless something else denies it (post 3). The narrower form names the bucket, and the Resource page shows how: `arn:aws:s3:::amzn-s3-demo-bucket/*` "refers to all items within a specific Amazon S3 bucket".

Two qualifications keep this in proportion. An identity-based policy's `*` stops at the account's edge: the policies page notes that "policies don't grant access to resources in other accounts". And `*` is sometimes the only choice: "Some AWS services do not allow you to specify actions for individual resources. In these cases … you use the wildcard character (*) in the Resource element." Not every `"Resource": "*"` is a mistake, but each one is worth a second look.

## ARNs: How a Policy Names Things

An ARN follows one pattern, set out on [Identify AWS resources with Amazon Resource Names (ARNs)](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference-arns.html):

```text
arn:partition:service:region:account-id:resource-id
arn:partition:service:region:account-id:resource-type/resource-id
arn:partition:service:region:account-id:resource-type:resource-id
```

- **partition**: "A partition is a group of AWS Regions". The standard Regions use `aws`.
- **service**: "The service namespace that identifies the AWS product", such as `s3` or `iam`.
- **region**: the Region the resource is in.
- **account-id**: "The ID of the AWS account that owns the resource, without the hyphens".
- the resource, sometimes with a type in front.

Some fields are often empty: "Be aware that the ARNs for some resources omit the Region, the account ID, or both the Region and the account ID." Two examples from AWS's documentation:

```text
arn:aws:s3:::amzn-s3-demo-bucket          an S3 bucket: no Region, no account
arn:aws:iam::123456789012:user/John       an IAM user: no Region
```

The IAM user's Region is blank for a reason given on the [IAM identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html) page: "The Region portion of the ARN is blank because IAM resources are global." IAM users, groups, roles and policies belong to the account, not to a Region, and the [Principal](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_principal.html) page draws the practical conclusion: "IAM resources are global and therefore the same role can be used in any Region." There is no need to create the same role in each Region.

One more thing about ARNs: they are names, not passwords. The ARN page says "they are not considered secret, sensitive, or confidential information."

## Condition: Only When

The optional [Condition](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition.html) element adds "conditions for when a policy is in effect." Its shape is an operator, then a key, then a value:

```json
"Condition": {
  "condition-operator": { "condition-key": "condition-value" }
}
```

Keys that apply across AWS start with `aws:`: "Global condition context keys have the aws: prefix. Service-specific context keys have the service's prefix."

A statement with a condition applies only when the condition holds. From the policies page: "When a policy statement contains a Condition element, the statement is only in effect when the Condition element evaluates to true." And if the request doesn't carry the key at all, the Condition page is clear: "A context key that is not present in the request is considered a mismatch." (The page notes exceptions with some operators.) How several keys and values combine is shown on the Condition page; post 5 uses conditions in practice.

## Principal: Only in Resource-Based Policies

Identity-based policies never have a `Principal` element. The Principal page explains: "Use the Principal element in a resource-based JSON policy to specify the principal that is allowed or denied access to a resource." And "You cannot use the Principal element in an identity-based policy." In those, "the principal is implicitly the identity where the policy is attached."

When a resource-based policy names a whole account, it trusts the whole account: "This delegates authority to the account. When you allow access to a different account, an administrator in that account must then grant access to an identity (IAM user or role) in that account." This holds whether the account is written as its ID or as `arn:aws:iam::111122223333:root`. Despite the `:root` in the ARN, "Using the account ARN in the Principal element does not limit permissions to only the root user of the account." That account's own policies then decide which of its users and roles may use the access.

At the far end is `"Principal": "*"`. The page warns that "using a wildcard (*) with an Allow effect grants access to all users, including anonymous users (public access)."

## Identity-Based and Resource-Based Policies

The policies page sorts the common types by what they attach to:

- **Identity-based policies** attach "to IAM identities (users, groups to which users belong, or roles). Identity-based policies grant permissions to an identity."
- **Resource-based policies** attach to resources: "The most common examples of resource-based policies are Amazon S3 bucket policies and IAM role trust policies. Resource-based policies grant permissions to the principal that is specified in the policy."

A role is both at once: "An IAM role is both an identity and a resource that supports resource-based policies." That is why a role has two kinds of policy, which post 4 takes apart. AWS supports several other policy types as well; three of them, permissions boundaries, service control policies and session policies, come up in post 3.

## Managed and Inline Policies

Identity-based policies are also sorted by who manages them. [Managed policies and inline policies](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_managed-vs-inline.html) describes three kinds:

- **AWS managed**: "a standalone policy that is created and administered by AWS". "You cannot change the permissions defined in AWS managed policies."
- **Customer managed**: written in the account, and "you can change and update them as often as you like".
- **Inline**: "a policy created for a single IAM identity (a user, user group, or role)". "They are deleted when you delete the identity." The page's advice: "If a policy could apply to more than one entity, it's better to use a managed policy."

An AWS managed policy is not frozen. AWS can update it, for example when a service adds actions, and "the update affects all principal entities (IAM users, IAM groups, and IAM roles) that the policy is attached to." Resource-based policies don't fit this sorting: "Resource-based policies are inline policies. There are no managed resource-based policies."

## Example: One Policy, Three Statements

The policies page prints this identity-based policy in its section "Multiple statements and multiple policies":

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "FirstStatement",
      "Effect": "Allow",
      "Action": ["iam:ChangePassword"],
      "Resource": "*"
    },
    {
      "Sid": "SecondStatement",
      "Effect": "Allow",
      "Action": "s3:ListAllMyBuckets",
      "Resource": "*"
    },
    {
      "Sid": "ThirdStatement",
      "Effect": "Allow",
      "Action": [
        "s3:List*",
        "s3:Get*"
      ],
      "Resource": [
        "arn:aws:s3:::amzn-s3-demo-bucket-confidential-data",
        "arn:aws:s3:::amzn-s3-demo-bucket-confidential-data/*"
      ],
      "Condition": {"Bool": {"aws:MultiFactorAuthPresent": "true"}}
    }
  ]
}
```

Reading it with the elements above:

- There is no `Principal`, so this is an identity-based policy. Whoever it is attached to is the principal.
- `FirstStatement` has `"Resource": "*"`, but the page explains that `ChangePassword` "affects only the password for the user who makes the request".
- `SecondStatement` lets the user list the buckets in their own account. Its `*` doesn't reach other accounts.
- `ThirdStatement` names two ARNs: the bucket itself, for actions on the bucket such as listing it, and `bucket/*`, for actions on the objects inside it. Its condition means it applies only when the user signed in with MFA.

For contrast, the same page's resource-based bucket policy allows `s3:*` on a bucket and its objects, with `"Principal": {"AWS": ["arn:aws:iam::111122223333:root"]}`. It trusts that whole account, and, as the page notes, "individual users in the account must still be granted permissions".

> [!TIP]
> Read a statement in a fixed order: Effect, then Action, then Resource, then Condition, and then ask where it is attached. A missing `Principal` means an identity-based policy.

## What to Take Away

```text
- A policy is JSON: a Version and one or more statements, combined with OR.
- Version names the policy language (2012-10-17), not the date the policy was written.
- Action and Resource narrow a statement independently; "Resource": "*" is all resources.
- IAM ARNs have no Region because IAM resources are global.
- Principal appears only in resource-based policies; naming an account trusts the whole account.
- AWS managed policies can be updated by AWS; inline policies are deleted with their identity.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic includes questions on spotting a problem in a policy statement.

**Next in this series:** [*AWS IAM 101: How AWS Decides to Allow or Deny a Request*](/blog/2026/12/08/aws-iam-101-how-aws-decides/), on how several policies combine into one answer.
