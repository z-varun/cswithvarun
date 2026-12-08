---
layout: post
title: "Building Durable AI Agents: State Machines, Retries, and Hard Execution Budgets"
date: 2026-11-18 09:00:00 +0530
tags: [AI Engineering, Agents, Distributed Systems, SRE, Architecture]
description: "Why naive while-loops fail in production AI agents, and how durable execution, explicit state machines, idempotent tools, and hard budgets keep autonomous workflows reliable."
excerpt: "Why naive while-loops fail in production AI agents, and how durable execution, explicit state machines, idempotent tools, and hard budgets keep autonomous workflows reliable."
quiz_url: "https://quiz.cswithvarun.com/#/blog/durable-agents"
quiz_title: "Building durable AI agents"
last_modified_at: 2026-12-08 07:03:00 +0530
---

Many AI agent tutorials start with a short `while True` loop that calls a model, executes whatever tool call comes back, appends the result to a `messages` array in memory, and repeats until the model stops asking for tools.

That pattern works for a three-step laptop demo. In production, it runs into failures that distributed systems engineers have long worked to prevent. A pod restarts mid-run and loses ten minutes of accumulated state. A downstream API times out, the agent retries a non-idempotent write, and a customer gets billed twice. A subtle tool error can trap the model in a long loop that burns through your daily token budget overnight.

Production agents are not chat apps. They are **long-running distributed workflows** with a probabilistic decision node inside them.

## Treat Agent Runs as Durable Workflows

An agent handling incident triage, pull-request remediation, or compliance evidence collection can run for many minutes across dozens of model calls and external API requests. Holding that execution state in process memory is a reliability bug.

A common production design separates the **orchestration layer** from the **inference and tool workers** using a durable execution engine (such as Temporal, Restate, or a database-backed state machine):

```text
Trigger (Webhook / Queue)
        │
        ▼
┌──────────────────────────────────────────┐
│        Durable Workflow Execution        │
│  - Persisted event log / checkpoints     │
│  - Explicit state transitions            │
│  - Deterministic replay on worker crash  │
└───────┬──────────────────────────┬───────┘
        │                          │
        ▼                          ▼
[Activity: LLM Call]      [Activity: Tool Call]
(retries, timeouts,       (idempotency keys,
 token accounting)         sandboxed execution)
```

With checkpointed execution:
- If a worker pod gets evicted during step 9 of 14, another worker resumes from step 9 without re-paying for steps 1 through 8.
- If a human approval gate takes four hours, the workflow waits without tying up a worker, and resumes cleanly when the approval webhook arrives.
- Every step can leave a durable trace (inputs, outputs and timestamps, plus the model version and token counts if your activities record them), which makes post-incident debugging much easier.

## Replace Open-Ended Loops with Bounded State Machines

Unconstrained agent loops are seductive because they require very little upfront design. They are also notoriously hard to test, bound, and reason about.

A far more reliable pattern is an **explicit state machine** where the LLM operates inside well-defined stages rather than controlling the entire lifecycle:

```python
from dataclasses import dataclass
from enum import Enum


class Stage(str, Enum):
    GATHER_CONTEXT = "gather_context"
    PLAN = "plan"
    EXECUTE = "execute"
    VERIFY = "verify"
    AWAIT_APPROVAL = "await_approval"
    DONE = "done"
    FAILED = "failed"


@dataclass
class RunBudget:
    max_steps: int = 12
    max_input_tokens: int = 120_000
    max_output_tokens: int = 16_000
    max_wall_seconds: int = 300
    max_tool_failures: int = 3
```

Notice what changes when you split execution into explicit stages:
- **Stage-scoped tools.** During `GATHER_CONTEXT`, only read-only tools are mounted. During `VERIFY`, only test and lint tools are available. The model cannot accidentally mutate state while gathering information.
- **Deterministic transitions.** Moving from `EXECUTE` to `DONE` requires `VERIFY` to pass a real deterministic check (exit code 0, schema validation, unit tests), not the model declaring "looks good to me."
- **Clean human-in-the-loop checkpoints.** Any plan touching production infrastructure automatically transitions to `AWAIT_APPROVAL` before `EXECUTE` is allowed.

> [!IMPORTANT]
> Never let the model decide whether its own work passed verification when a deterministic check exists. Compilers, test suites, JSON Schema validators, and OPA policies are cheap, fast, and cannot hallucinate a pass.

## Make Every Tool Call Idempotent

In a durable system, expect retries: network blips, HTTP 429s and worker restarts all cause activities to be re-invoked.

If an agent calls `create_jira_ticket` or `rotate_api_key`, and the HTTP response drops right after the remote server commits the action, a blind retry creates duplicates or breaks active workloads.

Design every mutating tool with an **idempotency key** derived deterministically from `(workflow_id, step_id)`. Jira's create-issue endpoint has no native idempotency header, so this tool tags each issue with the key and searches for it before creating:

```python
def create_incident_ticket(workflow_id: str, step_id: str, project_key: str, title: str, body: str) -> dict:
    run_label = f"agent-run-{workflow_id}-{step_id}"  # labels cannot contain spaces

    # Search-before-create. Jira's JQL search is eventually consistent, so for
    # strict guarantees also record the key in your own state store.
    found = jira_client.get(
        "/rest/api/3/search/jql",
        params={"jql": f'labels = "{run_label}"', "fields": "key"},
        timeout=15,
    )
    found.raise_for_status()
    if found.json()["issues"]:
        return found.json()["issues"][0]

    response = jira_client.post(
        "/rest/api/3/issue",
        json={
            "fields": {
                "project": {"key": project_key},
                "issuetype": {"name": "Task"},
                "summary": title,
                "description": {  # v3 requires Atlassian Document Format
                    "type": "doc",
                    "version": 1,
                    "content": [{"type": "paragraph", "content": [{"type": "text", "text": body}]}],
                },
                "labels": [run_label],
            }
        },
        timeout=15,
    )
    response.raise_for_status()
    return response.json()
```

When a downstream API does support native idempotency keys (Stripe's `Idempotency-Key` header, for example), pass the same key there instead. Otherwise, record the `(workflow_id, step_id)` key in your own state store or tag the external resource with the run ID and check for its existence before creating a new one.

## Enforce Hard Execution Budgets

A retryable error combined with a stubborn reasoning loop is one of the fastest ways to generate a surprise four-figure API invoice. Every agent invocation should carry hard, non-negotiable circuit breakers enforced outside the prompt:

1. **Step ceiling (`max_steps`).** Cap total model turns per run. If the agent hasn't solved the task within its step limit, more turns often do not help; it can end up looping with a bloated context window.
2. **Token and dollar ceilings.** Track cumulative input tokens, cached tokens, and output tokens after every model call. Abort cleanly and hand off to a human when the budget is exhausted.
3. **Consecutive failure cap.** If the same tool fails three times in a row—or the model repeats identical tool arguments twice—stop immediately. Repeating the same call with identical inputs is a dead loop, not progress.
4. **Wall-clock deadline.** Enforce per-tool timeouts (e.g., 15–30 seconds) and an overall workflow deadline.

> [!WARNING]
> Do not put budget limits only in the system prompt ("try to finish in 5 steps"). Models can ignore soft prompt limits, especially under error conditions. Budgets must be enforced in orchestrator code.

## Distinguish Retryable Errors from Model-Recoverable Errors

Not all errors should go back to the LLM, and not all errors should be retried blindly by the runtime. Splitting errors into three buckets keeps agents fast and predictable:

| Error Type | Examples | Correct Handling |
| --- | --- | --- |
| **Transient infrastructure error** | HTTP 429, 502/503, DNS timeout | Orchestrator retries with exponential backoff and jitter; do not pollute the model's context window. |
| **Model-recoverable tool error** | Validation error, file not found, compiler error | Return a concise, structured error object to the model so it can self-correct on the next turn. |
| **Fatal / policy error** | HTTP 403 permission denied, budget exceeded, invalid secret | Fail fast, transition to `FAILED` or escalate to a human; retrying will not help. |

## Observability That Answers "Why Did It Do That?"

Standard APM traces alone are not enough for agents. Emit OpenTelemetry spans for each workflow, model call, and tool execution, using the GenAI semantic conventions (still marked as in development) where they exist, plus your own namespaced attributes for the rest:
- `agent.workflow_id` and `agent.stage`
- `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.cache_read.input_tokens`, `gen_ai.usage.output_tokens` (span duration gives you latency)
- `gen_ai.tool.name`, `tool.status`, `tool.retry_count`
- `budget.steps_remaining` and `budget.cost_usd`

When an agent fails or slows down, you can inspect the exact turn where context ballooned, which tool returned malformed output, and whether a model update shifted step counts.

Reliable AI agents look a lot like boring backend infrastructure: durable checkpoints, bounded state transitions, idempotent writes, strict timeouts, and hard cost ceilings. Get the systems engineering right first, and the probabilistic part becomes much easier to live with.
