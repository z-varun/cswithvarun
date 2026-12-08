---
layout: post
title: "AWS Cloud Security 101: VPCs, Security Groups and Network ACLs"
date: 2026-12-08 13:16:00 +0530
tags: [AWS, AWS Cloud Security 101, Cloud Security, Amazon VPC, Network Security]
description: "How traffic is allowed or blocked inside AWS: what a VPC and a subnet are, what makes a subnet public, and the two filters every beginner meets, stateful security groups on resources and stateless network ACLs on subnets."
excerpt: "How traffic is allowed or blocked inside AWS: what a VPC and a subnet are, what makes a subnet public, and the two filters every beginner meets, stateful security groups on resources and stateless network ACLs on subnets."
series: aws-security-101
---

*Previously in this series: [AWS Cloud Security 101: Protecting the Account](/blog/2026/12/08/aws-security-101-protecting-the-account/), on the root user, MFA and guardrails across accounts.*

Post 1 listed "the configuration of the AWS-provided firewall (called a security group)" among the customer's jobs for every EC2 instance. This post explains what that firewall is, and the network around it.

It starts with the network itself, a VPC divided into subnets, and the one setting that makes a subnet public or private. Then it covers the two traffic filters every AWS beginner meets: security groups, which sit on resources, and network ACLs, which sit on subnets. The post assumes the basics of addresses and prefixes from [Networking 101: IP Addresses, Subnets and NAT](/blog/2026/12/08/networking-101-ip-addresses-subnets-nat/).

## A VPC and Its Subnets

A VPC is the network that AWS resources such as EC2 instances live in. The VPC User Guide's page on [infrastructure security](https://docs.aws.amazon.com/vpc/latest/userguide/infrastructure-security.html) defines it: "A virtual private cloud (VPC) is a virtual network in your own logically isolated area in the AWS Cloud."

A VPC is divided into subnets. From the page on [subnets](https://docs.aws.amazon.com/vpc/latest/userguide/configure-subnets.html): "A *subnet* is a range of IP addresses in your VPC." Each one lives in a single Availability Zone: "Each subnet must reside entirely within one Availability Zone and cannot span zones."

Every subnet also has a route table, which decides where traffic leaving it can go. The same page says: "Each subnet must be associated with a route table, which specifies the allowed routes for outbound traffic leaving the subnet." That route table turns out to matter more than anything else for security, as the next section shows.

## Public and Private Subnets Are About Routes

The subnets page is clear on what makes a subnet public or private: "The subnet type is determined by how you configure routing for your subnets." It lists the types:

- "**Public subnet** – The subnet has a direct route to an internet gateway."
- "**Private subnet** – The subnet does not have a direct route to an internet gateway. Resources in a private subnet require a NAT device to access the public internet."
- "**Isolated subnet** – The subnet has no routes to destinations outside its VPC."

An internet gateway is the VPC's connection to the internet.

Whether a resource gets a public IP address is a separate setting: "All subnets have a modifiable attribute that determines whether a network interface created in that subnet is assigned a public IPv4 address". The two are easy to confuse.

A common misreading is that a private subnet is one whose instances have no public IP addresses. What makes a subnet public or private is its route table: a public subnet has a direct route to an internet gateway, a private one doesn't. Whether instances get public addresses is a separate setting.

AWS's advice follows from this: "Use private subnets for your instances if they should not be accessed directly from the internet."

## The Default VPC

New accounts don't start empty. The page on [default VPCs](https://docs.aws.amazon.com/vpc/latest/userguide/default-vpc.html) says: "When you start using Amazon VPC, you have a default VPC in each AWS Region. A default VPC comes with a public subnet in each Availability Zone, an internet gateway, and settings to enable DNS resolution."

The [default VPC components](https://docs.aws.amazon.com/vpc/latest/userguide/default-vpc-components.html) page shows why those subnets count as public. When AWS creates the default VPC, it adds "a route to the main route table that points all traffic (`0.0.0.0/0`) to the internet gateway." The subnets page notes that "Every subnet that you create is automatically associated with the main route table for the VPC", and the default subnets share that table, so each has the direct route that defines a public subnet.

That is by design. AWS describes the default VPC as "suitable for getting started quickly and for launching public instances such as a blog or simple website."

A common misreading is that the default VPC is private by default. Its subnets are public: they route to an internet gateway. Whether an instance there can actually be reached still depends on its security group, the next section.

## Security Groups: Stateful, Allow-Only, on the Resource

The page on [security groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) defines them: "A *security group* controls the traffic that is allowed to reach and leave the resources that it is associated with." Its example: "after you associate a security group with an EC2 instance, it controls the inbound and outbound traffic for the instance."

Four properties define how they behave.

**Allow rules only.** From the page on [security group rules](https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html): "You can specify allow rules, but not deny rules." Anything no rule allows is not allowed.

**Closed inward, open outward, at first.** A new group "has no inbound rules. Therefore, no inbound traffic is allowed until you add inbound rules to the security group." And it "has an outbound rule that allows all outbound traffic from the resource."

**Stateful.** A security group remembers connections: "if you send a request from an instance, the response traffic for that request is allowed to reach the instance regardless of the inbound security group rules." Replies don't need their own rule.

**All rules count together.** The comparison table on the infrastructure security page says a security group "Evaluates all rules before deciding whether to allow traffic". There is no rule order to think about.

Where a security group applies matters. The comparison table gives its level of operation as "Instance level", and the EC2 guide's page on [elastic network interfaces](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/using-eni.html) lists "Security groups" among the attributes of a network interface, the virtual network card of an instance.

A common misreading is that security groups are firewalls on the subnet. A security group is associated with a resource, such as an instance (strictly, with its network interfaces), not with a subnet. Two instances in the same subnet can have different security groups.

Another common misreading is that a security group can block one IP address. It can't: it has allow rules only. To deny a specific range, use a network ACL.

## Network ACLs: Stateless, Numbered, on the Subnet

The second filter works at a different level. From the page on [network ACLs](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html): "A *network access control list (ACL)* allows or denies specific inbound or outbound traffic at the subnet level."

Its rules work differently from a security group's. The same page says: "Each rule can either allow or deny traffic. Each rule has a number". And "We evaluate the rules in order, starting with the lowest numbered rule, when deciding whether allow or deny traffic. If the traffic matches a rule, the rule is applied and we do not evaluate any additional rules."

Network ACLs are also stateless: "NACLs are *stateless*, which means that information about previously sent or received traffic is not saved. If, for example, you create a NACL rule to allow specific inbound traffic to a subnet, responses to that traffic are not automatically allowed."

Every subnet has one: "Each subnet in your VPC must be associated with a network ACL." Unless changed, that is the VPC's default network ACL, and the subnets page says "The default network ACL allows all inbound and outbound traffic." Every network ACL also ends with a catch-all. The page on [custom network ACLs](https://docs.aws.amazon.com/vpc/latest/userguide/custom-network-acl.html) explains that each one has inbound and outbound rules "whose rule number is an asterisk (\*). These rules ensure that if a packet doesn't match any of the other rules, it's denied."

Two common misreadings come from treating network ACLs like security groups:

- **"Network ACLs are stateful."** They are stateless: return traffic needs its own rule, usually for the client's ephemeral ports. The custom network ACLs page explains that "The client that initiates the request chooses the ephemeral port range" and that the range "varies depending on the client's operating system."
- **"The most specific rule wins."** For network ACLs, the lowest-numbered matching rule wins, and no later rule is looked at.

## Which to Use

AWS gives a clear order on the infrastructure security page: "Use security groups as the primary mechanism for controlling network access to your VPCs. When necessary, use network ACLs to provide stateless, coarse-grain network control."

It also says what network ACLs are good for: they "can be effective as a secondary control (for example, to deny a specific subset of traffic) or as high-level subnet guard rails."

The comparison table sums up the differences:

- **Level:** security group, "Instance level"; network ACL, "Subnet level".
- **Rule type:** security group, "Allow rules only"; network ACL, "Allow and deny rules".
- **Evaluation:** security group, "Evaluates all rules before deciding whether to allow traffic"; network ACL, "Evaluates rules in ascending order until a match for the traffic is found".
- **Return traffic:** security group, "Automatically allowed (stateful)"; network ACL, "Must be explicitly allowed (stateless)".

Neither filters everything. Both pages list traffic they don't filter, including "Amazon Domain Name Services (DNS)" and "Amazon EC2 instance metadata".

## Example: Two Security Groups and One Packet

A security group rule has a few parts, listed on the security group rules page: a **protocol** ("The most common protocols are 6 (TCP), 17 (UDP), and 1 (ICMP)"), a **port range**, a **source or destination**, and an optional **description**. The source can be an address range in CIDR notation, a prefix list ID, or another security group's ID.

That last option is what makes security groups convenient. The page's own example sets up a load balancer, web servers and database servers, with a rule for the database servers "to allow database requests from the web servers. The source is the security group for the web servers." In the same spirit, two groups for a small site:

```text
Web servers' group, inbound
  TCP  443  from 0.0.0.0/0                 HTTPS from anywhere

Database group, inbound
  TCP  (database port)  from <web servers' group ID>
```

No IP address of a web server appears anywhere. Any instance that joins the web servers' group can reach the database port. With no other inbound rules in the database group, other instances can't, even ones in the same subnet.

Now a network ACL, from the custom network ACLs page. Trimmed to the inbound IPv4 rules this example needs:

```text
Rule  Port  Source          Action
100   80    0.0.0.0/0       ALLOW   (HTTP)
110   443   0.0.0.0/0       ALLOW   (HTTPS)
120   22    192.0.2.0/24    ALLOW   (SSH)
*     all   0.0.0.0/0       DENY
```

The page walks one packet through its full table: "suppose there is IPv4 traffic destined for the HTTPS port (443). The packet doesn't match rule 100 or 105. It matches rule 110, which allows the traffic into the subnet." A second packet goes to port 139: "it wouldn't match any of the numbered rules, so the \* rule for IPv4 traffic ultimately denies the packet."

To block one misbehaving range here, a deny rule would have to sit at a lower number than the rule that allows it, for example a rule 90 that denies traffic from that range. A security group could not do the same.

> [!IMPORTANT]
> The page's full example also has inbound and outbound rules for ephemeral ports. Without them, the replies to allowed traffic would hit the `*` rule and be dropped, because a network ACL does not remember the request.

## What to Take Away

```text
- A subnet is public if its route table has a direct route to an
  internet gateway. Public IP addresses are a separate setting.
- The default VPC's subnets are public.
- Security groups: on resources, allow rules only, all rules
  considered, stateful.
- Network ACLs: on subnets, allow and deny rules, lowest number
  first and first match wins, stateless.
- Security groups are the primary control; network ACLs are a
  coarse second layer, and the only one of the two that can deny.
```

Who may change these rules is a question of permissions, covered in [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/). Logging the traffic they allow and reject is in post 5.

**Go deeper** (part of a paid plan): the story [From a browser to an EC2 instance behind a load balancer](https://quiz.cswithvarun.com/#/story/aws-alb-to-ec2) follows one request through network ACLs and security groups step by step. The [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on security groups and network ACLs, and [Firewalls, IDS/IPS and VPNs](https://quiz.cswithvarun.com/#/cyber-security/firewalls-ids-vpn) covers stateful and stateless filtering in general.

**Next in this series:** [*AWS Cloud Security 101: Protecting Data at Rest and in Transit*](/blog/2026/12/08/aws-security-101-protecting-data/), on encryption, AWS KMS and the settings that decide who can read a bucket.
