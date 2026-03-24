# Cursor Prompt Cookbook (CodeAtlas MCP)

Copy/paste prompts for Cursor chat when `code-atlas` MCP server is configured.

## Prerequisites

```bash
code-atlas analyze /absolute/path/to/repo
code-atlas mcp
```

## 1) Debug a production error

```text
Use CodeAtlas MCP tools in this order:
1) auto_context with sessionId="cursor-debug", focus="login error in AuthService", repo="/absolute/path/to/repo"
2) query with query="AuthService login error", limit=10, sessionId="cursor-debug", repo="/absolute/path/to/repo"
3) context for symbol "AuthService.login"
4) impact for "AuthService.login" with maxDepth=3
Return: root-cause candidates, call chain, and risky downstream modules.
```

## 2) Implement a new feature safely

```text
Use CodeAtlas MCP tools:
1) query for "payment flow" and "payment service" in repo="/absolute/path/to/repo", sessionId="cursor-feature"
2) auto_context with focus="add refund flow", sessionId="cursor-feature"
3) impact for "PaymentService" maxDepth=3
Return: best insertion points, similar patterns, and blast radius before coding.
```

## 3) Refactor with confidence

```text
Use CodeAtlas MCP tools to prepare refactor:
1) query for "OldServiceName" (sessionId="cursor-refactor")
2) context for symbol "OldServiceName"
3) impact for "OldServiceName" maxDepth=4
Then suggest safe refactor sequence and test targets.
```

## 4) Review recent changes quickly

```text
Use CodeAtlas MCP tools:
1) detect_changes for repo="/absolute/path/to/repo"
2) auto_context with focus="summarize changed risky areas", sessionId="cursor-review"
3) context on top 3 risky symbols
Return: concise review checklist with high-risk files first.
```

## 5) Onboard a new repository

```text
Use CodeAtlas MCP tools to onboard me:
1) list_repos
2) query for "auth", "database", "queue", "api" with sessionId="cursor-onboard"
3) auto_context for each subsystem (auth, billing, notification)
Return: architecture map and where to start contributing.
```

## 6) Direct Cypher inspection

```text
Use cypher tool with repo="/absolute/path/to/repo":
MATCH (s:Symbol)
WHERE s.name CONTAINS 'Auth'
RETURN s
LIMIT 20
Then summarize findings.
```
