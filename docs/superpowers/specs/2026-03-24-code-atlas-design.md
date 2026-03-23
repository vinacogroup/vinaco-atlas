# CodeAtlas - Code Graph Tool for AI Agents

**Version:** 1.0  
**Date:** 2026-03-24  
**Status:** Design Draft

---

## 1. Overview

### 1.1 Problem Statement

AI coding agents (Claude Code, Cursor, Windsurf, etc.) lack structural understanding of codebases. They operate on isolated files without knowing:
- What functions/classes depend on a given symbol
- The execution flow from entry points
- Implicit architectural boundaries (clusters)
- Which changes might cause breaking changes

This leads to:
- Missing context → broken code shipping
- Excessive token consumption for exploration
- Time wasted on understanding code structure

### 1.2 Solution

**CodeAtlas** is a client-side code intelligence engine that builds a knowledge graph from any codebase and exposes it through MCP tools for AI agents.

Core innovation: **Precomputed relational intelligence** with LLM-enhanced indexing and automatic context retrieval.

### 1.3 Goals

| Priority | Goal |
|----------|------|
| 🥇 | Smart context auto-retrieval when agent starts working |
| 🥇 | Pre-computed summaries for all functions/modules |
| 🥇 | Confidence scoring for relationships |
| 🥈 | LLM-named semantic clustering |
| 🥉 | Cross-repo awareness for scalability |

---

## 2. Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        LLM Agent                                 │
│                    (Claude Code, Cursor)                        │
└─────────────────────────────┬───────────────────────────────────┘
                              │ MCP
┌─────────────────────────────▼───────────────────────────────────┐
│                     Context Engine                               │
│  ├─ Intent Engine (DEBUG / FEATURE / REFACTOR / EXPLORATION)   │
│  ├─ Ranking Layer (confidence + semantic + recency + centrality)│
│  └─ Context Compression (multi-level summaries)                │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                     Query Engine                                 │
│  ├─ Hybrid Retrieval (semantic → expand → re-rank → prune)      │
│  ├─ Graph Traversal (BFS/DFS với depth limits)                  │
│  └─ Session Memory (last queries, focus, errors)               │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                      Graph DB (KuzuDB)                           │
│  Nodes: File, Function, Class, Module, Interface                │
│  Edges: IMPORTS, CALLS, EXTENDS, IMPLEMENTS, CONTAINS          │
│  Properties: confidence, summary, tags, embedding, cluster_id   │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                    LLM Indexer                                   │
│  - Summaries (per function/module)                             │
│  - Tags (auto-tag via LLM)                                      │
│  - Embeddings (vector representations)                          │
│  - Semantic cluster naming (LLM-generated)                     │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│               Incremental Indexer                                │
│  - File hash tracking                                           │
│  - Dependency invalidation                                      │
│  - Partial graph rebuild (git-diff based)                      │
└─────────────────────────────┬───────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────┐
│                    AST Parser (Tree-sitter)                     │
│  Language: TypeScript/JavaScript (Phase 1)                      │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Component Details

#### 2.2.1 AST Parser Layer

**Input:** Source files (.ts, .tsx, .js, .jsx)  
**Output:** Symbol definitions + references  
**Technology:** Tree-sitter with TypeScript grammar  
**Extraction:**

- Function declarations (name, parameters, return type)
- Class declarations (name, methods, properties, extends, implements)
- Import/export statements (source, specifiers)
- Type annotations (interfaces, types, enums)
- Variable declarations

#### 2.2.2 Graph Builder

**Cross-file linking:**
- Resolve import paths → actual symbols
- Build call graph (who calls whom)
- Build import graph (who imports whom)

**Confidence scoring:**
- 100%: Direct import/call with exact match
- 80%: Type annotation match
- 60%: Fuzzy name match (heuristic)
- 40%: Structural similarity

#### 2.2.3 LLM Indexer

**Task-aware model routing via 9Router:**

```yaml
indexing:
  provider: 9router
  strategy:
    primary: openai/gpt-4.1-mini
    fallback: openai/gpt-4o-mini
  temperature: 0.2
  max_tokens: 512

tasks:
  - name: summarization
    model: cheap
    description: Generate function/module summaries
  
  - name: tagging
    model: cheap
    description: Auto-tag modules (auth, database, api)
  
  - name: clustering
    model: mid-tier
    description: Name functional clusters
  
  - name: embedding
    model: cheap
    description: Generate vector embeddings
```

**Outputs per node:**
- `summary`: 1-2 sentence description
- `tags`: Array of semantic tags
- `embedding`: 1536-dim vector (for semantic search)
- `cluster_name`: Human-readable cluster identifier

#### 2.2.4 Incremental Indexer

**Flow:**
```
1. Git diff → changed files list
2. For each changed file:
   a. Check file hash → unchanged? Skip
   b. Re-parse → new AST
   c. Update nodes in graph DB
   d. Invalidate dependent nodes (reverse dependencies)
   e. Re-run LLM indexing for affected nodes
3. Commit changes to graph
```

**Tracking:**
- File hash map: `{filepath: hash}`
- Dependency graph: `{file: [dependent_files]}`
- Last indexed timestamp

#### 2.2.5 Query Engine

**Hybrid Retrieval Flow:**

```
1. Semantic search → top K nodes (embedding similarity)
2. Graph expansion → add CALLS/IMPORTS neighbors
3. Re-rank → scoring function
4. Prune → token budget limit
5. Return context bundle
```

**Scoring function:**
```
score = w1 * confidence 
      + w2 * semantic_similarity 
      + w3 * recency 
      + w4 * graph_centrality 
      + w5 * session_relevance

where:
- w1 = 0.3 (confidence from graph)
- w2 = 0.2 (embedding similarity)
- w3 = 0.1 (recently accessed)
- w4 = 0.2 (degree centrality in graph)
- w5 = 0.2 (matches session focus)
```

#### 2.2.6 Context Engine

**Intent Detection:**

| Intent | Strategy |
|--------|----------|
| DEBUG | Trace call chain from entry point, find error-prone nodes |
| FEATURE_DEVELOPMENT | Find related modules, show dependencies |
| REFACTOR | Show impact graph, high-coupling nodes |
| EXPLORATION | Summarize clusters, entry points, main flows |

**Multi-level Compression:**

| Level | Content | Use Case |
|-------|---------|----------|
| Function | Summary + key params | Detailed analysis |
| Cluster | Module summary + member count | High-level understanding |
| Path | Execution flow explanation | Debugging |

**Session Memory:**
- Last N queried nodes
- Current focus module
- Recent errors observed
- Used to bias ranking and avoid redundant queries

---

## 3. Data Model

### 3.1 Graph Schema (KuzuDB)

**Nodes:**

```typescript
// File node
{
  id: string,           // unique identifier
  type: "File",
  path: string,         // relative path
  language: string,     // ts, js, tsx, jsx
  hash: string,         // content hash
  summary: string,      // LLM-generated
  tags: string[],       // auto-tagged
  cluster_id: string,   // parent cluster
  created_at: timestamp,
  updated_at: timestamp
}

// Symbol nodes (Function, Class, Module, Interface)
{
  id: string,
  type: "Function" | "Class" | "Module" | "Interface",
  name: string,
  file_id: string,
  line_start: number,
  line_end: number,
  signature: string,   // function signature
  summary: string,      // LLM-generated
  tags: string[],
  embedding: float[],  // 1536-dim vector
  confidence: number,  // 0-1
  cluster_id: string,
  created_at: timestamp,
  updated_at: timestamp
}
```

**Edges:**

```typescript
{
  src_id: string,
  tgt_id: string,
  type: "IMPORTS" | "CALLS" | "EXTENDS" | "IMPLEMENTS" | "CONTAINS",
  confidence: number,    // relationship confidence
  line: number,         // source line number
  created_at: timestamp
}
```

### 3.2 Index Storage

- Graph DB: `~/.code-atlas/graph/` (KuzuDB files)
- Embeddings: `~/.code-atlas/embeddings/` (vector store)
- Config: `~/.code-atlas/config.yaml`
- Registry: `~/.code-atlas/registry.json` (indexed repos)

---

## 4. MCP Tools

### 4.1 Exposed Tools (7 + 1 new)

| Tool | Description | Parameters |
|------|-------------|------------|
| `list_repos` | List all indexed repositories | - |
| `query` | Hybrid search (keyword + semantic + graph) | `query`, `repo?`, `limit?` |
| `context` | 360° view of a symbol | `name`, `repo?` |
| `impact` | Blast radius analysis | `target`, `direction?`, `minConfidence?`, `repo?` |
| `detect_changes` | Pre-commit impact analysis | `scope?`, `repo?` |
| `rename` | Multi-file coordinated rename | `oldName`, `newName`, `repo?`, `dryRun?` |
| `cypher` | Raw graph queries | `query`, `repo?` |
| `auto_context` | Auto-suggest relevant context for current task | `intent?`, `focus?`, `repo?` |

### 4.2 Resource Endpoints

| Resource | Description |
|----------|-------------|
| `codeatlas://repos` | List all indexed repositories |
| `codeatlas://repo/{name}/stats` | Codebase statistics |
| `codeatlas://repo/{name}/clusters` | All functional clusters |
| `codeatlas://repo/{name}/cluster/{id}` | Cluster members |
| `codeatlas://repo/{name}/processes` | Execution flows |
| `codeatlas://repo/{name}/schema` | Graph schema |

### 4.3 Prompts

| Prompt | Description |
|--------|-------------|
| `detect_impact` | Pre-commit change analysis |
| `generate_map` | Architecture documentation with diagrams |

---

## 5. CLI Commands

```bash
code-atlas setup                    # Configure MCP for editors (one-time)
code-atlas analyze [path]           # Index a repository
code-atlas analyze --force          # Force full re-index
code-atlas analyze --incr           # Incremental (git-diff based)
code-atlas mcp                      # Start MCP server (stdio)
code-atlas serve                    # Start HTTP server (for web UI)
code-atlas list                     # List indexed repositories
code-atlas status                   # Show index status
code-atlas clean [repo]             # Delete index for repo
code-atlas clean --all --force      # Delete all indexes
```

---

## 6. Integration

### 6.1 MCP Configuration

**Claude Code:**
```bash
claude mcp add code-atlas -- npx -y code-atlas mcp
```

**Cursor:**
```json
{
  "mcpServers": {
    "code-atlas": {
      "command": "npx",
      "args": ["-y", "code-atlas", "mcp"]
    }
  }
}
```

**OpenCode:**
```json
{
  "mcp": {
    "code-atlas": {
      "command": "npx",
      "args": ["-y", "code-atlas", "mcp"]
    }
  }
}
```

---

## 7. Comparison with GitNexus

| Feature | GitNexus | CodeAtlas |
|---------|----------|-----------|
| **Parsing** | Tree-sitter (12 languages) | Tree-sitter (TS/JS first, expandable) |
| **Graph DB** | KuzuDB | KuzuDB |
| **Summaries** | ❌ | ✅ Pre-computed via LLM |
| **Auto context** | Basic query | ✅ Intent-aware + Session memory |
| **Semantic clustering** | Algorithm only | ✅ LLM-named clusters |
| **Incremental indexing** | ❌ | ✅ Git-diff based |
| **Confidence scoring** | Basic | ✅ Enhanced (5 factors) |
| **Cross-repo** | Limited | ✅ Full support |
| **Model routing** | Fixed model | ✅ Task-aware via 9Router |

---

## 8. Error Handling

| Scenario | Handling |
|----------|----------|
| Parse failure | Log + skip file, continue with rest |
| LLM failure | Fallback to algorithmic summaries |
| Graph DB error | Retry with exponential backoff |
| Invalid query | Return helpful error message |
| Large file | Chunk + process sequentially |

---

## 9. Roadmap

### Phase 1: MVP (Core)
- [ ] AST Parser (Tree-sitter TS/JS)
- [ ] Graph Builder
- [ ] Basic KuzuDB storage
- [ ] MCP server with 7 tools
- [ ] CLI commands

### Phase 2: Intelligence
- [ ] LLM Indexer (summaries, tags)
- [ ] Incremental indexing
- [ ] Session memory

### Phase 3: Smart Context
- [ ] Intent Engine
- [ ] Ranking Layer
- [ ] Auto_context tool

### Phase 4: Scale
- [ ] Cross-repo awareness
- [ ] Web UI (optional)
- [ ] More languages

---

## 10. Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js |
| Parser | Tree-sitter (native) |
| Graph DB | KuzuDB (native) |
| Embeddings | OpenAI text-embedding-3-small |
| LLM (indexing) | 9Router → gpt-4.1-mini |
| LLM (runtime) | 9Router → claude-3.7-sonnet |
| Interface | MCP Server + CLI |

---

**Document Version:** 1.0  
**Created:** 2026-03-24  
**Status:** Pending Review