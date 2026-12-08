---
layout: post
title: "AWS Cloud Security 101: Logging and Detection"
date: 2026-12-08 13:36:00 +0530
tags: [AWS, AWS Cloud Security 101, Cloud Security, AWS CloudTrail, Logging]
description: "How to see what happened in an AWS account: CloudTrail's record of API activity, the difference between management and data events, event history versus trails, what VPC Flow Logs capture, where CloudWatch and GuardDuty fit, and why the logs themselves need protecting."
excerpt: "How to see what happened in an AWS account: CloudTrail's record of API activity, the difference between management and data events, event history versus trails, what VPC Flow Logs capture, where CloudWatch and GuardDuty fit, and why the logs themselves need protecting."
series: aws-security-101
---

*Previously in this series: [AWS Cloud Security 101: Protecting Data at Rest and in Transit](/blog/2026/12/08/aws-security-101-protecting-data/), on encryption, AWS KMS and the settings that decide who can read a bucket.*

The first four posts were about prevention: protecting the account, filtering traffic, and controlling who can read data. When something goes wrong anyway, the first questions are what happened, and who did it.

This last post covers the records that answer it. AWS CloudTrail records actions taken in an account; VPC Flow Logs record network traffic. Then it places two services that work with those records, Amazon CloudWatch and Amazon GuardDuty, and ends with why the logs need protecting as carefully as anything else.

## CloudTrail Records Actions as Events

The CloudTrail User Guide opens with [what CloudTrail is](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html): "Actions taken by a user, role, or an AWS service are recorded as events in CloudTrail. Events include actions taken in the AWS Management Console, AWS Command Line Interface, and AWS SDKs and APIs."

Each event answers the questions an investigation starts with. The same page says: "You can identify who or what took which action, what resources were acted upon, when the event occurred, and other details to help you analyze and respond to activity in your AWS account."

Nobody has to switch it on. The page on [CloudTrail event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html) says: "CloudTrail is enabled by default for your AWS account and you automatically have access to the CloudTrail event history." What that default does and doesn't include is the subject of the next two sections.

## Management Events and Data Events

CloudTrail sorts events into kinds. The two that matter most here are management events and data events.

The page on [logging management events](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-management-events-with-cloudtrail.html) defines the first: "Management events provide visibility into management operations that are performed on resources in your AWS account. These are also known as control plane operations." Its examples include "Configuring security (for example, IAM `AttachRolePolicy` API operations)" and "Setting up logging (for example, AWS CloudTrail `CreateTrail` API operations)". Sign-ins are recorded too: "when a user logs in to your account, CloudTrail logs the `ConsoleLogin` event."

The page on [logging data events](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/logging-data-events-with-cloudtrail.html) defines the second: "Data events provide information about the resource operations performed on or in a resource. These are also known as *data plane operations*. Data events are often high-volume activities." Its first example is "Amazon S3 object-level API activity (for example, `GetObject`, `DeleteObject`, and `PutObject` API operations)".

The defaults differ. The management events page says: "By default, trails and event data stores log management events and don't include data or Insights events." The data events page repeats it: "By default, trails and event data stores do not log data events."

A common misreading is that CloudTrail logs everything, including S3 object reads, by default. By default CloudTrail records management events. Reads and writes of S3 objects are data events, which a trail records only if it is set up to. Someone changing a bucket's policy shows up by default; someone downloading every object from it does not.

## Event History and Trails

The default record is event history. AWS defines it on the event history page as "a viewable, searchable, downloadable, and immutable record of the past 90 days of management events in an AWS Region."

That definition already contains its limits, and the page's section "Limitations of Event history" spells them out. It "only shows management events. It does not show data events, Insights events, or network activity events." Its window is fixed, and "For an ongoing record of events in your AWS account, create an event data store or a trail." A search "only returns events from a single AWS Region".

A common misreading is that event history is a full audit log. It is a recent window of management events, one Region at a time. For an ongoing record, AWS points to trails (or to event data stores in CloudTrail Lake, which this series doesn't cover).

A trail is what keeps the record. The CloudTrail overview says trails "capture a record of AWS activities, delivering and storing these events in an Amazon S3 bucket, with optional delivery to CloudWatch Logs and Amazon EventBridge."

A trail should also cover every Region, not only the one in use. CloudTrail's [security best practices](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/best-practices-security.html) say: "To obtain a complete record of events taken by an IAM identity, or service in your AWS account, create a multi-Region trail." The same page explains that "Multi-Region trails log events in all AWS Regions that are enabled in your AWS account."

## VPC Flow Logs: Metadata, Not Contents

CloudTrail records API calls. Network traffic needs a different record. The VPC User Guide's page on [VPC Flow Logs](https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs.html) says: "VPC Flow Logs is a feature that enables you to capture information about the IP traffic going to and from network interfaces in your VPC."

Each line describes a flow, not a packet. The page on [flow log records](https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html) explains: "A flow log record represents a network flow in your VPC. By default, each record captures a network internet protocol (IP) traffic flow (characterized by a 5-tuple on a per network interface basis) that occurs within an *aggregation interval*".

Collecting them doesn't slow anything down: "Flow log data is collected outside of the path of your network traffic, and therefore does not affect network throughput or latency."

They also have gaps. The page on [flow log limitations](https://docs.aws.amazon.com/vpc/latest/userguide/flow-logs-limitations.html) says "Flow logs do not capture all IP traffic." Among the traffic not logged: "Traffic generated by instances when they contact the Amazon DNS server", "Traffic to and from `169.254.169.254` for instance metadata", and "DHCP traffic."

A common misreading is that flow logs show packet contents. A flow log record holds fields about a flow (addresses, ports, protocol, packet and byte counts, start and end times, and whether it was accepted or rejected), not the data inside the packets. The evidence is the list of fields itself, shown in the example below. Capturing the packets themselves is a separate VPC feature, Traffic Mirroring.

## CloudWatch and GuardDuty, in One Line Each

Records are only useful if someone looks at them. Two services do the looking.

**Amazon CloudWatch** is AWS's monitoring service. Its user guide [begins](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html): "Amazon CloudWatch monitors your Amazon Web Services (AWS) resources and the applications you run on AWS in real time". A trail can send its events there, and CloudTrail's best practices explain why: "CloudWatch Logs allows you to monitor and receive alerts for specific events captured by CloudTrail."

**Amazon GuardDuty** analyzes records for signs of trouble. [What is Amazon GuardDuty?](https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html) defines it: "Amazon GuardDuty is a threat detection service that continuously monitors, analyzes, and processes AWS data sources and logs in your AWS environment." When it finds something, "it starts generating security findings that provide information about the potentially compromised resource."

Two misreadings sit around these services:

- **"CloudTrail detects attacks."** CloudTrail records; it doesn't judge. Detection comes from alarms built on the records (for example in CloudWatch) or from a service such as GuardDuty that analyzes them.
- **"GuardDuty needs its own trail or flow logs turned on first."** It doesn't. Its foundational data sources "include AWS CloudTrail management events, VPC flow logs (from Amazon EC2 instances), and DNS logs. You don't need to enable anything else for GuardDuty to start analyzing and processing these data sources to generate associated security findings."

Post 2's root user fits here. Console sign-ins are recorded as `ConsoleLogin` events, and the [root user best practices](https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html) recommend alerts "that announce root user sign-in and usage".

## Protect the Logs Themselves

Logs are only useful as evidence if they can be trusted. CloudTrail's security best practices treat the log bucket accordingly. Under "Log to a dedicated and centralized Amazon S3 bucket", they say: "CloudTrail log files are an audit log of actions taken by an IAM identity or an AWS service. The integrity, completeness and availability of these logs is crucial for forensic and auditing purposes." The first step they list is to "Create a separate AWS account as a log archive account", so the logs don't sit in the account they describe.

The same page lists further protections:

- **Least privilege on the bucket:** "you should adhere to the principle of least privilege when creating or modifying access to any Amazon S3 bucket used for storing CloudTrail log files."
- **MFA delete on the bucket,** so that deleting an object version requires additional authentication.
- **Few holders of the full-access policy:** "Users with the AWSCloudTrail\_FullAccess policy have the ability to disable or reconfigure the most sensitive and important auditing functions in their AWS accounts."

CloudTrail can also prove whether its files were touched. The page on [validating log file integrity](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html) says: "To determine whether a log file was modified, deleted, or unchanged after CloudTrail delivered it, you can use CloudTrail log file integrity validation."

> [!IMPORTANT]
> A trail whose logs sit in the account they describe, writable by its administrators, is only as safe as that account. A separate log archive account, least privilege on the bucket and integrity validation are the protections AWS lists.

## Example: Reading the Records

A CloudTrail event is a JSON record. Its fields are listed on the page on [CloudTrail record contents](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html). A few of them answer most questions:

```text
eventTime         when: "The date and time the request was
                  completed, in coordinated universal time (UTC)"
userIdentity      who: "Information about the IAM identity that
                  made a request"
eventSource       "The service that the request was made to"
eventName         what: "The requested action"
awsRegion         where in AWS
sourceIPAddress   "The IP address that the request was made from"
requestParameters what was asked for
errorCode         "The AWS service error if the request
                  returns an error"
readOnly          true for a read, false for a change
eventCategory     Management, Data or NetworkActivity
```

For a `ConsoleLogin` event, `userIdentity` says who signed in, `sourceIPAddress` from where and `eventTime` when. For a `CreateTrail` event, `eventSource` names CloudTrail itself, `requestParameters` holds the new trail's settings, and `eventCategory` is `Management`.

A flow log record in the default format is a single line of space-separated fields. The flow log records page lists them in order:

```text
version account-id interface-id srcaddr dstaddr srcport dstport
protocol packets bytes start end action log-status
```

Addresses, ports, the protocol number, how many packets and bytes, a start and end time, and `action`, which is `ACCEPT` or `REJECT`. The page explains a `REJECT` with an example: "the traffic was not allowed by the security groups or network ACLs", the filters from post 3. None of the fields holds packet data.

## What to Take Away

```text
- CloudTrail records actions as events: who, what, when, where from.
- Management events are recorded by default; data events, such as
  S3 GetObject, only if a trail is set up to log them.
- Event history is a recent window of management events per Region;
  a multi-Region trail keeps an ongoing record.
- VPC Flow Logs record flow metadata, not packet contents, and skip
  some traffic.
- CloudTrail records; CloudWatch alarms and GuardDuty findings detect.
- Protect the logs: a separate account, least privilege, MFA delete,
  integrity validation.
```

On the blog, [Identity-First Cloud Detection and Response](https://www.cswithvarun.com/blog/2026/12/06/identity-first-cloud-detection-and-response/) goes further into detecting misuse of cloud identities, and [Cloud Runtime Security with eBPF](https://www.cswithvarun.com/blog/2026/12/01/cloud-runtime-security-ebpf-and-attack-paths/) looks at what happens inside the workloads themselves. **Go deeper** (part of a paid plan): the [Cloud security](https://quiz.cswithvarun.com/#/cyber-security/cloud-security) topic has questions on audit logs and flow logs, [Security operations](https://quiz.cswithvarun.com/#/cyber-security/security-operations) covers log retention and integrity, and [Incident response](https://quiz.cswithvarun.com/#/cyber-security/incident-response) covers what to do once the logs show a problem.

**Next:** this is the last post in AWS Cloud Security 101. The series box above lists all five posts, to go back over any of them. Permissions, the piece this series kept pointing away from, are covered in [AWS IAM 101](/blog/2026/12/08/aws-iam-101-users-groups-roles-root/).
