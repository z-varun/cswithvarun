---
layout: post
title: "AWS Cloud Security 101: Protecting Data at Rest and in Transit"
date: 2026-12-08 13:26:00 +0530
tags: [AWS, AWS Cloud Security 101, Cloud Security, Amazon S3, Encryption]
description: "Encryption at rest and in transit on AWS, what AWS KMS is, how S3 encrypts new objects by default, and why the settings that decide who can read a bucket (Block Public Access and bucket policies) matter more than encryption when a bucket is exposed."
excerpt: "Encryption at rest and in transit on AWS, what AWS KMS is, how S3 encrypts new objects by default, and why the settings that decide who can read a bucket (Block Public Access and bucket policies) matter more than encryption when a bucket is exposed."
series: aws-security-101
---

*Previously in this series: [AWS Cloud Security 101: VPCs, Security Groups and Network ACLs](/blog/2026/12/08/aws-security-101-vpc-security-groups-nacls/), on the network filters that decide which traffic reaches a server.*

Post 1 left the customer responsible for "managing their data (including encryption options)" even on a managed service such as Amazon S3. This post looks at what that means in practice, using S3 as the example throughout.

It covers the two places data needs protecting, at rest and in transit, what S3 does by default, and what AWS KMS is. Then it turns to the settings that decide who can read a bucket at all, and why those settings, not encryption, are what keeps a bucket from being public.

## At Rest and in Transit

The S3 User Guide's page on [protecting data with encryption](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingEncryption.html) names the two states: "Data protection refers to protecting data while it's in transit (as it travels to and from Amazon S3) and at rest (while it is stored on disks in Amazon S3 data centers)."

For data at rest, the page describes two approaches:

- **Server-side encryption:** "Amazon S3 encrypts your objects before saving them on disks in AWS data centers and then decrypts the objects when you download them."
- **Client-side encryption:** "You encrypt your data client-side and upload the encrypted data to Amazon S3. In this case, you manage the encryption process, encryption keys, and related tools."

The difference is who holds the keys and does the work. With server-side encryption, S3 does the work, holds the keys (except with customer-provided keys, which the customer supplies) and hands back readable data to any request it allows. With client-side encryption, S3 only ever sees encrypted bytes, and the customer carries the job of managing keys.

For data in transit, the page on [protecting data in transit](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingEncryptionInTransit.html) explains: "HTTP transmits data in plain text, while HTTPS adds a security layer by encrypting data using Transport Layer Security (TLS)." It also notes that S3 still accepts plain HTTP: "While HTTP traffic is accepted, most implementations use encryption in transit with HTTPS and TLS to protect data as it travels between clients and Amazon S3." Requiring HTTPS is therefore a choice the bucket owner makes; the example at the end of this post shows how. What TLS protects, and what it doesn't, is covered in [Networking 101: HTTP and HTTPS, What a Request Carries](/blog/2026/12/08/networking-101-http-and-https/).

## S3 Encrypts New Objects by Default

S3 encrypts new objects without being asked. The page on [configuring default encryption](https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html) says: "Amazon S3 buckets have bucket encryption enabled by default, and new objects are automatically encrypted by using server-side encryption with Amazon S3 managed keys (SSE-S3)."

SSE-S3 is the default, not the only option. The encryption page also names server-side encryption with AWS KMS keys (SSE-KMS), dual-layer server-side encryption with AWS KMS keys (DSSE-KMS), and server-side encryption with customer-provided keys (SSE-C). The default encryption page explains when to look beyond the default: "If you need more control over your encryption keys, such as managing key rotation and access policy grants, you can elect to use" SSE-KMS or DSSE-KMS.

It is easy to overstate what the default covers. "Every object in S3 is encrypted" goes too far. New objects are encrypted at rest by default, but changing a bucket's default encryption doesn't re-encrypt objects that were already there. The default encryption page says so directly: "There is no change to the encryption of the objects that existed in the bucket before default encryption was enabled." And server-side encryption covers the object's contents, not everything about it. The [SSE-S3 page](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingServerSideEncryption.html) notes: "Server-side encryption encrypts only the object data, not the object metadata."

## What AWS KMS Is

Encryption is only as strong as the protection of its keys. That is the job of AWS KMS. The KMS Developer Guide's [overview](https://docs.aws.amazon.com/kms/latest/developerguide/overview.html) defines it: "AWS Key Management Service (AWS KMS) is an AWS managed service that makes it easy for you to create and control the keys used to encrypt and sign your data."

Its central property is that the keys stay inside it. Under "Why use AWS KMS?", the page says: "KMS keys are created, managed, used, and deleted entirely within AWS KMS. They never leave the service unencrypted." The same section adds: "To use or manage your KMS keys, you call AWS KMS."

Access to each key is controlled by policy: "you can create and manage key policies in AWS KMS, ensuring that only trusted users have access to KMS keys."

The guide goes much further, into key types, rotation and how keys protect other keys. For this series it is enough to know what KMS is for, and that the SSE-KMS and DSSE-KMS options above use it.

## Who Can Read a Bucket: Policies and Block Public Access

Encryption decides how data is stored. A separate set of settings decides who may read it.

The first is the bucket policy. The page on [bucket policies](https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-policies.html) defines it: "A bucket policy is a resource-based policy that you can use to grant access permissions to your Amazon S3 bucket and the objects in it." Its language is IAM's: "Bucket policies use JSON-based AWS Identity and Access Management (IAM) policy language." How to read such a policy, and how AWS combines it with others, is the subject of [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/).

The second is S3 Block Public Access. The page on [blocking public access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html) explains how it fits with policies: "By default, new buckets, access points, and objects don't allow public access. However, users can modify bucket policies, access point policies, or object permissions to allow public access. S3 Block Public Access settings override these policies and permissions so that you can limit public access to these resources."

The settings can be applied to a whole account or to individual buckets and access points. When levels disagree, the stricter wins: "Amazon S3 applies the most restrictive combination of the access point, bucket, and account settings."

AWS's recommendation is in the page's "Important" box: "we recommend that you turn on all four settings for block public access for your account."

One detail matters when someone turns a setting off. Block Public Access works over policies and ACLs; it doesn't edit them. The page says: "Block public access settings don't alter existing policies or ACLs. Therefore, removing a block public access setting causes a bucket or object with a public policy or ACL to again be publicly accessible." A public policy hidden by Block Public Access is still there, waiting.

## Why Encryption at Rest Doesn't Stop a Public Bucket

It is tempting to think that an encrypted bucket is safe even if its permissions are wrong. Two of the AWS sentences already quoted show why it isn't.

First, server-side encryption is transparent to anyone S3 lets in. S3 "decrypts the objects when you download them". A request that the bucket's permissions allow gets the plaintext back.

Second, whether a bucket is public is decided by permissions, not by encryption. The Block Public Access page says: "Public access is granted to buckets and objects through access control lists (ACLs), access point policies, bucket policies, or all."

Put together, encryption at rest protects the stored bytes. It doesn't decide who may read them: if a bucket policy lets anyone read an object, S3 decrypts it for them. Public exposure is prevented by permissions and Block Public Access. (No single AWS page states this conclusion in one sentence. It follows from the two statements above.)

> [!IMPORTANT]
> Default encryption is not an access control. A bucket can be encrypted and public at the same time. Check its policy and its Block Public Access settings.

## Example: Four Settings and One Policy

The four Block Public Access settings, as the page describes them:

- **`BlockPublicAcls`:** `PutBucketAcl` and `PutObjectAcl` calls fail "if the specified access control list (ACL) is public".
- **`IgnorePublicAcls`:** "causes Amazon S3 to ignore all public ACLs on a bucket and any objects that it contains."
- **`BlockPublicPolicy`:** causes S3 "to reject calls to `PutBucketPolicy` if the specified bucket policy allows public access."
- **`RestrictPublicBuckets`:** "restricts access to an access point or bucket with a public policy to only AWS service principals and authorized users within the bucket owner's account and access point owner's account."

Two of them deal with ACLs and two with policies. Two stop new public grants from being made, and two neutralize public grants that already exist.

The second example requires HTTPS. The in-transit page gives a bucket policy that refuses any request not sent over TLS. Here it is, using the page's placeholder bucket name:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "RestrictToTLSRequestsOnly",
      "Action": "s3:*",
      "Effect": "Deny",
      "Resource": [
        "arn:aws:s3:::amzn-s3-demo-bucket1",
        "arn:aws:s3:::amzn-s3-demo-bucket1/*"
      ],
      "Condition": {
        "Bool": { "aws:SecureTransport": "false" }
      },
      "Principal": "*"
    }
  ]
}
```

Read in plain words: for anyone (`"Principal": "*"`), deny every S3 action (`"s3:*"`) on the bucket and every object in it, whenever the request did not arrive over a secure connection (`aws:SecureTransport` is `false`). It grants nothing; it only takes away. Combined with whatever policies allow access, the result is that the same access works over HTTPS and fails over HTTP.

## What to Take Away

```text
- Data needs protecting in transit (TLS) and at rest (encryption).
- Server-side: S3 encrypts and decrypts. Client-side: the customer
  encrypts and manages the keys.
- S3 encrypts new objects by default (SSE-S3); existing objects are
  not re-encrypted when the default changes; metadata is not covered.
- AWS KMS creates and controls keys that never leave it unencrypted.
- Who can read a bucket is decided by policies and ACLs, with Block
  Public Access overriding public grants.
- Encryption at rest does not stop a public bucket; permissions do.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on public buckets and on managing encryption keys, and the [Cryptography](https://quiz.cswithvarun.com/#/cyber-security/cryptography) topic covers encryption itself.

**Next in this series:** [*AWS Cloud Security 101: Logging and Detection*](/blog/2026/12/08/aws-security-101-logging-and-detection/), the last post, on how to see what happened in an account.
