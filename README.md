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

## Status

🚧 **Under Development** - Phase 1 (MVP) in progress

## Quick Start

```bash
# Install dependencies
npm install

# Build
npm run build

# Index your repo
code-atlas analyze /path/to/repo

# Start MCP server
code-atlas mcp
```

## Documentation

- [Design Specification](docs/superpowers/specs/2026-03-24-code-atlas-design.md)
- [Implementation Plan](plans/2026-03-24-code-atlas-implementation/plan.md)
- [Brainstorming Session](docs/brainstorming-session-2026-03-24.md)

## Comparison with GitNexus

| Feature | GitNexus | CodeAtlas |
|---------|----------|-----------|
| Summaries | ❌ | ✅ Pre-computed via LLM |
| Auto context | Basic | ✅ Intent-aware + Session memory |
| Incremental indexing | ❌ | ✅ Git-diff based |
| Model routing | Fixed | ✅ Task-aware via 9Router |

## License

MIT
