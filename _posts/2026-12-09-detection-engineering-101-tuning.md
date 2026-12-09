---
layout: post
title: "Detection Engineering 101: Tuning, False Positives, False Negatives and Alert Fatigue"
date: 2026-12-09 06:54:00 +0530
tags: [Cybersecurity, Detection Engineering, Detection Engineering 101, False Positives, Security Operations]
description: "The four outcomes of any rule, why cutting false positives tends to raise false negatives, why too many alerts is a security failure and not just an annoyance, and how to tune with narrow filters, thresholds and severity without blinding the rule."
excerpt: "The four outcomes of any rule, why cutting false positives tends to raise false negatives, why too many alerts is a security failure and not just an annoyance, and how to tune with narrow filters, thresholds and severity without blinding the rule."
series: detection-engineering-101
---

*Previously in this series: [Detection Engineering 101: Writing Detection Rules With Sigma and MITRE ATT&CK](/blog/2026/12/09/detection-engineering-101-writing-detection-rules/), on reading a small Sigma rule and what tagging it with an ATT&CK technique does and doesn't claim.*

A new rule meets real logs for the first time, and two things go wrong at once. It fires on things nobody needs to see, and it stays quiet about some things it was meant to catch. The first problem fills the queue; the second is invisible.

**Tuning** is the work of fixing both without trading one for the other by accident. This post covers the four outcomes any rule can have, why too many alerts is a security problem, how to narrow a rule without blinding it, how thresholds and severity change who gets interrupted, and how to keep an eye on what the rule misses. It uses the scheduled-task rule from post 3 and the log search from post 1.

## Four Outcomes of a Rule

Every time a rule looks at an event, there are two questions: did the rule fire, and was the activity malicious?

| Rule's result | Activity is malicious | Activity is benign |
| --- | --- | --- |
| Rule fires | True positive | False positive |
| Rule stays quiet | False negative | True negative |

[NIST SP 800-94](https://doi.org/10.6028/NIST.SP.800-94), the guide to intrusion detection and prevention systems (IDPS), defines the two errors in §2.2: "When an IDPS incorrectly identifies benign activity as being malicious, a false positive has occurred. When an IDPS fails to identify malicious activity, a false negative has occurred." The definitions fit a rule over logs just as well.

The same section states the trade-off that shapes all tuning: "It is not possible to eliminate all false positives and negatives; in most cases, reducing the occurrences of one increases the occurrences of the other."

> [!NOTE]
> "A true positive means an attack" needs care. A true positive means the rule caught what it was written to catch. An approved administrator doing exactly that is still a true positive for the rule, and benign for the business; say which you mean.

## Too Many Alerts Is a Security Failure

A noisy rule is easy to treat as an annoyance. OWASP treats it as a failure. The [OWASP Top 10:2025 entry A09, "Security Logging and Alerting Failures"](https://owasp.org/Top10/2025/A09_2025-Security_Logging_and_Alerting_Failures/), lists among its examples: "Too many false positive alerts make it impossible to distinguish important alerts from unimportant ones, resulting in them being recognized too late or not at all (physical overload of the SOC team)."

Post 2 met the same effect at the logging stage, in the [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)'s phrase "alarm fog". The usual name for what it does to analysts is alert fatigue.

Leaning the other way has a price too. SP 800-94 §2.2 notes that organizations which choose fewer false negatives at the cost of more false positives find that "more malicious events are detected but more analysis resources are needed to differentiate false positives from true malicious events." Analyst time is the budget that every false positive spends.

## Tuning Means Adjusting, Not Silencing

SP 800-94 §2.2 defines the term: "Altering the configuration of an IDPS to improve its detection accuracy is known as tuning." [NIST SP 800-61 Rev. 3](https://doi.org/10.6028/NIST.SP.800-61r3), Table 3, gives the goal as a recommendation under Continuous Monitoring (DE.CM): "Tune the continuous monitoring technologies to reduce false positives and false negatives to acceptable levels." Both kinds of error, not only the noisy one.

The main tool is a **filter**: a condition that removes a known benign match. Its scope decides what else it removes. A filter that names the exact benign case (this installer's task name, created by this account) removes little else. A filter that names a whole host, folder or account removes everything that happens there, including an attacker.

Sigma has a format for sharing such exclusions across many rules. The [Sigma Filters Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-filters-specification.md) explains: "The purpose of Filter rules is to apply the same tuning on many rules with the goal to suppress matches of multiple rules. This is most commonly useful for environment specific tuning where a false positive prone application is used in an organization and its false positives are accepted."

A filter changes the alert, not the logging. The Logging Cheat Sheet, under "Data to exclude", is explicit: "Never exclude any events from "known" users such as other internal systems, "trusted" third parties, search engine robots, uptime/process and other remote monitoring systems, pen testers, auditors. However, you may want to include a classification flag for each of these in the recorded data."

> [!WARNING]
> Two common shortcuts blind a rule. An exclusion for a whole host or account also hides an attacker who uses that host or account: exclude the specific benign pattern, and keep logging it. And a disabled rule has no false positives and catches nothing: lower its level or narrow it instead, and write down why.

## Thresholds and Time Windows

Some behaviors only matter in volume. One failed sign-in is normal; one password failing against many accounts in a short time looks like password spraying. A rule for that counts events, and the count needs settings.

MITRE ATT&CK's detection strategy for password spraying, [DET0487](https://attack.mitre.org/detectionstrategies/DET0487/), lists, for each platform's analytic, a few "Mutable Elements", each a named field with a description. For the Windows analytic (AN1336) they are:

- "Number of distinct accounts a password is used against before alerting"
- "Window over which the correlation is measured (e.g., 10 mins)"
- "Limit detection to sensitive or monitored user groups (e.g., Admins)"

Each setting moves the balance between the two errors. A higher threshold or a shorter window means fewer false positives and more false negatives: activity below the line goes unseen. A lower threshold or a longer window catches more and alerts more. Limiting the rule to a sensitive group cuts noise and stops watching everyone else.

Sigma writes counting rules as correlation rules, which count matching events over a `timespan`. The [Sigma Correlation Rules Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-correlation-rules-specification.md) warns that some tools only recognize events "within static time boundaries", so events that straddle two fixed periods are not counted together, which "could cause false negatives".

There is no right threshold in general. Start from how often the benign version happens in your own logs, and write the choice down.

## Severity Decides Who Is Interrupted

Not every useful match should page someone. The [Sigma Rules Specification](https://github.com/SigmaHQ/sigma-specification/blob/main/specification/sigma-rules-specification.md) gives each rule a `level`, and the two ends of the scale describe the choice:

- `informational`: "Rule is intended for enrichment of events, e.g. by tagging them. No case or alerting should be triggered by such rules because it is expected that a huge amount of events will match these rules."
- `critical`: "It is used only for cases in which probability borders certainty."

MITRE makes the same point in ["MITRE ATT&CK: Design and Philosophy"](https://attack.mitre.org/docs/ATTACK_Design_and_Philosophy_March_2020.pdf), §2.1: "Not all adversary behaviors can or should be used as a basis for alerting or providing data to an analyst." Its example is running `ipconfig.exe`, which "may happen frequently within an environment"; collecting it "may be enough “coverage” as a historical activity record that can be referenced later."

So a noisy match that still helps investigations doesn't have to be deleted or alerted on. It can stay at a low level, as context that an analyst or another rule uses later. At the other end, a signal nobody should ever produce makes a quiet, high-confidence alert: the decoy credentials described in [Defending Against Autonomous AI Attacks](/blog/2026/12/04/defending-against-autonomous-ai-driven-attacks/) are one example.

## Watching for False Negatives

False positives announce themselves: they land in the queue and someone complains. False negatives don't. Nobody gets an alert for what the rule missed, so a quiet rule looks the same whether it is accurate or blind.

Every tuning change makes this worse if nobody checks. Each filter, raised threshold or lowered level removes some matches, and the queue only shows that it got quieter, not what went missing. The way to see false negatives is to test the rule against activity it must catch, before and after each change. That is the subject of the next post.

## Try It: Narrow a Search, Then Narrow a Rule

**A false positive made by the monitoring itself.** On macOS, write one harmless entry to the unified log and search for it, as in post 1, but from a script (a non-interactive shell). This was run with the built-in `logger` and `log`:

```bash
logger "demo: entry for the tuning example"
log show --last 30s --style compact --predicate \
  'eventMessage CONTAINS "entry for the tuning example"'
```

In the run shown here, the search returned two entries (timestamps and process IDs replaced with `...`). Another run can return more, for example the entries of earlier searches made in the same 30 seconds:

```text
Timestamp               Ty Process[PID:TID]
... Df logger[...] demo: entry for the tuning example
... Df log[...] [com.apple.log:] log run noninteractively, parent: ... (bash), args: 'log' 'show' '--last' '30s' '--style' 'compact' '--predicate' 'eventMessage CONTAINS "entry for the tuning example"'
```

The second entry is the `log` command recording its own run, with its full arguments, which contain the search text. It is a real false positive, created by the monitoring itself. The fix names the exact source of the wanted event, the process, rather than excluding anything broad:

```bash
log show --last 30s --style compact --predicate \
  'process == "logger" AND
   eventMessage CONTAINS "entry for the tuning example"'
```

```text
Timestamp               Ty Process[PID:TID]
... Df logger[...] demo: entry for the tuning example
```

**A narrow filter on post 3's rule.** Suppose a software installer registers its update task, `\VendorAppUpdate`, in the root folder, and that event is a known false positive. A filter that names both the task and the account that creates it keeps the rule's original `filter_subfolder` and adds one more; the condition `selection and not 1 of filter_*` excludes an event that matches any filter:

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

For comparison, a broad version replaced `filter_known_installer` with a filter on the account alone (`SubjectUserName: 'svc-vendorapp'`). Each version was run against five made-up events by a small test script (post 5 shows how such tests work). These are not real Windows events, and the rule was not run on Windows: it was checked only by parsing the YAML and running that script.

| Made-up event | Should alert | Original rule | Account filter | Narrow filter |
| --- | --- | --- | --- | --- |
| `\Updater` by alice | Yes | Alerts | Alerts | Alerts |
| Task in a subfolder | No | Quiet | Quiet | Quiet |
| `\VendorAppUpdate` by svc-vendorapp | No | Alerts | Quiet | Quiet |
| `\VendorAppUpdate` by alice | Yes | Alerts | Alerts | Alerts |
| `\OtherTask` by svc-vendorapp | Yes | Alerts | Quiet | Alerts |

The original rule has one false positive. The account filter removes it and adds a false negative: any root-folder task created by that account now goes unseen. The narrow filter removes the false positive and nothing else, and a task that borrows the installer's name under another account still alerts.

## What to Take Away

- Four outcomes: true or false, positive or negative.
- Fewer false positives usually means more false negatives.
- Too many alerts hides the important ones.
- Tune for both errors, not just the noise.
- Filter the exact benign pattern, never a whole host or account.
- Keep logging what you filter; change the alert.
- Thresholds and windows trade one error for the other.
- Low levels keep useful noise as context.
- False negatives don't show in the queue; only tests find them.

For runtime detections in containers, where execution context cuts noise, see [Cloud Runtime Security with eBPF](/blog/2026/12/01/cloud-runtime-security-ebpf-and-attack-paths/).

**Go deeper** (part of a paid plan): the [Firewalls, IDS/IPS and VPNs](https://quiz.cswithvarun.com/#/cyber-security/firewalls-ids-vpn) topic covers false positives and tuning in intrusion detection systems, and the [Security operations and monitoring](https://quiz.cswithvarun.com/#/cyber-security/security-operations) topic covers alert fatigue and the work of a security operations center.

**Next in this series:** [*Detection Engineering 101: Testing and Maintaining Detections as Code*](/blog/2026/12/09/detection-engineering-101-detections-as-code/), on testing a rule with events that should and shouldn't match, and keeping rules working as everything around them changes.
