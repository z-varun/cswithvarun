---
layout: post
title: "Context Engineering: Why Managing the Window Beats Writing Better Prompts"
date: 2026-11-20 09:00:00 +0530
tags: [AI Engineering, Context Engineering, LLM Architecture, Agents, Performance]
description: "Why large context windows don't eliminate retrieval or state discipline, and how structured context assembly, compaction, and tool-output pruning keep models accurate and cheap."
excerpt: "Why large context windows don't eliminate retrieval or state discipline, and how structured context assembly, compaction, and tool-output pruning keep models accurate and cheap."
quiz_url: "https://quiz.cswithvarun.com/#/blog/context-engineering"
quiz_title: "Context engineering"
last_modified_at: 2026-12-08 09:00:00 +0530
---

A couple of years ago, a lot of effort went into the wording of system prompts—"You are a world-class engineer," "Be concise," "Never hallucinate." Many production failures now have little to do with phrasing: they happen because the model was handed the wrong context, too much stale context, or noisy tool dumps that drowned out the two facts that actually mattered.

That shift has a name: **context engineering**. If prompt engineering is about how you *ask*, context engineering is about systematically deciding **what information enters the model's context window on every single turn—and what gets left out**.

## The Myth of "Just Put Everything in the Context Window"

Million-token context windows made it tempting to dump entire repositories, 200-page PDFs, and full chat histories into every request. In practice, stuffing the window tends to hurt systems in four ways:

1. **Context rot and attention dilution.** Even when a model *can* technically retrieve a needle in a 500K-token haystack, multi-hop reasoning quality degrades as irrelevant, contradictory, or outdated text accumulates in the window.
2. **Stale tool outputs poison later turns.** In an agent loop, a stack trace from step 2 that was fixed in step 5 still sits in the conversation history, nudging the model to re-investigate resolved symptoms.
3. **Latency and cost scale linearly (or worse) with window bloat.** Sending 80,000 uncached tokens on every turn of a 10-step agent means 800,000 input tokens for a single task.
4. **Security blast radius.** Every unnecessary external document stuffed into the context window is another potential carrier of indirect prompt injection.

> [!IMPORTANT]
> Treat the context window like CPU cache, not a database. Keep only the minimal, high-signal working set needed for the current step, and store everything else in structured external state that can be fetched on demand.

## The Five Layers of a Clean Context Payload

Instead of concatenating arbitrary strings into one giant prompt, assemble every model request from explicit, bounded layers ordered from **most static** to **most dynamic** (which also maximizes provider prompt-cache hits):

```text
┌────────────────────────────────────────────────────────┐
│ 1. System Instructions & Output Contract   [Static]    │
├────────────────────────────────────────────────────────┤
│ 2. Tool Definitions (Scoped to Stage)      [Per-stage] │
├────────────────────────────────────────────────────────┤
│ 3. Reference Knowledge / Repo Conventions  [Cached]    │
├────────────────────────────────────────────────────────┤
│ 4. Compacted Task State & Verified Facts   [Structured]│
├────────────────────────────────────────────────────────┤
│ 5. Recent Turns & Bounded Tool Outputs     [Dynamic]   │
└────────────────────────────────────────────────────────┘
```

Ordering static layers first is not cosmetic. Prefix-based prompt caching only hits when the request prefix is identical across turns (and long enough to be cached: the minimum depends on the provider and the model, from a few hundred to a few thousand tokens). Putting a changing timestamp (`Current time: 09:42:13`) on line 1 of your system prompt silently destroys your cache hit rate on every single call. Tool definitions sit in the cached prefix too (Anthropic caches tools before the system prompt), so every change to the tool set invalidates the cache. Keep the tool set fixed within a stage and expect a cache miss when the stage changes.

## Pruning Tool Outputs Before They Hit History

Raw tool output is a major source of context bloat in production agents: a `kubectl describe pod`, an unfiltered `git diff`, or a 600-line JSON response from a cloud API.

Build a **tool-output normalizer** between your tools and the LLM:

```python
MAX_TOOL_CHARS = 8_000


def normalize_tool_output(tool_name: str, raw: str, artifact_store) -> str:
    cleaned = raw.strip()
    if len(cleaned) <= MAX_TOOL_CHARS:
        return cleaned

    artifact_id = artifact_store.save(tool_name=tool_name, content=cleaned)
    head = cleaned[:3_500]
    tail = cleaned[-3_500:]
    omitted = len(cleaned) - 7_000
    return (
        f"{head}\n\n"
        f"[... {omitted} characters omitted; full output saved as artifact:{artifact_id}. "
        f"Use read_artifact(id, start_line, end_line) to inspect specific sections ...]\n\n"
        f"{tail}"
    )
```

This simple boundary prevents a single verbose tool call from blowing up the rest of the session, while preserving lossless access via an on-demand `read_artifact` tool when the model genuinely needs line 1,420 of a log file.

## Structured Compaction Over Rolling Summarization

When a long-running session crosses a token threshold (for example, 60% of your target budget), you need to compact history. A free-form "summarize the conversation so far" can lose exact identifiers—file paths, commit SHAs, error codes, and rejected hypotheses.

Instead, compact into a **strict JSON working-memory schema** that preserves exact state:

```json
{
  "goal": "Fix intermittent 502s on checkout-api ingress",
  "verified_facts": [
    "checkout-api pods pass readiness probes; zero OOMKills in last 24h",
    "NGINX ingress keepalive_timeout is 55s while ALB idle timeout is 60s"
  ],
  "files_inspected": [
    "infra/k8s/checkout-api/ingress.yaml",
    "services/checkout-api/server.go"
  ],
  "ruled_out": [
    "Database connection pool exhaustion (max usage 18/100)"
  ],
  "next_step": "Raise NGINX keepalive_timeout to 75s so it exceeds the ALB's 60s idle timeout"
}
```

Drop the verbose intermediate tool chatter from steps 1 through 8, keep the structured state object, and continue cleanly with a fraction of the tokens and none of the stale noise.

> [!TIP]
> Isolate noisy exploration inside **subagents**. If an agent needs to read 15 files to answer one architectural question ("how does auth token refresh work?"), delegate that search to a short-lived subagent that returns a concise 400-token answer with file paths and line numbers. The parent agent's context stays clean.

## Measure Context Efficiency Like a Systems Metric

Add three metrics to your AI observability dashboard:
- **Context utilization per turn:** Track input token growth across turns in a session. Healthy agents grow slowly or stay flat after compaction; unhealthy agents show a steep staircase.
- **Prompt cache hit ratio:** Measure cached tokens divided by total input tokens (on OpenAI, `input_tokens_details.cached_tokens / input_tokens`; on Anthropic, `cache_read_input_tokens / (input_tokens + cache_read_input_tokens + cache_creation_input_tokens)`). For multi-turn workflows with stable prefixes, a high cache-hit rate is achievable; how high depends on the workload.
- **Signal-to-noise audit:** Sample 10 failed runs each week and inspect the exact prompt payload sent on the failing turn. You will often find missing domain context, contradictory instructions, or a large irrelevant tool output burying the clue.

Better wording often buys smaller gains than cleaner context. Clean context architecture—static cacheable prefixes, stage-scoped tools, bounded tool outputs, structured compaction, and subagent isolation—is what turns a fragile prototype into a system that holds up at turn 20.
