---
layout: post
title: "AWS IAM 101: Users, Groups, Roles and the Root User"
date: 2026-12-08 12:06:00 +0530
tags: [AWS, AWS IAM 101, IAM, Cloud Security, Fundamentals]
description: "Who can act in an AWS account: the root user and the few tasks only it can do, IAM users and their long-term credentials, groups as a way to share permissions, and roles that hand out temporary credentials. Plus what 'principal' means and why a group isn't one."
excerpt: "Who can act in an AWS account: the root user and the few tasks only it can do, IAM users and their long-term credentials, groups as a way to share permissions, and roles that hand out temporary credentials. Plus what 'principal' means and why a group isn't one."
series: aws-iam-101
---

*This is the first post in AWS IAM 101, a five-part series for students and developers who are new to AWS Identity and Access Management (IAM). It starts with who can act in an account; later posts cover reading a policy, how AWS decides to allow or deny a request, roles and temporary credentials, and least privilege.*

Every request to AWS, whether it comes from the console, the command line or code running on a server, is made by someone or something. Before AWS can decide whether to allow it, it has to know who that is.

IAM gives an account a small set of identity types for that job: the root user, IAM users, groups and roles. They look alike in the console, but they behave very differently. This post sets out what each one is, which of them can actually make a request, and the words AWS uses for the difference.

## The Root User: Complete Access, Rarely Used

Every AWS account starts with one identity. The IAM User Guide's page on the [AWS account root user](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html) describes it as "a single sign-in identity that has complete access to all AWS services and resources in the account". It signs in with "The email address and password that you used to create your AWS account".

Because it can do everything, AWS's advice is to keep it out of daily work: "We strongly recommend that you don't use the root user for your everyday tasks". A few jobs do need it. The same page keeps a list of [tasks that require root user credentials](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_root-user.html#root-user-tasks). For a standalone account, they include changing the root user's email address and password, closing the account, and restoring IAM user permissions when "the only IAM administrator accidentally revokes their own permissions". The list has exceptions for accounts in an organization, so check it on the page rather than learning it by heart.

Two habits protect the root user, both from AWS's [root user best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html). First, it should have no access keys: "We strongly recommend that you do not create access keys for your root user". Second, AWS recommends multi-factor authentication (MFA) on the root user, and on every human sign-in; post 5 comes back to MFA.

The root user is for the handful of tasks only it can do. Day-to-day administration belongs to a separate administrative identity. The best-practices page puts it directly: "Instead of accessing the root user, create an administrative user for everyday tasks."

That administrative identity is not a second root user. As the [IAM users](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users.html) page says, "An IAM user with administrator permissions is not the same thing as the AWS account root user." An administrator user is still an IAM user: its policies can be changed or removed, and it cannot do the root-only tasks.

## IAM Users: An Identity With Long-Term Credentials

The same page defines the next identity type: "An IAM user is an entity that you create in your AWS account. The IAM user represents the human user or workload who uses the IAM user to interact with AWS resources. An IAM user consists of a name and credentials."

Those credentials are long-term: they belong to the user, not to a single session. The two common kinds are a console password "that the IAM user can type to sign in to interactive sessions", and access keys, "Used to make programmatic calls to AWS".

Three facts from that page are worth knowing early:

- A new user can do nothing: "By default, a new IAM user has no permissions to do anything." Everything it can do comes from policies, the subject of post 2.
- A user lives in one account: "Each IAM user is associated with one and only one AWS account."
- AWS no longer steers people toward IAM users. Its best practices "recommend that you require human users to use federation with an identity provider to access AWS using temporary credentials instead of using IAM users with long-term credentials." Post 4 explains temporary credentials.

## Groups: Sharing Permissions, Not an Identity That Acts

Giving ten developers the same permissions one user at a time is slow and easy to get wrong. [IAM user groups](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_groups.html) solve that: "An IAM user group is a collection of IAM users." A policy attached to the group reaches everyone in it: "You can attach an identity-based policy to a user group so that all of the users in the user group receive the policy's permissions."

Groups are deliberately simple. "User groups can't be nested; they can contain only users, not other IAM groups." It follows that a role cannot be put in a group either, since groups hold only users. And no group includes everyone automatically: "There is no default user group that automatically includes all users in the AWS account."

The most important point about groups is what they are not. A group never signs in and never makes a request. So it can't be named as the principal of a resource-based policy, such as an S3 bucket policy, to give its members access. The groups page explains why: "You cannot identify a user group as a Principal in a policy (such as a resource-based policy) because groups relate to permissions, not authentication, and principals are authenticated IAM entities." To grant access in a bucket policy, name the users or a role instead.

## Roles: An Identity Anyone Allowed Can Assume

The fourth type is the role. The [IAM roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html) page defines it: "An IAM role is an IAM identity that you can create in your account that has specific permissions." Unlike a user, "instead of being uniquely associated with one person, a role is intended to be assumable by anyone who needs it."

The bigger difference is in the credentials. A role has no password and no access keys of its own. In AWS's words, "a role does not have standard long-term credentials such as a password or access keys associated with it. Instead, when you assume a role, it provides you with temporary security credentials for your role session." Those credentials expire.

The same page lists who can assume a role: an IAM user in the same account or another account, a role in the same account, an AWS service such as Amazon EC2 or AWS Lambda, and "An external user authenticated by an external identity provider (IdP)". Post 4 covers how assuming a role works and what controls who may do it.

## Identities and Principals: The Words AWS Uses

AWS uses three overlapping words for these types, and the [IAM Identities](https://docs.aws.amazon.com/IAM/latest/UserGuide/id.html) page defines two of them:

- **Identity** covers all three IAM types: "IAM identities include IAM users, IAM groups, and IAM roles."
- **Entity** is narrower: "An IAM entity is a type of identity that represents a human user or programmatic workload that can be authenticated and then authorized to perform actions in AWS accounts. IAM entities include IAM users and IAM roles."

The third word is the one policies use. The IAM roles page defines it: "Principals are entities in AWS that can perform actions and access resources. A principal can be an AWS account root user, an IAM user, or a role."

| Type | IAM identity | Entity | Can be a principal |
| --- | --- | --- | --- |
| Root user | – | – | yes |
| IAM user | yes | yes | yes |
| IAM group | yes | no | no |
| IAM role | yes | yes | yes |

The root user sits outside the first two words: the IAM Identities page calls it "an AWS account principal". And a group is an identity, but not an entity and not a principal. It is where policies attach, not who acts.

## Where Human Access Is Headed: IAM Identity Center

For people, AWS points beyond IAM users. Its [security best practices in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html) say: "For centralized access management, we recommend that you use AWS IAM Identity Center (IAM Identity Center) to manage access to your accounts and permissions within those accounts." IAM Identity Center is a separate service with its own setup, outside this series. What matters here is that it is built on roles: the IAM Identities page notes that "IAM Identity Center permission sets automatically create the IAM roles needed to provide access to resources." People who sign in through it end up using a role and its temporary credentials, the subject of post 4.

## Example: The ARN of Each Identity

Every IAM identity has an Amazon Resource Name (ARN), a string that names it in policies. The [IAM identifiers](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html) page shows their shape, with its own example account `123456789012`:

```text
arn:aws:iam::123456789012:root               the account
arn:aws:iam::123456789012:user/John          an IAM user
arn:aws:iam::123456789012:group/Developers   an IAM group
arn:aws:iam::123456789012:role/S3Access      an IAM role
```

The first line names the account itself; the page says of it, "Although this is not an IAM resource, you should be familiar with the format". The other three are IAM resources.

Two things stand out. The group has an ARN like the user and the role, yet it still can't be a principal: having an ARN doesn't make something able to sign in. And there is an empty field between `iam:` and the account ID. That is where a Region would go; post 2 explains why IAM leaves it blank.

> [!IMPORTANT]
> The root user is for the few tasks only it can do; daily administration belongs to a separate administrative identity. An IAM user with administrator permissions is still an IAM user, not the root user.

## What to Take Away

```text
- The root user has complete access; keep it for root-only tasks, with no access keys and with MFA.
- An IAM user has long-term credentials and, by default, no permissions.
- A group shares policies among users. It never acts, so it is never a principal.
- A role has no password or keys of its own; assuming it gives temporary credentials.
- Principals (who can make a request): the root user, IAM users and roles.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on handling the root account, and [Identity and access management](https://quiz.cswithvarun.com/#/cyber-security/identity-access) covers groups and roles in general. The free [Security fundamentals](https://quiz.cswithvarun.com/#/cyber-security/security-fundamentals) topic covers least privilege as a principle.

**Next in this series:** [*AWS IAM 101: Reading a Policy*](/blog/2026/12/08/aws-iam-101-reading-a-policy/), on the JSON documents that give these identities their permissions, line by line.
