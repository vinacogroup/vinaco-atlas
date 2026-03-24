# CodeAtlas - Brainstorming Session Summary

**Date:** 2026-03-24  
**Session Duration:** ~2 hours  
**Participants:** User + AI Assistant

---

## 1. Initial Problem Statement

**Context:** Developers và AI agents mất nhiều thời gian đọc hiểu source code, thường xuyên miss context, tốn token.

**Inspiration:** GitNexus - một code graph tool chạy client-side, giúp AI agents hiểu codebase thông qua knowledge graph.

**Goal:** Tạo một standalone tool mới, cải tiến GitNexus với focus vào agent context enhancement.

---

## 2. Requirements Gathering

### 2.1 Use Case Priority

**Primary (🥇):**
1. Auto-analyze project structure khi agent bắt đầu
2. Query relationships (functions, classes, files)
3. Impact analysis cho feature implementation
4. Debug với call chain tracing

**Secondary (🥈):**
- LLM-named semantic clustering

**Tertiary (🥉):**
- Cross-repo awareness

### 2.2 Technical Constraints

- **Deployment:** Local-only (no cloud)
- **Language Support:** TypeScript/JavaScript first
- **Target Users:** AI agents (Claude Code, Cursor, Windsurf, OpenCode)

### 2.3 Key Improvements Over GitNexus

| Feature | GitNexus | CodeAtlas (Target) |
|---------|----------|-------------------|
| Graph query | Basic | ✅ Smarter with intent-awareness |
| Context retrieval | Manual | ✅ Automatic + proactive |
| Summaries | ❌ | ✅ Pre-computed via LLM |
| Incremental indexing | ❌ | ✅ Git-diff based |
| Model routing | Fixed | ✅ Task-aware via 9Router |

---

## 3. Research Phase

### 3.1 GitNexus Analysis

**Core Innovation:** Precomputed relational intelligence
- 7-phase indexing pipeline
- 7 MCP tools (query, context, impact, detect_changes, rename, cypher, generate_map)
- KuzuDB for graph storage
- Tree-sitter for parsing

**Limitations Identified:**
- No LLM-enhanced indexing
- No automatic context retrieval
- No incremental indexing
- Basic confidence scoring

### 3.2 Alternative Tools Research

**SourceGraph/Cody:**
- Enterprise-grade, search-first architecture
- Repo-level Semantic Graph (RSG)
- Self-hosted deployment

**LSP-based Tools:**
- stakgraph: Tree-sitter + LSP + Neo4j
- Precise symbol resolution

**Tree-sitter MCP:**
- Exposes tree-sitter to AI via MCP
- Sub-100ms search results

### 3.3 Key Insights

1. **Precomputed intelligence > Runtime computation**
   - Smaller models work better with precomputed context
   - Token efficiency improves dramatically

2. **Graph + Vector = Hybrid retrieval**
   - Semantic search → Graph expansion → Re-rank
   - Best of both worlds

3. **Intent-awareness is critical**
   - DEBUG vs FEATURE vs REFACTOR need different strategies
   - Context relevance depends on intent

---

## 4. Architecture Design

### 4.1 Approach Selection

**Options Considered:**
- A) Incremental (GitNexus-based + enhancements)
- B) Greenfield (build from scratch)
- C) Hybrid (GitNexus parsing + custom LLM layer)

**Selected:** Approach B (Greenfield)
- Full control over architecture
- Optimized for our use cases
- No dependency on GitNexus

### 4.2 Architecture Layers (Bottom-up)

```
1. AST Parser (Tree-sitter)
   ↓
2. Graph Builder (cross-file linking, confidence scoring)
   ↓
3. Incremental Indexer (git-diff based)
   ↓
4. LLM Indexer (summaries, tags, embeddings, clusters)
   ↓
5. Graph DB (KuzuDB)
   ↓
6. Query Engine (hybrid retrieval, graph traversal, session memory)
   ↓
7. Context Engine (intent detection, ranking, compression)
   ↓
8. MCP Server (8 tools)
```

### 4.3 Critical Improvements Added

**From Architecture Review:**

1. **Incremental Indexing** (REQUIRED)
   - File hash tracking
   - Dependency invalidation
   - Partial graph rebuild

2. **Intent Engine** (Inside Context Engine)
   - Detect: DEBUG / FEATURE_DEVELOPMENT / REFACTOR / EXPLORATION
   - Strategy per intent type

3. **Ranking Layer** (CRITICAL)
   - 5-factor scoring: confidence + semantic + recency + centrality + session
   - Determines context relevance

4. **True Hybrid Retrieval**
   - Semantic search → Expand via graph → Re-rank → Prune by token budget

5. **Multi-level Compression**
   - Function level: Full summaries
   - Cluster level: Module summaries
   - Path level: Execution flow explanation

6. **Session-aware Memory**
   - Track last queries, focus module, recent errors
   - Bias ranking based on session context

---

## 5. Tech Stack Decisions

### 5.1 Core Technologies

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Runtime | Node.js 18+ | Native tree-sitter, KuzuDB support |
| Parser | Tree-sitter | Industry standard, 30+ languages |
| Graph DB | KuzuDB | Embedded, WASM support, vector indexing |
| Embeddings | OpenAI text-embedding-3-small | Cost-effective, 1536-dim |
| MCP | @modelcontextprotocol/sdk | Standard protocol |

### 5.2 LLM Strategy with 9Router

**Indexing Phase (Offline):**
```yaml
provider: 9router
primary: openai/gpt-4.1-mini
fallback: openai/gpt-4o-mini
temperature: 0.2
max_tokens: 512
```

**Runtime (Agent):**
```yaml
provider: 9router
primary: anthropic/claude-3.7-sonnet
fallback: openai/gpt-4.1
temperature: 0.3
```

**Smart Routing:**
- Summarization → cheap model
- Clustering → mid-tier model
- Reasoning → strong model

### 5.3 Cost Estimation

**For medium repo (~1000 functions):**
- Summaries: $0.10
- Tags: $0.10
- Embeddings: $0.01
- **Total: ~$0.21 per full index**

**Incremental updates:** <$0.01

---

## 6. Data Model

### 6.1 Graph Schema (KuzuDB)

**Nodes:**
- File (path, language, hash, summary, tags, cluster_id)
- Symbol (Function, Class, Module, Interface)
  - name, file_id, line_start, line_end, signature
  - summary, tags, embedding, confidence, cluster_id

**Edges:**
- IMPORTS, CALLS, EXTENDS, IMPLEMENTS, CONTAINS
- Properties: confidence, line, created_at

### 6.2 Storage Structure

```
~/.code-atlas/
├── graph/           # KuzuDB files
├── embeddings/      # Vector store
├── config.yaml      # Global config
└── registry.json    # Indexed repos
```

---

## 7. MCP Tools Design

### 7.1 Tool List (8 tools)

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| `list_repos` | List indexed repositories | - |
| `query` | Hybrid search | query, repo?, limit? |
| `context` | 360° symbol view | name, repo? |
| `impact` | Blast radius analysis | target, direction?, minConfidence? |
| `detect_changes` | Pre-commit impact | scope?, repo? |
| `rename` | Multi-file rename | oldName, newName, dryRun? |
| `cypher` | Raw graph queries | query, repo? |
| `auto_context` | **[NEW]** Auto-suggest context | intent?, focus?, repo? |

### 7.2 Resource Endpoints

- `codeatlas://repos`
- `codeatlas://repo/{name}/stats`
- `codeatlas://repo/{name}/clusters`
- `codeatlas://repo/{name}/schema`

---

## 8. Implementation Roadmap

### Phase 1: MVP (Core) - 12.5 days
- AST Parser (Tree-sitter TS/JS)
- Graph Builder (import resolution, call graph)
- KuzuDB storage
- MCP server with 7 basic tools
- CLI commands

### Phase 2: Intelligence - 8 days
- LLM Indexer (summaries, tags, embeddings)
- Incremental indexing (git-diff)
- Session memory

### Phase 3: Smart Context - 10 days
- Intent Engine (4 types)
- Ranking Layer (5 factors)
- Hybrid retrieval pipeline
- Auto_context tool
- Multi-level compression

### Phase 4: Scale & Polish - 7 days
- Cross-repo awareness
- Performance optimization (cache, connection pool)
- Documentation
- Testing & QA
- Deployment prep

**Total Estimated Duration:** 5-8 weeks

---

## 9. Key Design Decisions

### 9.1 Why Greenfield vs Fork?

**Decision:** Build from scratch

**Reasoning:**
- Full control over architecture
- No dependency on GitNexus release cycle
- Optimized for our specific use cases
- Can innovate freely

### 9.2 Why KuzuDB vs Neo4j?

**Decision:** KuzuDB

**Reasoning:**
- Embedded (no separate server)
- WASM support (future web UI)
- Vector indexing built-in
- Lightweight

### 9.3 Why Intent Engine?

**Decision:** Add intent detection layer

**Reasoning:**
- "Relevant context" is undefined without intent
- DEBUG needs call chains, FEATURE needs dependencies
- Dramatically improves context quality

### 9.4 Why 5-Factor Ranking?

**Decision:** Multi-factor scoring

**Reasoning:**
- Confidence alone insufficient
- Semantic similarity catches related code
- Recency prevents stale results
- Centrality identifies important nodes
- Session relevance personalizes results

---

## 10. Project Naming

**Selected Name:** CodeAtlas

**Rationale:**
- Atlas = map of entire codebase
- Matches graph + context concept
- Dev-friendly, memorable
- Scales well for product/SaaS

**Messaging:** "Map your entire codebase for AI agents"

---

## 11. Success Criteria

### Phase 1 (MVP)
- [ ] Parse TypeScript/JavaScript files
- [ ] Build graph with IMPORTS/CALLS/EXTENDS edges
- [ ] Store in KuzuDB
- [ ] MCP server responds to queries
- [ ] CLI commands work

### Phase 2 (Intelligence)
- [ ] LLM generates summaries
- [ ] Incremental indexing works
- [ ] Session memory tracks queries

### Phase 3 (Smart Context)
- [ ] Intent detection works for 4 types
- [ ] Ranking produces relevant results
- [ ] Auto_context suggests useful code

### Phase 4 (Scale)
- [ ] Handles multiple repos
- [ ] Performance <5s for medium repos
- [ ] Documentation complete
- [ ] Tests pass

---

## 12. Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Tree-sitter complexity | Start simple, iterate |
| KuzuDB learning curve | Use GitNexus examples |
| LLM cost | Use cheap models, batch requests |
| Performance | Profile early, optimize hot paths |
| Scope creep | Stick to phases, defer nice-to-haves |

---

## 13. Open Questions (Resolved)

1. ~~Approach: Incremental vs Greenfield?~~ → **Greenfield**
2. ~~Storage: KuzuDB vs Neo4j?~~ → **KuzuDB**
3. ~~LLM Provider?~~ → **9Router with smart routing**
4. ~~Project name?~~ → **CodeAtlas**
5. ~~Output format?~~ → **MCP Server + CLI**

---

## 14. Next Steps

1. ✅ Design specification written
2. ✅ Implementation plan created
3. ✅ Documents committed to git
4. ⏭️ **Start Phase 1 implementation**

---

## 15. References

- GitNexus: https://github.com/abhigyanpatwari/GitNexus
- Tree-sitter: https://tree-sitter.github.io/
- KuzuDB: https://kuzudb.com/
- MCP Protocol: https://modelcontextprotocol.io/
- 9Router: https://9router.com/

---

**Session Status:** Complete  
**Deliverables:** Design spec + 4-phase implementation plan  
**Ready for:** Implementation