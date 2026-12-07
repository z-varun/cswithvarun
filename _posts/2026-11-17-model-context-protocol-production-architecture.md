---
layout: post
title: "Model Context Protocol (MCP) in Production: Gateways, Auth, and Tool Isolation"
date: 2026-11-17 09:00:00 +0530
tags: [AI Engineering, MCP, Architecture, DevSecOps, Cloud Security]
description: "Why connecting AI agents directly to local MCP servers breaks down at enterprise scale, and how to deploy MCP behind an authenticated gateway with least-privilege tool scoping."
excerpt: "Why connecting AI agents directly to local MCP servers breaks down at enterprise scale, and how to deploy MCP behind an authenticated gateway with least-privilege tool scoping."
quiz_url: "https://quiz.cswithvarun.com/#/blog/mcp-in-production"
quiz_title: "MCP in production"
last_modified_at: 2026-12-07 22:00:00 +0530
---

Every integration layer in software eventually hits the same wall: N clients talking to M backends creates N×M glue code. For AI systems, that glue code was custom function-calling wrappers—one Postgres connector for OpenAI, another for Anthropic, another for Gemini, and a fourth inside an internal IDE plugin.

The **Model Context Protocol (MCP)** solved the protocol problem. Using JSON-RPC 2.0 over STDIO or Streamable HTTP, a single MCP server exposes tools, resources, and prompts to any compliant client. You write the connector once and any MCP-compatible client can speak to it.

What MCP does *not* solve out of the box is production operations. Running an MCP server over STDIO on a developer laptop with a personal API token in `~/.config` works fine for a demo. Deploying MCP across an engineering organization with audit requirements, multi-tenant data, and production databases is a completely different problem.

## Why Local STDIO Doesn't Scale

Most early MCP guides launch a server as a local subprocess of the client. The client spawns `npx @org/mcp-postgres` and passes credentials through environment variables.

In a real engineering environment, that pattern breaks down fast:

- **Static, long-lived secrets on endpoints.** Every laptop now holds database passwords, GitHub PATs, or cloud tokens to feed local MCP processes.
- **Zero central visibility.** Security and platform teams cannot answer basic questions: which models invoked which tools, with what arguments, and against which production data?
- **No policy enforcement.** If a server exposes `run_sql`, the client has whatever permissions the underlying credential carries—there is no central place to enforce read-only mode, row limits, or approval gates.
- **Supply chain sprawl.** Running unpinned `npx` or `uvx` packages directly from public registries executes arbitrary third-party code inside developer machines.

> [!WARNING]
> Treat an MCP server the same way you treat a microservice holding production credentials. Never let unpinned `npx` commands execute third-party MCP servers on developer laptops with broad environment tokens.

## The MCP Gateway Architecture

In production, remote MCP servers over **Streamable HTTP** sit behind a centralized **MCP Gateway**, much like REST microservices sit behind an API gateway.

```text
[IDE / Agent Runtime]
        │  OAuth 2.1 / OIDC (short-lived user or workload token)
        ▼
┌───────────────────────────────────────────┐
│               MCP Gateway                 │
│  - Token verification & scope checks      │
│  - Tool allowlist per caller role         │
│  - Argument schema & rate-limit guards    │
│  - Structured audit logs (who/tool/args)  │
└───────┬───────────────────┬───────────────┘
        │                   │
        ▼                   ▼
[MCP Server: Jira]   [MCP Server: Postgres (RO)]
```

The gateway owns the cross-cutting concerns that are hard to get right separately in every tool server:

1. **Identity propagation.** Callers authenticate to the gateway using OAuth 2.1, still an IETF draft that the MCP spec builds on (authorization code + PKCE for interactive clients; client credentials or federated workload identity for headless agents). The gateway never uses a single shared "god token" downstream.
2. **Dynamic tool filtering.** When a client sends `tools/list`, the gateway returns only the tools that the caller's role is permitted to invoke. If a junior support agent should never see `delete_customer_record`, the model never receives that tool schema in its context window.
3. **Structured audit logging.** Every `tools/call` request logs caller identity, request ID, tool name, argument hash (or redacted payload), latency, and status code to your SIEM. Since the 2026-07-28 spec revision, clients also mirror the method and tool name into `Mcp-Method` and `Mcp-Name` headers, so the gateway can route and apply policy without parsing the body (servers reject requests whose headers don't match it).
4. **Rate limiting and circuit breaking.** A runaway agent loop calling `search_logs` 400 times in 10 seconds hits a per-caller budget at the gateway instead of taking down Elasticsearch.

## Designing Narrow, Safe MCP Tools

Protocol security only gets you halfway. Poorly designed tool schemas invite misuse even from benign models.

Instead of a generic `run_query(sql)` tool, expose a constrained operational tool:

```json
{
  "name": "query_incidents",
  "description": "Fetch recent production incidents by service and severity.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "service": {
        "type": "string",
        "pattern": "^[a-z0-9-]+$",
        "maxLength": 64
      },
      "severity": {
        "type": "string",
        "enum": ["sev1", "sev2", "sev3"]
      },
      "limit": {
        "type": "integer",
        "minimum": 1,
        "maximum": 25
      }
    },
    "required": ["service"],
    "additionalProperties": false
  }
}
```

Three rules for production MCP servers:

- **Prefer parameterized domain actions over raw shells or arbitrary SQL.** Exposing `run_query(sql)` forces you to build a SQL parser to stay safe. Exposing `query_incidents(service, severity, limit)` lets you bind parameters safely and cap result sizes.
- **Set `additionalProperties: false` and strict bounds.** Always clamp `limit`, string lengths, enums, and regex patterns on the server side—never trust the model to obey natural-language instructions in the tool description.
- **Split read tools from write tools into separate servers.** Read-only servers can run with read-only database roles and are candidates for pre-approved, policy-allowed calls in agent loops. Write servers live behind stricter scopes, explicit human confirmation, and dry-run modes.

> [!TIP]
> Keep tool output payloads compact and deterministic. Returning 40 KB of raw JSON from an MCP tool wastes context tokens and increases the surface area for indirect prompt injection hidden inside untrusted text fields.

## Enforcing Policy with OPA at the Gateway

If you already run Open Policy Agent for Kubernetes or API authorization, the exact same Rego model fits MCP `tools/call` decisions cleanly:

```rego
package mcp.authz

default allow := false

readonly_tools := {
  "query_incidents",
  "get_deployment_status",
  "list_recent_commits"
}

allow if {
  input.method == "tools/call"
  input.tool in readonly_tools
  "engineering" in input.caller.groups
}

allow if {
  input.method == "tools/call"
  input.tool == "rollback_release"
  "sre-oncall" in input.caller.groups
  input.approval.verified == true
}
```

Here `input.approval.verified` is set by the gateway after it checks a signed, short-lived approval token tied to this specific call. Never trust a plain request header for approval: the agent or a compromised client can set it.

Separating authorization from the MCP server implementation means platform teams can adjust access rules, lock down a misbehaving tool during an incident, or require human approval for destructive actions without redeploying every backend connector.

## Isolating Execution and Containerizing Servers

Every remote MCP server should run as a hardened, minimal container with explicit egress controls:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mcp-incidents-ro
  namespace: ai-tools
spec:
  replicas: 2
  selector:
    matchLabels:
      app: mcp-incidents-ro
  template:
    metadata:
      labels:
        app: mcp-incidents-ro
    spec:
      serviceAccountName: mcp-incidents-ro
      automountServiceAccountToken: false
      containers:
        - name: server
          image: registry.internal/ai/mcp-incidents:1.4.2@sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
          securityContext:
            runAsNonRoot: true
            runAsUser: 10001
            readOnlyRootFilesystem: true
            allowPrivilegeEscalation: false
            capabilities:
              drop: ["ALL"]
          resources:
            limits:
              cpu: "500m"
              memory: "256Mi"
```

Pair this with a Kubernetes `NetworkPolicy` that allows ingress *only* from the MCP gateway pods and egress *only* to the specific database or API endpoint the server needs. If a vulnerability in an MCP server library is exploited, the blast radius stops at that single read-only workload.

## Production Readiness Checklist

Before rolling an MCP server out to engineering teams, verify every item below:

- **Transport & Auth:** Remote Streamable HTTP behind an OAuth 2.1 / OIDC gateway; no static shared credentials on developer machines.
- **Least Privilege:** Read and write tools split into distinct servers backed by scoped downstream credentials.
- **Schema Validation:** Server-side validation with `additionalProperties: false`, strict enums, and bounded output sizes.
- **Auditability:** Every `tools/list` and `tools/call` emitted to central logging with caller identity, tool name, latency, and outcome.
- **Pinning & Sandboxing:** Server images pinned by SHA-256 digest, running non-root with read-only filesystems and strict egress policies.
- **Kill Switch:** Gateway-level ability to disable any individual tool in seconds without touching clients.

MCP is genuinely useful because it standardizes how models talk to enterprise systems. Treating that standard with the same gateway, identity, and isolation discipline you already apply to internal APIs is what turns it from a developer convenience into production infrastructure.
