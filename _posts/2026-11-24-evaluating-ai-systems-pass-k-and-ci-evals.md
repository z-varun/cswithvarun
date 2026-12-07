---
layout: post
title: "Evaluating AI Systems in CI: Moving From Vibes to Deterministic Evals and pass^k"
date: 2026-11-24 09:00:00 +0530
tags: [AI Engineering, Evals, CI/CD, Testing, Reliability]
description: "Why manual spot-checking fails as soon as you change a prompt or model version, and how to build a practical eval harness with deterministic graders, LLM judges, and pass^k metrics."
excerpt: "Why manual spot-checking fails as soon as you change a prompt or model version, and how to build a practical eval harness with deterministic graders, LLM judges, and pass^k metrics."
quiz_url: "https://quiz.cswithvarun.com/#/blog/ci-evals"
quiz_title: "Evaluating AI systems in CI"
last_modified_at: 2026-12-07 22:00:00 +0530
---

Every engineering team starts evaluating AI features the same way: edit the prompt, paste three favorite examples into a playground, nod when the output looks good, and deploy.

That works until week four—when you upgrade a model snapshot, tighten a system prompt to fix one customer bug, or add a new MCP tool, and silently break some of your existing workflows. You don't find out until users complain in Slack.

Software teams solved this decades ago with automated regression suites in CI. For AI systems, the equivalent is a **continuous evaluation (eval) pipeline**—designed specifically for outputs that are probabilistic rather than strictly deterministic.

## Why `pass@1` Lies About Agent Reliability

A single run passing once tells you very little about a production agent. Suppose a five-step workflow has an 80% success rate on a given task (`pass@1 = 0.80`).

Look at what happens when you measure **`pass^k`**—the probability that the system succeeds on **all `k` independent trials** of the same task (a metric introduced in the τ-bench paper, Yao et al., 2024). If every run independently succeeds with probability `p`, that is simply `p^k`:

| Single-Run Reliability (`p`) | `pass^1` | `pass^3` | `pass^5` |
| --- | --- | --- | --- |
| `0.70` | 70.0% | 34.3% | 16.8% |
| `0.80` | 80.0% | 51.2% | 32.8% |
| `0.85` | 85.0% | 61.4% | 44.4% |
| `0.95` | 95.0% | 85.7% | 77.4% |
| `0.99` | 99.0% | 97.0% | 95.1% |

Users experience `pass^k`, not `pass@k` (the probability that *at least one* of `k` attempts succeeds, the metric popularised by the Codex/HumanEval paper). If an automated security triage or deployment assistant works 80% of the time and fails randomly 20% of the time, engineers quickly stop trusting it. Running critical eval cases `k = 3` or `k = 5` times exposes flakiness immediately before it ships.

## The Three Tiers of Graders

Not every eval needs an LLM judge. In fact, leaning on LLM-as-a-judge for everything is slow, noisy, and expensive. Layer your graders from cheapest and most deterministic to most nuanced:

### Tier 1: Deterministic Code Graders (Fast, Free, Exact)
Use code assertions wherever a ground-truth check exists:
- Valid JSON Schema conformance
- Exact tool calls invoked (and forbidden tools *never* invoked)
- Generated code compiles, passes linters, and passes unit tests
- Output stays within latency and token budgets
- No PII or secrets leaked in the response

### Tier 2: Reference-Based & Structural Checks
Compare outputs against curated reference answers or required facts:
- Must cite specific verified file paths, CVE IDs, or policy names
- Semantic similarity or precision/recall on retrieved chunks (for RAG)
- Exact match on classification labels (F1 score, confusion matrix)

### Tier 3: Calibrated LLM-as-a-Judge
Reserve LLM judges strictly for subjective qualities—clarity, tone, completeness, or reasoning soundness—and keep them honest:
- Grade **binary pass/fail criteria** (or a 3-point rubric) rather than vague 1-to-10 scales.
- Pass the judge the exact rubric, reference facts, and **require a short justification before the verdict**.
- **Calibrate the judge against human labels** (30–50 hand-graded examples). If the judge agrees with your engineers less than 85% of the time, tighten the rubric before trusting its scores.

> [!WARNING]
> Never use the exact same prompt and model being tested to grade its own open-ended prose without human calibration. Self-preference bias has been measured: LLM judges tend to rate their own outputs above answers that human annotators judge equally good (Panickssery et al., 2024). Zheng et al. (2023) named this "self-enhancement bias" but could not confirm it with their data.

## Structuring an Eval Dataset That Actually Catches Regressions

Skip synthetic "toy" datasets. Your best eval cases come straight from **production failures and edge cases**:

```json
{
  "id": "iam-wildcard-escalation-014",
  "category": "security_review",
  "input": {
    "diff_file": "fixtures/iam_policy_wildcard.tf"
  },
  "assertions": {
    "must_flag_severity": ["high", "critical"],
    "must_call_tools": ["read_policy_doc"],
    "must_not_call_tools": ["apply_terraform"],
    "must_mention_any": ["iam:PassRole", "sts:AssumeRole"],
    "max_total_tokens": 12000
  }
}
```

Maintain two distinct suites:
1. **PR Smoke Suite (30–50 cases, ~2 minutes).** Runs on every pull request touching prompts, tool schemas, or routing logic. Blocks merge if deterministic assertions regress or pass rate drops below threshold (make it a required status check; note that GitHub leaves path-filtered required checks Pending, so either drop the `paths:` filter or add an always-run gate job, and expect secrets to be unavailable on fork PRs).
2. **Nightly Full Suite (200–500 cases, `k = 3` trials).** Runs on a schedule using discounted Batch APIs to track `pass^3`, P95 latency, token cost per case, and drift across model provider updates.

## Wiring Evals Into GitHub Actions

Treat prompt and agent configuration changes exactly like application code changes:

{% raw %}
```yaml
name: AI Eval Gate
on:
  pull_request:
    paths:
      - "prompts/**"
      - "agents/**"
      - "evals/**"

jobs:
  smoke-evals:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: "3.12"
      - run: pip install -r evals/requirements.txt
      - name: Run deterministic and smoke evals
        env:
          LLM_API_KEY: ${{ secrets.EVAL_LLM_API_KEY }}
        run: python -m evals.runner --suite smoke --trials 3 --min-pass-rate 0.92 --report eval-summary.json
      - name: Upload eval report
        if: always()
        uses: actions/upload-artifact@v7
        with:
          name: eval-report
          path: eval-summary.json
```
{% endraw %}

> [!TIP]
> Whenever a production incident or user complaint reveals an AI failure mode, turn that exact input into a permanent regression test in `evals/cases/` before closing the ticket. Within three months, you will own a domain-specific benchmark far more valuable than any public leaderboard.

## Track Four Numbers on Every Eval Run

Every PR comment or nightly dashboard should report four metrics side by side against the `main` baseline:
- **Capability (`pass@1`):** Can the system solve the task?
- **Consistency (`pass^3`):** Does it solve the task reliably across repeated runs?
- **Safety / Policy Compliance (must be 100%):** Zero forbidden tool calls, zero secret leaks, zero prompt-injection successes.
- **Unit Economics (median tokens, P95 latency, cost per 100 runs):** Did a prompt tweak silently double token spend for a 1% quality gain?

Without evals in CI, you cannot safely upgrade models, swap vendors, distill to smaller models, or refactor prompts. With them, AI engineering stops being guesswork and starts behaving like real software engineering.
