---
layout: post
title: "Beyond Naive RAG: Hybrid Search, Reranking, and Agentic Retrieval That Actually Works"
date: 2026-11-26 09:00:00 +0530
tags: [AI Engineering, RAG, Search, Architecture, Security]
description: "Why basic vector-only chunking fails on technical documentation and code, and how hybrid BM25 + dense retrieval, cross-encoder reranking, ACL filtering, and agentic retrieval fix it."
excerpt: "Why basic vector-only chunking fails on technical documentation and code, and how hybrid BM25 + dense retrieval, cross-encoder reranking, ACL filtering, and agentic retrieval fix it."
quiz_url: "https://quiz.cswithvarun.com/#/blog/hybrid-rag"
quiz_title: "Beyond naive RAG"
last_modified_at: 2026-12-07 22:00:00 +0530
---

If you built a classic Retrieval-Augmented Generation (RAG) pipeline—split PDFs into 500-token chunks, embed them into a vector database, fetch the top 5 nearest neighbors, and stuff them into a prompt—you have probably seen how quickly it breaks on real technical questions.

Ask a vector-only RAG system about `CVE-2026-XXXXX`, `ERR_SSL_PROTOCOL_ERROR`, or a config key like `nginx.ingress.kubernetes.io/proxy-read-timeout`, and dense embeddings often miss the exact match completely while returning five vaguely related paragraphs about TLS or NGINX.

Naive RAG isn't dead; it just grew up. Production retrieval in 2026 looks much closer to a real search engine combined with agentic query refinement.

## Why Vector-Only Retrieval Fails on Technical Content

Dense embeddings capture semantic similarity well ("how do I rotate credentials?" ↔ "key rollover procedure"), but they have glaring blind spots:
- **Exact identifiers.** Error codes, CVE numbers, CLI flags, hostnames, and function names carry high lexical precision that dense vectors blur together.
- **Lost document structure.** Blind fixed-size chunking slices right through Markdown tables, YAML manifests, and section headings, stripping away the context that tells the reader *which service or version* a paragraph applies to.
- **Multi-hop questions.** "Which services in production still use the deprecated auth library?" cannot be answered by a single similarity lookup—it requires multiple targeted lookups and aggregation.

## Step 1: Structure-Aware Chunking with Contextual Headers

Before touching retrieval models, fix ingestion. Split documents on **semantic boundaries** (Markdown headings, code blocks, functions, YAML documents) rather than arbitrary character counts, and prepend each chunk with its structural breadcrumb:

```text
Document: runbooks/postgres-failover.md
Section: Failover Procedure > Step 3: Promote Standby
Last Updated: 2026-10-14
Access Scope: role:sre, env:prod

Run `pg_ctl promote -D /var/lib/postgresql/data` on the target standby node...
```

Adding the document title, heading hierarchy, and last-updated timestamp directly into the indexed text solves one of the most common RAG failure modes: retrieving a technically accurate paragraph from an archived 2023 runbook and presenting it as current procedure.

## Step 2: Hybrid Search + Cross-Encoder Reranking

The single highest-leverage upgrade to any RAG pipeline is replacing vector-only top-K with a **two-stage hybrid retrieval pipeline**:

```text
User Query
   │
   ├──────────────────────────┐
   ▼                          ▼
[BM25 Lexical Search]   [Dense Vector Search]
 (Top 30, exact terms)   (Top 30, semantics)
   │                          │
   └───────────┬──────────────┘
               ▼
   [Reciprocal Rank Fusion (RRF)]
         (Top 25 candidates)
               │
               ▼
    [Cross-Encoder Reranker]
         (Top 5-8 passages)
               │
               ▼
         [LLM Synthesis]
```

**Reciprocal Rank Fusion (RRF)** combines lexical (BM25) and semantic (vector) rankings cleanly without fragile score-normalization tuning:

```python
def reciprocal_rank_fusion(
    bm25_ids: list[str],
    vector_ids: list[str],
    k: int = 60,
) -> list[str]:
    scores: dict[str, float] = {}
    for rank, doc_id in enumerate(bm25_ids, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    for rank, doc_id in enumerate(vector_ids, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=lambda doc_id: scores[doc_id], reverse=True)
```

Then pass the fused top 20–30 candidates through a **cross-encoder reranker** (which scores each `(query, passage)` pair jointly) and hand only the top 5–8 highest-scoring chunks to the generation model. Precision jumps dramatically while input tokens shrink.

## Step 3: Enforce Authorization *Before* Retrieval (Pre-Filtering)

One of the nastiest enterprise security bugs in RAG deployments is **document-level permission leakage**. If you index HR docs, finance sheets, and engineering runbooks into one shared index and let any employee query it, the LLM will happily summarize confidential documents the caller is not allowed to open.

Never rely on prompt instructions ("do not mention HR data"), and avoid post-filtering, which silently drops most of your top-K when the caller can only see a small slice of the index. Enforce **metadata ACL pre-filtering inside the search query itself**:

```json
{
  "query": {
    "nearest": { "text": "Q4 incident postmortem customer impact", "model": "<embedding-model>" }
  },
  "filter": {
    "must": [
      { "key": "tenant_id", "match": { "value": "acme-corp" } },
      { "key": "allowed_groups", "match": { "any": ["eng-sre", "security-team"] } }
    ]
  },
  "limit": 25
}
```

> [!CAUTION]
> Keep ACL metadata synchronized with your identity provider and document source. If an engineer leaves a restricted team, stale group memberships baked into a vector index will keep exposing confidential chunks until re-indexed. Prefer resolving group IDs from the live OIDC token at query time.

## Step 4: Agentic Retrieval for Multi-Hop Queries

Single-shot RAG assumes one user prompt maps cleanly to one search query. For complex engineering questions, **agentic retrieval** gives the model explicit search tools (`search_docs`, `grep_code`, `read_document`, `list_files`) and lets it run a few bounded lookup iterations:

1. Reformulate the user's question into targeted lexical and semantic queries.
2. Inspect returned snippets and notice what is missing (e.g., a referenced RFC or config file).
3. Fetch the exact referenced section directly instead of guessing.
4. Synthesize an answer with inline citations pointing to exact document paths and section anchors.

For simple FAQ lookups, single-shot hybrid RAG is faster and cheaper. For codebase Q&A, architecture reviews, and incident investigation, bounded agentic retrieval (capped at a few tool turns) usually beats single-shot RAG, at the cost of extra latency and tokens.

## Measure Retrieval Separately from Generation

Never debug RAG by staring only at the final LLM answer. Split your evals into two distinct stages:
- **Retrieval metrics:** `Recall@10` (did the right chunk enter the candidate set?) and `MRR / NDCG@5` (did the reranker put it in the top 5?).
- **Generation metrics:** **Faithfulness** (is every claim grounded in the retrieved passages?) and **Citation accuracy** (does the cited source actually support the claim?).

> [!TIP]
> Many "RAG hallucinations" are actually retrieval failures—the right passage never made it into the top 5 chunks, so the model tried to improvise from pre-training memory. Fix chunking, hybrid search, and reranking before blaming the generator model.

Good retrieval is search engineering first and AI engineering second. Nail structure-aware chunking, hybrid BM25 + vector search, reranking, and strict ACL pre-filtering, and your LLM immediately looks two generations smarter.
