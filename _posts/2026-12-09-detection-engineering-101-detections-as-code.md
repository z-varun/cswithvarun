---
layout: post
title: "Detection Engineering 101: Testing and Maintaining Detections as Code"
date: 2026-12-09 07:04:00 +0530
tags: [Detection Engineering, Detection Engineering 101, Sigma, Security Testing, Logging]
description: "Why detections stop working without anyone noticing, how keeping rules as reviewed files in version control helps, how to test a rule with events that should and shouldn't match, how authorized emulation checks the whole pipeline, and how to retire a rule cleanly."
excerpt: "Why detections stop working without anyone noticing, how keeping rules as reviewed files in version control helps, how to test a rule with events that should and shouldn't match, how authorized emulation checks the whole pipeline, and how to retire a rule cleanly."
series: detection-engineering-101
---

*Previously in this series: [Detection Engineering 101: Tuning, False Positives, False Negatives and Alert Fatigue](/blog/2026/12/09/detection-engineering-101-tuning/), on the four outcomes of a rule and how to tune one without blinding it.*

Post 1 noted that a quiet console can mean nothing happened, or that the rule never saw the log it needed. The console looks the same either way. Posts 2 to 4 chose the logs, wrote the scheduled-task rule in Sigma and tuned it. This last post is about keeping that rule working after the day it was written.

It covers the ways a working rule breaks without any error, what changes when rules are kept as files with history and review, how to test a rule with events that must and must not match, how an authorized emulation checks everything from the log to the alert queue, and how to retire a rule on purpose.

## Detections Break Quietly

A rule that stops matching raises no error. It simply produces no alerts, which looks exactly like a quiet week. Every earlier post in this series showed a way it can happen:

- **A field disappears.** Post 2's process-creation event carries the command line only when a policy setting is on: Microsoft's page for [event 4688](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4688) notes that "By default Process Command Line field is empty." A rule that reads that field matches nothing on a host where the setting is off.
- **A source stops sending.** [RFC 5424 §8.5](https://www.rfc-editor.org/rfc/rfc5424.html#section-8.5) warns that over an unreliable transport "some messages may be lost", and that "The consequences of dropping one or more syslog messages cannot be determined."
- **A filter grows too broad.** Post 4's exclusions remove matches; one that names too much removes the attack along with the noise.
- **A conversion changes the meaning.** Post 3 noted that a rule converted for a tool that can't express a feature can behave differently from the YAML.

Logging failures should therefore raise their own alarm. NIST [SP 800-53 Rev. 5](https://doi.org/10.6028/NIST.SP.800-53r5), control AU-5, reads: "Alert [Assignment: organization-defined personnel or roles] within [Assignment: organization-defined time period] in the event of an audit logging process failure". The [OWASP Top 10:2025 A09](https://owasp.org/Top10/2025/A09_2025-Security_Logging_and_Alerting_Failures/) list of logging and alerting failures includes the symptom from the outside: "Penetration testing and scans by dynamic application security testing (DAST) tools (such as Burp or ZAP) do not trigger alerts."

> [!WARNING]
> "The rule passed review, so it works" is not a safe assumption. A rule is only known to work on the day it was last tested, against the logs as they were that day.

## Rules as Code

**Detections as code** means keeping each rule as a text file in version control and changing it through review, the way application code is changed. It doesn't mean that developers write the detections. It means rules live as files with history, review and tests, so a change can be checked before it reaches production and undone after. The [Identity-First Cloud Detection and Response](/blog/2026/12/06/identity-first-cloud-detection-and-response/) post has a section, "Writing Clean Detections as Code", with a fuller cloud example.

The [Sigma Rules Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-rules-specification.md) already has fields for a rule's life in a repository:

- **Identity.** "Sigma rules should be identified by a globally unique identifier in the *id* attribute." A rule gets a new id for "Major changes in the rule. E.g. a different rule logic."
- **History.** The `modified` field records the last change; reasons to update it include "changed detection section", "changed level" and "changed status to `deprecated`".
- **Relationships.** The `related` field links rules by id, with types such as `derived` ("The rule was derived from the referred rule or rules, which may remain active.") and `obsolete` ("The rule obsoletes the referred rule or rules, which aren't used anymore.").
- **Lifecycle.** The `status` field moves from `experimental` through `test` to `stable`, which means "the rule is considered as stable and may be used in production systems or dashboards". At the end, `deprecated` means "the rule is replaced or covered by another one. The link is established by the `related` field."

Post 3's rule is marked `experimental`, the status for "an experimental rule that could lead to false positives results or be noisy, but could also identify interesting events."

## Testing a Rule With Known Events

A rule needs two kinds of test events, stored next to it in the repository:

- **Events that must match:** samples of the behavior the rule is written to catch.
- **Events that must not match:** its known false positives, and **near misses** that look similar but are out of scope.

The tests run on every change, so a mistake shows up in review instead of weeks later as a missing alert. A tuning change is a change like any other: it goes through the same review and the same tests, because a broad exclusion is exactly the kind of mistake that hides an attack without any error.

Use made-up or anonymized events, never real user data copied into a repository. The [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) section "Data to exclude", from post 2, lists data that "should usually not be recorded directly in the logs", and a test file is no place to collect it either.

> [!NOTE]
> A test on sample events shows the rule matches what you expect. It doesn't show that the real logs arrive with those fields; only an end-to-end check does.

## Example: Testing the Scheduled-Task Rule

This is post 3's rule, with post 4's tuning: a filter for a known installer that registers its update task in the root folder. The test events are made up. They use field names from Microsoft's page for [event 4698](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4698), but nothing here ran on Windows: the rule was checked only by parsing its YAML and running a short script on these scratch events.

Five test events, each with the result it must give (`_expect`) and a label (`_note`):

```json
[
  {"_note": "root folder task",
   "_expect": true,
   "EventID": 4698,
   "TaskName": "\\Updater",
   "SubjectUserName": "alice"},
  {"_note": "installer's task name, other account",
   "_expect": true,
   "EventID": 4698,
   "TaskName": "\\VendorAppUpdate",
   "SubjectUserName": "alice"},
  {"_note": "known installer",
   "_expect": false,
   "EventID": 4698,
   "TaskName": "\\VendorAppUpdate",
   "SubjectUserName": "svc-vendorapp"},
  {"_note": "task in a subfolder",
   "_expect": false,
   "EventID": 4698,
   "TaskName": "\\Microsoft\\Windows\\Defrag\\ScheduledDefrag",
   "SubjectUserName": "alice"},
  {"_note": "different event",
   "_expect": false,
   "EventID": 4624,
   "TargetUserName": "alice"}
]
```

The first two must match. The third is the known false positive. The fourth and fifth are near misses: a task in a subfolder, and a logon event that isn't about tasks at all. JSON doubles each backslash, so `"\\Updater"` is the task name `\Updater`.

The test script reads the rule, evaluates its `detection` and `condition` against each event, and compares the result with `_expect`. It handles only the few Sigma features this rule uses; real projects use the Sigma project's own tools, listed in the [Sigma README](https://github.com/SigmaHQ/sigma), for parsing and conversion.

**The test comes first.** Post 3's rule, before tuning, against all five events:

```bash
python3 test_rule.py rule.yml tests.json
```

```text
ok   match=True  root folder task
ok   match=True  installer's task name, other account
FAIL match=True  known installer
ok   match=False task in a subfolder
ok   match=False different event
1 failed
```

The script exited with status 1. The failing line is the false positive that post 4 set out to remove, now written down as a test.

**The tuned rule.** The change adds one filter that names both the task and the account, and widens the condition to every filter:

```yaml
detection:
    selection:
        EventID: 4698
    filter_subfolder:
        TaskName|re: '^\\[^\\]+\\'
    filter_known_installer:
        TaskName: '\VendorAppUpdate'
        SubjectUserName: 'svc-vendorapp'
    condition: selection and not 1 of filter_*
```

```text
ok   match=True  root folder task
ok   match=True  installer's task name, other account
ok   match=False known installer
ok   match=False task in a subfolder
ok   match=False different event
0 failed
```

Exit status 0. The same change would also update the rule's `modified` field, since its detection section changed.

**A broken rule.** A typo in the event ID (`4689` instead of `4698`) still parses as YAML, with every field in place. The tests catch it:

```text
FAIL match=False root folder task
FAIL match=False installer's task name, other account
ok   match=False known installer
ok   match=False task in a subfolder
ok   match=False different event
2 failed
```

Without the events that must match, this rule would pass every check and never fire again.

**A broad exclusion.** A filter that names only the task, not the account, also quiets the false positive. But anyone who creates a task with that name in the root folder now goes unseen, and the second event shows it:

```text
ok   match=True  root folder task
FAIL match=False installer's task name, other account
ok   match=False known installer
ok   match=False task in a subfolder
ok   match=False different event
1 failed
```

Each version of the rule was run with `python3` and the PyYAML module already on the machine; nothing was installed.

## Testing End to End: Authorized Emulation

Sample events test the rule's logic. They don't test whether the event is logged, collected, kept with the right fields, matched by the converted query and routed to the right people. NIST asks for that wider test: SP 800-53 Rev. 5, SI-4(9), "Test intrusion-monitoring tools and mechanisms [Assignment: organization-defined frequency]." Its discussion gives the reason: "Testing intrusion-monitoring tools and mechanisms is necessary to ensure that the tools and mechanisms are operating correctly and continue to satisfy the monitoring objectives of organizations."

MITRE's [ATT&CK: Design and Philosophy](https://attack.mitre.org/docs/ATTACK_Design_and_Philosophy_March_2020.pdf) paper names the practice among ATT&CK's use cases: "Adversary emulation focuses on the ability of an organization to verify detection and/or mitigation of the adversarial activity at all applicable points in their lifecycle."

For the scheduled-task rule, an emulation can be small and harmless. With written approval, on a test host set aside for it, someone creates a scheduled task in the root folder that does nothing. Then the team checks each step in turn:

1. The event reached the log platform, with the fields the rule reads.
2. The rule fired on it.
3. The alert reached the right queue, at the level the rule sets.

If any step fails, the unit tests could still all pass; that is the gap this check covers.

An emulation is a test of production defenses, and it needs permission and a plan like any other test. [Penetration Testing 101: What a Pen Test Is, and What Makes It Legal](/blog/2026/12/08/pen-testing-101-what-a-pen-test-is/) covers scope, rules of engagement and written permission.

## Watching the Pipeline, Reviewing the Rules

Some checks run all the time, not only when a rule changes:

- **A silent source is an alert.** AU-5 above asks for an alert when logging fails. One way to notice a source that falls silent is a regular, harmless test event that should always arrive; when it doesn't, the source is the problem, not the rules.
- **Review when a dependency changes.** A rule depends on a log format, on the software in the environment (new software can match it legitimately) and on outside references. ATT&CK itself changes: post 3 described how its tactic names are revised, which is why the rule tags a technique ID. OWASP's A09 list also counts it as a failure when "Adequate ‘use cases’ for issuing alerts are missing or outdated to recognize a special situation."
- **Retire rules on purpose.** When a rule is replaced, set its `status` to `deprecated` and give the new rule a `related` entry of type `obsolete` that points to it, instead of deleting the old file silently. The history then explains why it stopped alerting.

## What to Take Away

- A rule that stops matching raises no error; it just goes quiet.
- Detections as code: rules as files, with history, review and tests.
- Every rule needs events that must match and events that must not.
- Tuning changes go through the same review and tests as new rules.
- A passing test proves the logic; an authorized emulation checks the whole pipeline.
- A logging failure should raise its own alert.
- Retire rules with `deprecated` and `related`, not by silent deletion.

**Go deeper** (part of a paid plan): the [Identity-first cloud detection and response](https://quiz.cswithvarun.com/#/blog/identity-first-cdr) quiz applies detections as code to cloud identity, and [Penetration Testing 101: Scope, permission and rules of engagement](https://quiz.cswithvarun.com/#/blog/pentest-scope-permission) covers the permission any emulation needs.

**Next:** this is the last post in Detection Engineering 101. The series box above lists all five posts, to go back over any of them.
