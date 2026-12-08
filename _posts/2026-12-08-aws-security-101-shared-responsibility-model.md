---
layout: post
title: "AWS Cloud Security 101: The Shared Responsibility Model"
date: 2026-12-08 12:56:00 +0530
tags: [AWS, AWS Cloud Security 101, Cloud Security, Shared Responsibility, Fundamentals]
description: "What AWS secures and what you secure: 'security of the cloud' versus 'security in the cloud', why the split moves depending on whether you run a virtual server or use a managed service, and which controls are inherited, shared or yours alone."
excerpt: "What AWS secures and what you secure: 'security of the cloud' versus 'security in the cloud', why the split moves depending on whether you run a virtual server or use a managed service, and which controls are inherited, shared or yours alone."
series: aws-security-101
---

*This is the first post in AWS Cloud Security 101, a five-part series for students and developers who are new to securing an AWS account. It starts with who is responsible for what; later posts cover protecting the account, network controls, protecting data, and logging. Identities, policies and roles have their own series, [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/).*

Moving a workload to AWS does not hand its security to AWS. It splits the work. Some of it AWS does for every customer, some of it only the customer can do, and the line between the two moves depending on which services are used.

AWS calls this split the shared responsibility model. This post explains the two halves, shows where the line falls for a virtual server and for a managed storage service, and ends with the three kinds of control the model produces. The rest of the series is about the customer's half.

## Two Halves: "Of" the Cloud and "In" the Cloud

AWS describes its side on its [Shared Responsibility Model](https://aws.amazon.com/compliance/shared-responsibility-model/) page: "AWS is responsible for protecting the infrastructure that runs all of the services offered in the AWS Cloud." The Well-Architected Security Pillar's page on [shared responsibility](https://docs.aws.amazon.com/wellarchitected/latest/security-pillar/shared-responsibility.html) repeats the sentence and says what that infrastructure is: it "is composed of the hardware, software, networking, and facilities that run AWS Cloud services."

The customer's side is defined differently. It is not a fixed list: "Customer responsibility will be determined by the AWS Cloud services that a customer selects."

AWS gives the two halves short names. The split "is commonly referred to as Security 'of' the Cloud versus Security 'in' the Cloud." AWS secures the cloud itself. Whatever a customer builds, stores or configures inside it is the customer's to secure.

A common misreading is that AWS is responsible for securing the customer's data. It isn't. AWS protects the infrastructure the services run on. What is put in the cloud, and how access to it is configured, belongs to the customer. Even for managed services, where AWS runs much more of the stack, the same page says customers "are responsible for managing their data (including encryption options), classifying their assets, and using IAM tools to apply the appropriate permissions."

(The Security Pillar pages now carry a banner saying the whitepaper "is for historical reference only", with current guidance in the [Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html). The shared responsibility text quoted here is still the clearest statement of the model, and the aws.amazon.com page carries the same core sentences.)

## Where the Line Falls: A Virtual Server

Amazon EC2 provides virtual servers, called instances. The Security Pillar uses it as the example of a service where the customer does the most: EC2 "is categorized as Infrastructure as a Service (IaaS) and, as such, requires the customer to perform all of the necessary security configuration and management tasks."

It then lists what that means. Customers that run an EC2 instance "are responsible for management of the guest operating system (including updates and security patches), any application software or utilities installed by the customer on the instances, and the configuration of the AWS-provided firewall (called a security group) on each instance."

On the other side of the line, AWS "operates, manages, and controls the components from the host operating system and virtualization layer down to the physical security of the facilities in which the service operates."

So for one instance the split runs through the virtualization layer:

- **AWS:** the buildings, the physical servers, the network between them, the host operating system and the virtualization layer.
- **Customer:** the operating system inside the instance and its patches, every program installed on it, and the security group rules that decide what traffic reaches it.

An unpatched operating system on an instance is therefore the customer's problem, not AWS's. So is a security group that lets the whole internet reach a database port. Security groups are the subject of post 3.

## Where the Line Falls: A Managed Service

Amazon S3 stores objects (files) in buckets, and the customer never sees a server. The Security Pillar describes what changes: "For abstracted services, such as Amazon S3 and Amazon DynamoDB, AWS operates the infrastructure layer, the operating system, and platforms, and customers access the endpoints to store and retrieve data."

The operating system and the platform have moved to AWS's side of the line. There is nothing for the customer to patch. But the sentence quoted earlier still applies: the customer manages the data, its encryption options, its classification, and the permissions that decide who can reach it.

A common misreading is that with managed services, security is AWS's job. A managed service moves the operating system and platform to AWS's side of the line. Data, access settings and encryption choices stay on the customer's. An S3 bucket can still be opened to the world by its owner's own settings, which is the subject of post 4.

The aws.amazon.com page sums up why the line moves: "Customer responsibility varies based on many factors, including the AWS services and Regions they choose". The same account can hold services where the customer patches an operating system and services where there is no operating system in sight. Each service's documentation describes its own split; this series uses EC2 and S3 because they sit near the two ends.

## Inherited, Shared and Customer-Specific Controls

The Security Pillar extends the model to IT controls, the measures an auditor would check. It sorts them into three groups.

**Inherited controls** are "Controls that a customer fully inherits from AWS." Its example is "Physical and environmental controls". The physical security of the data centers is AWS's to run, and every customer inherits it.

**Shared controls** "apply to both the infrastructure layer and customer layers, but in separate contexts or perspectives." The page gives three examples:

- **Patch management:** "AWS is responsible for patching and fixing flaws within the infrastructure, but customers are responsible for patching their guest operating system and applications."
- **Configuration management:** "AWS maintains the configuration of its infrastructure devices, but customers are responsible for configuring their own guest operating systems, databases, and applications."
- **Awareness and training:** "AWS trains AWS employees, but customers must train their own employees."

The word "shared" does not mean either side can skip its part. AWS patching its hosts does nothing for an outdated web server running inside an instance. (For managed services, the page goes on to describe how patching is divided service by service. That detail varies by service, so the short version is enough here: patching is a shared control.)

**Customer-specific controls** are "Controls that are solely the responsibility of the customer based on the application they are deploying within AWS services." The page's example is "Service and Communications Protection or Zone Security, which might require a customer to route or zone data within specific security environments." How an application's data should be separated depends on the application, so it is the customer's to decide.

## Example: One Website, Both Halves

Take a small website: one EC2 instance runs the web server, and visitors' uploads are stored in an S3 bucket. Walking it through the model, using the Security Pillar's categories:

```text
AWS (security OF the cloud)
- Data centers, physical security, power and cooling
- The physical servers and the network between them
- The host operating system and the virtualization layer
- The infrastructure that runs S3

Customer, for the EC2 instance (security IN the cloud)
- Patching the guest operating system
- The web server software and its configuration
- The security group rules that decide who can connect

Customer, for the S3 bucket (security IN the cloud)
- Who may read and write the bucket (its permissions)
- Which encryption option the data uses
- Classifying the data: is any of it sensitive?
```

Notice what is on the customer's list for S3 even though there is no server to manage: permissions, encryption choices and knowing what the data is. Notice too what is missing from the customer's lists: nothing about locks, hardware or hypervisors. That is the work the model takes off the customer's hands.

> [!NOTE]
> The model describes who is responsible, not who is to blame. If a bucket is exposed because its permissions allow anyone to read it, the infrastructure did exactly what it was configured to do. The configuration was the customer's.

## What the Rest of the Series Covers

Each of the next four posts takes one part of the customer's half:

- **Post 2, the account:** the root user, MFA for every person who signs in, and organization-wide guardrails.
- **Post 3, the network:** VPCs, subnets, security groups and network ACLs, the controls behind "the configuration of the AWS-provided firewall".
- **Post 4, the data:** encryption at rest and in transit, and the settings that decide who can read a bucket.
- **Post 5, visibility:** the logs that show who did what, and services that watch them.

Permissions themselves, meaning IAM users, roles and policies, are the subject of the separate series [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/). This series points there whenever a control depends on them.

## What to Take Away

```text
- AWS secures the cloud: hardware, software, networking and facilities.
- The customer secures what is in the cloud: data, configuration, access.
- The customer's share depends on the services chosen.
- EC2: the customer patches the guest OS and configures security groups.
- S3: AWS runs the OS and platform; data, encryption choices and
  permissions stay with the customer.
- Controls are inherited (physical), shared (patching, configuration,
  training) or customer-specific.
```

**Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic opens with questions on shared responsibility across different kinds of cloud service.

**Next in this series:** [*AWS Cloud Security 101: Protecting the Account*](/blog/2026/12/08/aws-security-101-protecting-the-account/), on the root user, MFA and the first things to secure in a new account.
