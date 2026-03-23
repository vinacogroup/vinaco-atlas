# CodeAtlas Implementation Plan

**Created:** 2026-03-24  
**Status:** Active  
**Spec:** `docs/superpowers/specs/2026-03-24-code-atlas-design.md`

---

## Overview

Implement CodeAtlas - a code intelligence engine that builds knowledge graphs from codebases and exposes them through MCP tools for AI agents.

**Core Value:** Precomputed relational intelligence with LLM-enhanced indexing and automatic context retrieval.

---

## Implementation Phases

### Phase 1: MVP (Core Infrastructure)
**Goal:** Basic indexing pipeline + MCP server  
**Duration:** ~2-3 weeks  
**Deliverables:**
- AST Parser (Tree-sitter for TypeScript/JavaScript)
- Graph Builder (cross-file linking, confidence scoring)
- KuzuDB storage layer
- MCP server with 7 basic tools
- CLI commands (analyze, list, status, clean)

### Phase 2: Intelligence Layer
**Goal:** LLM-enhanced indexing  
**Duration:** ~1-2 weeks  
**Deliverables:**
- LLM Indexer (summaries, tags, embeddings)
- Incremental indexing (git-diff based)
- Session memory tracking

### Phase 3: Smart Context
**Goal:** Intent-aware context retrieval  
**Duration:** ~1-2 weeks  
**Deliverables:**
- Intent Engine (DEBUG/FEATURE/REFACTOR/EXPLORATION)
- Ranking Layer (5-factor scoring)
- Auto_context tool
- Context compression

### Phase 4: Scale & Polish
**Goal:** Production-ready  
**Duration:** ~1 week  
**Deliverables:**
- Cross-repo awareness
- Performance optimization
- Documentation
- Testing

---

## Detailed Task Breakdown

See individual phase files:
- `phase-01-mvp.md` - Core infrastructure
- `phase-02-intelligence.md` - LLM indexing
- `phase-03-smart-context.md` - Intent & ranking
- `phase-04-scale.md` - Production readiness

---

## Tech Stack

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Runtime | Node.js 18+ | Native tree-sitter bindings, KuzuDB support |
| Parser | Tree-sitter | Industry standard, 30+ languages |
| Graph DB | KuzuDB | Embedded, WASM support, vector indexing |
| Embeddings | OpenAI text-embedding-3-small | Cost-effective, 1536-dim |
| LLM (indexing) | 9Router → gpt-4.1-mini | Cheap, batch-friendly |
| LLM (runtime) | 9Router → claude-3.7-sonnet | Strong reasoning |
| MCP | @modelcontextprotocol/sdk | Standard protocol |
| CLI | Commander.js | Popular, well-documented |

---

## Project Structure

```
code-atlas/
├── src/
│   ├── parser/           # AST parsing (tree-sitter)
│   ├── graph/            # Graph builder & KuzuDB
│   ├── indexer/          # LLM indexer
│   ├── query/            # Query engine
│   ├── context/          # Context engine
│   ├── mcp/              # MCP server
│   ├── cli/              # CLI commands
│   └── utils/            # Shared utilities
├── tests/
├── docs/
├── plans/
└── package.json
```

---

## Dependencies

### Core
- `tree-sitter` - AST parsing
- `tree-sitter-typescript` - TypeScript grammar
- `kuzu` - Graph database
- `@modelcontextprotocol/sdk` - MCP protocol
- `commander` - CLI framework
- `openai` - LLM API client

### Development
- `typescript` - Type safety
- `vitest` - Testing
- `eslint` - Linting
- `prettier` - Formatting

---

## Development Workflow

1. **Setup:**
   ```bash
   npm install
   npm run build
   ```

2. **Development:**
   ```bash
   npm run dev          # Watch mode
   npm run test         # Run tests
   npm run lint         # Check code
   ```

3. **Testing:**
   ```bash
   npm run test:unit    # Unit tests
   npm run test:e2e     # End-to-end tests
   ```

4. **Local testing:**
   ```bash
   npm link             # Link globally
   code-atlas analyze . # Test on current repo
   ```

---

## Success Criteria

### Phase 1 (MVP)
- [ ] Can parse TypeScript/JavaScript files
- [ ] Builds graph with IMPORTS/CALLS/EXTENDS edges
- [ ] Stores in KuzuDB
- [ ] MCP server responds to basic queries
- [ ] CLI commands work

### Phase 2 (Intelligence)
- [ ] LLM generates summaries for functions
- [ ] Incremental indexing works (git-diff)
- [ ] Session memory tracks queries

### Phase 3 (Smart Context)
- [ ] Intent detection works for 4 types
- [ ] Ranking produces relevant results
- [ ] Auto_context suggests useful code

### Phase 4 (Scale)
- [ ] Handles multiple repos
- [ ] Performance acceptable (<5s for medium repos)
- [ ] Documentation complete
- [ ] Tests pass

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Tree-sitter complexity | Start with simple extraction, iterate |
| KuzuDB learning curve | Use examples from GitNexus |
| LLM cost | Use cheap models, batch requests |
| Performance | Profile early, optimize hot paths |
| Scope creep | Stick to phases, defer nice-to-haves |

---

## Next Steps

1. Read Phase 1 plan: `phase-01-mvp.md`
2. Set up project structure
3. Install dependencies
4. Start with AST Parser implementation

---

**Plan Status:** Ready for implementation  
**Estimated Total Duration:** 5-8 weeks  
**Team Size:** 1 developer (with AI assistance)