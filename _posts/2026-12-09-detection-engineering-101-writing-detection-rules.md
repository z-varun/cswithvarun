---
layout: post
title: "Detection Engineering 101: Writing Detection Rules With Sigma and MITRE ATT&CK"
date: 2026-12-09 06:44:00 +0530
tags: [Detection Engineering, Detection Engineering 101, Sigma, MITRE ATT&CK, Security Operations]
description: "What a detection rule has to say, how the open Sigma format writes it once for many log tools, how to read a small Sigma rule line by line, and how tagging it with a MITRE ATT&CK technique says what behavior it covers and what it doesn't."
excerpt: "What a detection rule has to say, how the open Sigma format writes it once for many log tools, how to read a small Sigma rule line by line, and how tagging it with a MITRE ATT&CK technique says what behavior it covers and what it doesn't."
series: detection-engineering-101
---

*Previously in this series: [Detection Engineering 101: Log Sources and What They Can Show](/blog/2026/12/09/detection-engineering-101-log-sources/), which asked what each kind of log can and can't show, and why a useful field may stay empty until someone turns it on.*

Once the right events reach one place, someone has to say which of them deserve a person's attention. That statement is a detection rule. It can live as a saved search inside one tool, or as a file that a team writes, reviews and shares like code.

This post reads one small rule in Sigma, an open format for writing rules as files, and then maps it to MITRE ATT&CK. The same rule returns in the next two posts, to be tuned and then tested.

## What Every Rule Has to Say

Whatever the tool, a rule answers three questions:

- **Which logs** it reads.
- **What it matches** in them: an event ID, a field value, a pattern.
- **How the matches combine**: this and that, this but not that.

An analyst who receives the alert needs three more things: a title that says what was seen, the benign activity known to trigger it, and how urgent it is.

Sigma writes all six down in one YAML file. Its [README](https://github.com/SigmaHQ/sigma) describes it as "a generic and open signature format that allows you to describe relevant log events in a straightforward manner", and states its aim: "The main purpose of this project is to provide a structured form in which researchers or analysts can describe their once developed detection methods and make them shareable with others." It also offers a comparison: "Sigma is for log files what Snort is for network traffic and YARA is for files."

## Reading a Sigma Rule

The rule below was written for this series. It is based on Microsoft's page for Windows event [4698, "A scheduled task was created"](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4698), whose monitoring advice says: "Scheduled tasks that are created manually or by malware are often located in the Task Scheduler Library root node." The same page gives the task name's format as "\task_path\task_name", so a task in the root folder has a name like `\Updater`, with a single backslash at the start.

```yaml
title: Scheduled Task Created in the Task Scheduler Root Folder
id: aff92a14-1691-45ea-a896-811bf31619a8
status: experimental
description: Detects a new scheduled task whose name sits
    directly in the root folder, where Microsoft notes manually
    created and malware tasks often appear.
references:
    - https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4698
tags:
    - attack.persistence
    - attack.t1053.005
logsource:
    product: windows
    service: security
    definition: 'Requires the Audit Other Object Access Events subcategory'
detection:
    selection:
        EventID: 4698
    filter_subfolder:
        TaskName|re: '^\\[^\\]+\\'
    condition: selection and not filter_subfolder
falsepositives:
    - Software installers that register their update task in the root folder
level: medium
```

The fields, with the [Sigma Rules Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-rules-specification.md)'s own words:

| Field | In this rule | The specification |
| --- | --- | --- |
| `title` | What the alert is about | "A brief title for the rule that should contain what the rule is supposed to detect" |
| `id` | A random UUID | "randomly generated UUIDs (version 4) is used" |
| `status` | `experimental` | "an experimental rule that could lead to false positives results or be noisy, but could also identify interesting events" |
| `logsource` | The Windows Security log | "This section describes the log data on which the detection is meant to be applied to." |
| `falsepositives` | Installers | "A list of known false positives that may occur." |
| `level` | `medium` | "Relevant event that should be reviewed manually on a more frequent basis." |

The `detection` block does the matching. It holds named searches and a `condition` that combines them:

- **`selection`** matches event ID 4698, a new scheduled task.
- **`filter_subfolder`** matches task names that sit inside a folder. The `re` modifier makes the value a regular expression, which the [modifiers appendix](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-appendix-modifiers.md) says is "matched case-sensitive by default". In plain words, this one matches a name that starts with a backslash, continues with characters that aren't backslashes, and then has a second backslash, which only a task inside a folder has. The same appendix lists the metacharacters Sigma supports and adds that "Other metacharacters are unsupported and can not be used". The backslash that escapes another backslash here is not on that list, so check how the converter for your tool handles it.
- **`condition: selection and not filter_subfolder`** fires on a new task unless its name is inside a folder. What is left is a task created directly in the root folder.

Inside one search, the specification's rules for combining are short. Maps (field and value pairs): "All elements of a map are joined with a logical 'AND'." A list of values under one field matches any of them; the specification's example matches "Event ID 517 or Event ID 1102". Naming the filter separately, instead of folding it into the selection, keeps the exception visible: a reviewer can see exactly what the rule chose not to alert on.

`logsource.definition` links back to the previous post. Microsoft lists event 4698 under the "Audit Other Object Access Events" subcategory; if that auditing is off, the event never exists and the rule can never fire. The specification says the definition "is not automatically evaluated by the converters but gives useful information to readers on how to configure the source".

> [!NOTE]
> Writing down the known false positives and an honest level is part of the rule. The analyst who gets the alert reads them first. A rule with no `falsepositives` and the highest level tells that analyst nothing true.

Microsoft's documentation is the only source here for what event 4698 contains. No Windows system was used for this post: the rule was checked only by parsing the YAML and by running a small test script on made-up events, which post 5 shows.

## One Rule, Many Log Tools

The `logsource` block doesn't name a tool. It uses up to three fields: `category` (a kind of log, such as firewall or process creation), `product` (such as `windows`) and `service` (a subset, such as the Security event log). The specification explains why: "The advantages of this abstract approach is that it does not limit the rule to a specific telemetry source."

> [!WARNING]
> A Sigma rule doesn't run by itself. A converter turns it into the query language of the tool that holds the logs, and that tool runs it.

Conversion is not always exact. The [Sigma Correlation Rules Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-correlation-rules-specification.md), written for rules that relate several events to each other, says a target tool's restrictions should be handled so that the queries a converter generates do not create results that "Cause a huge amount of false positives" or "Cause false negatives". A converter must raise an error when the target tool can't support a feature the rule requires, and otherwise "should issue a warning to raise the user's awareness about restrictions". The same caution applies to every rule: check the converted query against real logs, because a rule that looked right in YAML can behave differently in the tool.

## Mapping the Rule to MITRE ATT&CK

MITRE ATT&CK describes adversary behavior in layers. Its [Enterprise tactics page](https://attack.mitre.org/tactics/enterprise/) says tactics represent the "why" of a technique: "It is the adversary's tactical goal: the reason for performing an action." Techniques, in MITRE's paper ["MITRE ATT&CK: Design and Philosophy"](https://attack.mitre.org/docs/ATTACK_Design_and_Philosophy_March_2020.pdf) (§3.4), represent "how" an adversary "achieves a tactical objective by performing an action." And procedures (§3.4.1): "Within ATT&CK, procedures are the specific implementation adversaries have used for techniques or sub-techniques."

In Sigma, the mapping is a tag. The [tags appendix](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-appendix-tags.md) defines an `attack` namespace in which a `t` followed by a number "Refers to a technique". The example rule carries two tags:

- `attack.t1053.005`: the sub-technique [Scheduled Task (T1053.005)](https://attack.mitre.org/techniques/T1053/005/).
- `attack.persistence`: one tactic it serves, Persistence. Microsoft's 4698 page notes that scheduled tasks "are often used by malware to stay in the system after reboot".

One technique can serve several tactics. ATT&CK's page for T1053.005 lists it under "Execution, Persistence, Privilege Escalation". The technique ID is the precise part of the mapping; the tactic tag says which of those goals this particular rule is about.

Tag the technique ID. Tactic names are useful labels, but ATT&CK is revised over time (each technique page carries its own version number), so a rule's meaning shouldn't depend on one.

## What a Mapping Claims, and What It Doesn't

A tag is easy to add and easy to over-read. MITRE's Design and Philosophy paper (§2.1) sets the bar: "Anyone mapping to ATT&CK should be able to explain the procedures they cover."

Its own example is the ipconfig program. Collecting data on ipconfig.exe running "may be insufficient though for coverage of the System Network Configuration Discovery technique because the same details can be discovered by an adversary through other means". The same holds for the example rule. It sees scheduled tasks that:

- were created while the audit subcategory was on, on a machine whose Security log is collected;
- produced event 4698;
- sit directly in the root folder.

A task created inside a subfolder is filtered out by design, and a task created on a machine whose log isn't collected, or while the auditing was off, is never seen. The tag `attack.t1053.005` is true, and the rule still catches only part of that sub-technique.

A tag says what the rule is about. Coverage means knowing which ways of doing that technique the rule would catch, and which it wouldn't.

Nor is full coverage the target. The same section: "in general, coverage of every ATT&CK technique is unrealistic", and ATT&CK "is not intended to provide a checklist of things that need to all be addressed."

The rule also looks for a behavior (a new task in the root folder), not for one tool's file name or hash, so it keeps working when a tool is renamed. The paid Security operations topic, linked below, covers the difference between behaviors and indicators.

## Try It: Read the Rule With Python

The rule is plain YAML, so any YAML parser can read it before a converter ever sees it. Save the rule above as `rule.yml`, and this as `read_rule.py`:

```text
import re
import yaml

rule = yaml.safe_load(open("rule.yml"))
print("level:", rule["level"])
print("tags:", rule["tags"])
det = rule["detection"]
print("condition:", det["condition"])
pattern = det["filter_subfolder"]["TaskName|re"]
print("pattern:", pattern)
for name in [r"\Updater", r"\ExampleVendor\Updater"]:
    inside = bool(re.search(pattern, name))
    print(f"{name}: in a subfolder = {inside}")
```

It needs PyYAML, a YAML parser that isn't part of Python's standard library. Run on macOS with `python3`, it printed:

```text
$ python3 read_rule.py
level: medium
tags: ['attack.persistence', 'attack.t1053.005']
condition: selection and not filter_subfolder
pattern: ^\\[^\\]+\\
\Updater: in a subfolder = False
\ExampleVendor\Updater: in a subfolder = True
```

The two task names are made up. `\Updater` is not matched by the filter, so the rule would fire on it; `\ExampleVendor\Updater` is matched, so the rule stays quiet. A parse error here, or a filter that matches the wrong name, is cheaper to find now than after the rule is live. Sigma bases its regular expressions on PCRE, and Python's `re` is a different engine, which is one more reason to check the converted query in the tool itself.

## What to Take Away

- A rule says which logs it reads, what it matches and how the matches combine, plus a title, known false positives and a level for the analyst.
- Sigma writes that once, in YAML: inside a search, map entries are joined with AND and a list of values with OR; the `condition` combines named searches.
- A named filter, such as `selection and not filter_subfolder`, keeps each exception visible.
- A Sigma rule runs only after a converter turns it into a tool's query; check that query against real logs.
- Tag the ATT&CK technique ID. A tag says what a rule is about, not that the technique is covered.

For a further step, "[Identity-First Cloud Detection and Response](/blog/2026/12/06/identity-first-cloud-detection-and-response/)" writes five identity detections as code. **Go deeper** (part of a paid plan): the [Security operations and monitoring](https://quiz.cswithvarun.com/#/cyber-security/security-operations) topic covers ATT&CK, behaviors and indicators, and the [Identity-first cloud detection and response](https://quiz.cswithvarun.com/#/blog/identity-first-cdr) quiz covers that post's detections.

**Next in this series:** [*Detection Engineering 101: Tuning, False Positives, False Negatives and Alert Fatigue*](/blog/2026/12/09/detection-engineering-101-tuning/), on what happens when this rule meets real logs: the four outcomes of a rule, and how to quiet it without blinding it.
