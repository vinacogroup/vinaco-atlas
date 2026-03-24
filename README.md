# CodeAtlas

> Map your codebase into a queryable graph for AI agents.

Tiếng Việt: [README.vi.md](./README.vi.md)

CodeAtlas indexes a repository into a graph database (KuzuDB) and exposes MCP tools for intent-aware code retrieval, context expansion, and impact analysis.

## What You Get

- **Graph indexing** from source code (Tree-sitter based)
- **Hybrid query engine** with intent + ranking + session memory
- **Auto context** compression for agent-friendly responses
- **MCP server** for Claude Code / Cursor / OpenCode integration
- **Storage management** for multi-repo indexing

## Core Concepts

- **Intent detection**: `DEBUG`, `FEATURE_DEVELOPMENT`, `REFACTOR`, `EXPLORATION`
- **Ranking factors**: confidence, semantic similarity, recency, centrality, session relevance
- **Context compression**: function-level, cluster-level, path-level summaries

## Installation

### From source (recommended currently)

```bash
git clone https://github.com/vinaco/code-atlas.git
cd code-atlas
npm install
npm run build
npm link
```

### Node requirement

- Node.js `>= 18`

## Quick Start

### 1) Index a repository

```bash
code-atlas analyze /absolute/path/to/your-repo
```

### 2) Verify indexed repos

```bash
code-atlas list
```

### 3) Start MCP server

```bash
code-atlas mcp
```

When MCP starts successfully, process stays alive and waits for MCP client requests over stdio.

## CLI Commands

```bash
# Index repository
code-atlas analyze /path/to/repo

# List indexed repositories
code-atlas list

# Status (basic placeholder currently)
code-atlas status

# Start MCP server (stdio)
code-atlas mcp

# Initialize CodeAtlas workflow for AI provider (cursor, opencode)
code-atlas init --provider cursor
code-atlas init --provider opencode

# Options
code-atlas init --provider cursor --force   # overwrite existing rules
code-atlas init --provider cursor --dry-run  # preview without writing
```

## MCP Integration

Add this server to your MCP config:

```json
{
  "mcpServers": {
    "code-atlas": {
      "command": "code-atlas",
      "args": ["mcp"]
    }
  }
}
```

### Available MCP Tools

| Tool | Purpose |
|---|---|
| `query` | Query symbols with intent-aware hybrid ranking |
| `auto_context` | Detect intent and return compressed context |
| `context` | Get incoming/outgoing graph context for a symbol |
| `impact` | Analyze transitive impact of a symbol change |
| `detect_changes` | Detect changed files / impacted symbols |
| `rename` | Safe symbol rename support |
| `cypher` | Run raw Cypher query |
| `list_repos` | List indexed repositories |

## Cursor Usage Guide

### 1) Configure MCP in Cursor

Add this in Cursor MCP config:

```json
{
  "mcpServers": {
    "code-atlas": {
      "command": "code-atlas",
      "args": ["mcp"]
    }
  }
}
```

### 2) Index the target repository

```bash
code-atlas analyze /absolute/path/to/repo
```

### 3) Verify repository is available

```bash
code-atlas list
```

### 4) Use from Cursor chat

Ask Cursor to call CodeAtlas MCP tools directly, for example:
- "Use `auto_context` with session `cursor-auth` and focus `auth token refresh flow`."
- "Use `query` for `UserService` in this repo and show top 10 relevant symbols."
- "Use `impact` for `AuthService.login` with maxDepth 3."

---

## Practical Use Cases

## 1) Debug production issue quickly

**Situation**: You got an error stack around `AuthService.login`.

**Flow**:
1. Run `query` with error/function keywords.
2. Run `context` on matched symbol.
3. Run `impact` before patching.

**Result**: You see call chain and dependent symbols before touching code.

## 2) Implement new feature safely

**Situation**: Add new payment flow.

**Flow**:
1. Use `query` for existing payment/auth patterns.
2. Use `auto_context` with session + focus prompt.
3. Use `impact` to estimate blast radius of changes.

**Result**: Faster implementation with consistent architecture.

## 3) Refactor with confidence

**Situation**: Rename shared service/class used across modules.

**Flow**:
1. Run `query` and `context` to collect references.
2. Use `rename` tool for controlled rename.
3. Run `impact` to validate downstream effects.

**Result**: Lower chance of missing hidden references.

## 4) Review recent repository changes

**Situation**: You need a quick understanding of what changed.

**Flow**:
1. Run `detect_changes` for latest diff scope.
2. Run `auto_context` to compress affected areas.
3. Dive into `context` for highest-risk nodes.

**Result**: Structured change review in minutes.

## 5) Onboard to a new codebase

**Situation**: First day on unfamiliar repo.

**Flow**:
1. Index repo with `analyze`.
2. Ask MCP client to run `query` for key domains (auth, db, queue, api).
3. Use `auto_context` repeatedly for subsystem overviews.

**Result**: Rapid mental model of architecture and hot paths.

---

## Suggested Daily Workflow

1. `code-atlas analyze /repo` after major changes.
2. Keep `code-atlas mcp` running during coding session.
3. Use `auto_context` for exploration and debugging.
4. Use `impact` before large refactors.

## Data Paths

By default, CodeAtlas stores data under:

- Registry: `~/.code-atlas/registry.json`
- Graph data: `~/.code-atlas/graph/*`

## Troubleshooting

### `analyze` fails with Kuzu parser/schema errors

- Rebuild latest code: `npm run build`
- Re-run analyze with absolute repo path
- Ensure you are using a clean local graph store if schema changed

### `mcp` prints placeholder message

- Ensure you rebuilt after pulling latest code: `npm run build`
- Re-run with `node dist/cli/index.js mcp`

### MCP client cannot connect

- Verify MCP config command/args
- Ensure `code-atlas mcp` process is alive

## Architecture (High-level)

```text
CLI / MCP
  -> Query + Intent + Session + Ranking
  -> Context Compression
  -> KuzuDB Storage
  -> Parser / Graph Builder
```

## Development

```bash
npm run build
npm test
```

## License

MIT
