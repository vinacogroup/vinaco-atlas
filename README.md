# CodeAtlas

> Map your entire codebase for AI agents

CodeAtlas is a code intelligence engine that builds knowledge graphs from codebases and exposes them through MCP tools for AI agents.

## Features

- 🧠 **LLM-Enhanced Indexing** - Pre-computed summaries, tags, and embeddings
- 🎯 **Intent-Aware Context** - Automatically detects DEBUG/FEATURE/REFACTOR/EXPLORATION
- 📊 **Smart Ranking** - 5-factor scoring (confidence, semantic, recency, centrality, session)
- ⚡ **Incremental Indexing** - Git-diff based, only re-index changed files
- 🔗 **Cross-Repo Awareness** - Query across multiple repositories
- 🤖 **MCP Integration** - Works with Claude Code, Cursor, OpenCode
- 💾 **Query Caching** - 5-minute TTL cache for fast repeated queries
- 🔄 **Connection Pooling** - Efficient KuzuDB connection management

## Quick Start

```bash
# Install
npm install -g code-atlas

# Index your repo
cd /path/to/your/repo
code-atlas analyze

# Start MCP server
code-atlas mcp
```

## Installation

### From npm

```bash
npm install -g code-atlas
```

### From source

```bash
git clone https://github.com/vinaco/code-atlas.git
cd code-atlas
npm install
npm run build
npm link
```

## Usage

### CLI Commands

```bash
# Analyze and index a repository
code-atlas analyze /path/to/repo

# List indexed repositories
code-atlas list

# Start MCP server
code-atlas mcp

# Query symbols
code-atlas query "functionName"

# Get context around a symbol
code-atlas context "SymbolName"
```

### MCP Integration

Add to your MCP configuration:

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

#### Available MCP Tools

| Tool | Description |
|------|-------------|
| `query` | Search symbols by name with intent-aware ranking |
| `context` | Get symbol context with related nodes |
| `auto_context` | Proactive context retrieval based on intent |
| `impact` | Analyze change impact |
| `detect_changes` | Detect changes since last index |
| `cypher` | Execute custom Cypher queries |
| `list_repos` | List indexed repositories |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI / MCP                            │
├─────────────────────────────────────────────────────────────┤
│  Query Engine    │  Intent Detector  │  Session Memory     │
│  (Hybrid + Rank) │  (4 intents)      │  (recency/session) │
├─────────────────────────────────────────────────────────────┤
│            Context Compression (3 levels)                    │
├─────────────────────────────────────────────────────────────┤
│                   KuzuDB Storage                           │
├─────────────────────────────────────────────────────────────┤
│              TreeSitter Parser + LLM Indexer                │
└─────────────────────────────────────────────────────────────┘
```

## Intent Detection

CodeAtlas automatically classifies queries into 4 intent types:

| Intent | Keywords | Strategy |
|--------|----------|----------|
| `DEBUG` | bug, error, fix, crash | Deep traversal, include tests |
| `FEATURE_DEVELOPMENT` | add, create, implement | Breadth-first, priority imports |
| `REFACTOR` | refactor, rename, move | Include tests, track dependencies |
| `EXPLORATION` | what is, how does | Shallow traversal, focus imports |

## Smart Ranking

Results are ranked using 5 factors:

1. **Confidence** (30%) - Symbol signature quality
2. **Semantic Similarity** (20%) - Name/keyword matching
3. **Recency** (10%) - Recently accessed in session
4. **Centrality** (20%) - Graph importance (degree)
5. **Session Relevance** (20%) - Query history correlation

## Configuration

```json
{
  "registry": "~/.code-atlas/registry.json",
  "graphDir": "~/.code-atlas/graph",
  "cacheTtl": 300000,
  "maxConnections": 5
}
```

## Documentation

- [Architecture](docs/architecture.md)
- [MCP Integration](docs/mcp-integration.md)
- [API Reference](docs/api-reference.md)

## License

MIT
