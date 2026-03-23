# Phase 4: Scale & Polish

**Duration:** 1 week  
**Goal:** Production-ready with cross-repo support, optimization, and documentation

---

## Overview

Final phase to make CodeAtlas production-ready:
- Cross-repo awareness and management
- Performance optimization
- Comprehensive documentation
- Testing and quality assurance
- Deployment preparation

---

## Tasks

### 1. Cross-Repo Awareness

**Location:** `src/multi-repo/`

#### 1.1 Multi-Repo Manager
**File:** `src/multi-repo/MultiRepoManager.ts`

```typescript
export interface RepoMetadata {
  id: string;
  name: string;
  path: string;
  indexedAt: number;
  symbolCount: number;
  fileCount: number;
  language: string[];
}

export class MultiRepoManager {
  private registryPath = '~/.code-atlas/registry.json';
  private repos: Map<string, RepoMetadata> = new Map();
  
  async load() {
    try {
      const data = await fs.readFile(this.registryPath, 'utf-8');
      const entries = JSON.parse(data);
      this.repos = new Map(Object.entries(entries));
    } catch {
      // Registry doesn't exist yet
    }
  }
  
  async save() {
    const data = JSON.stringify(Object.fromEntries(this.repos), null, 2);
    await fs.writeFile(this.registryPath, data, 'utf-8');
  }
  
  register(metadata: RepoMetadata) {
    this.repos.set(metadata.id, metadata);
  }
  
  unregister(repoId: string) {
    this.repos.delete(repoId);
  }
  
  list(): RepoMetadata[] {
    return Array.from(this.repos.values());
  }
  
  get(repoId: string): RepoMetadata | undefined {
    return this.repos.get(repoId);
  }
}
```

#### 1.2 Cross-Repo Query
**File:** `src/multi-repo/CrossRepoQuery.ts`

```typescript
export class CrossRepoQuery {
  private repoManager: MultiRepoManager;
  
  async queryAcrossRepos(query: string, repoIds?: string[]): Promise<Map<string, Node[]>> {
    const repos = repoIds
      ? repoIds.map(id => this.repoManager.get(id)).filter(Boolean)
      : this.repoManager.list();
    
    const results = new Map<string, Node[]>();
    
    // Query each repo in parallel
    await Promise.all(
      repos.map(async (repo) => {
        const storage = this.getStorage(repo!.id);
        const nodes = await storage.query(`
          MATCH (s:Symbol)
          WHERE s.name CONTAINS '${query}'
          RETURN s
          LIMIT 10
        `);
        
        results.set(repo!.name, nodes.rows);
      })
    );
    
    return results;
  }
  
  async findCrossRepoReferences(symbolName: string): Promise<CrossRepoReference[]> {
    // Find where a symbol from one repo is used in another
    const repos = this.repoManager.list();
    const references: CrossRepoReference[] = [];
    
    for (const repo of repos) {
      const storage = this.getStorage(repo.id);
      
      // Find imports from other repos
      const imports = await storage.query(`
        MATCH (s:Symbol)-[:IMPORTS]->(target:Symbol)
        WHERE target.name = '${symbolName}'
        AND target.filePath LIKE 'node_modules/%'
        RETURN s, target
      `);
      
      references.push(...imports.rows);
    }
    
    return references;
  }
}
```

---

### 2. Performance Optimization

**Location:** `src/optimization/`

#### 2.1 Query Cache
**File:** `src/optimization/QueryCache.ts`

```typescript
export class QueryCache {
  private cache: Map<string, { result: any; timestamp: number }> = new Map();
  private ttl = 5 * 60 * 1000; // 5 minutes
  
  get(key: string): any | null {
    const entry = this.cache.get(key);
    
    if (!entry) return null;
    
    // Check if expired
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.result;
  }
  
  set(key: string, result: any) {
    this.cache.set(key, {
      result,
      timestamp: Date.now(),
    });
  }
  
  clear() {
    this.cache.clear();
  }
  
  // Generate cache key from query params
  static generateKey(params: any): string {
    return JSON.stringify(params);
  }
}
```

#### 2.2 Batch Embedding Generator
**File:** `src/optimization/BatchEmbeddingGenerator.ts`

```typescript
export class BatchEmbeddingGenerator {
  private llmClient: LLMClient;
  private batchSize = 100; // OpenAI supports up to 2048
  
  async generateBatch(texts: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];
    
    for (let i = 0; i < texts.length; i += this.batchSize) {
      const batch = texts.slice(i, i + this.batchSize);
      
      const response = await this.llmClient.embeddings.create({
        model: 'text-embedding-3-small',
        input: batch,
      });
      
      embeddings.push(...response.data.map(d => d.embedding));
    }
    
    return embeddings;
  }
}
```

#### 2.3 Connection Pool
**File:** `src/optimization/ConnectionPool.ts`

```typescript
export class ConnectionPool {
  private connections: Map<string, KuzuDBStorage> = new Map();
  private maxConnections = 5;
  private lastAccess: Map<string, number> = new Map();
  private evictionTimeout = 5 * 60 * 1000; // 5 minutes
  
  get(repoId: string): KuzuDBStorage {
    // Evict stale connections
    this.evictStale();
    
    if (!this.connections.has(repoId)) {
      // Create new connection
      if (this.connections.size >= this.maxConnections) {
        this.evictOldest();
      }
      
      const storage = new KuzuDBStorage(this.getDbPath(repoId));
      this.connections.set(repoId, storage);
    }
    
    this.lastAccess.set(repoId, Date.now());
    return this.connections.get(repoId)!;
  }
  
  private evictStale() {
    const now = Date.now();
    
    for (const [repoId, lastTime] of this.lastAccess) {
      if (now - lastTime > this.evictionTimeout) {
        this.connections.get(repoId)?.close();
        this.connections.delete(repoId);
        this.lastAccess.delete(repoId);
      }
    }
  }
  
  private evictOldest() {
    let oldestRepo: string | null = null;
    let oldestTime = Infinity;
    
    for (const [repoId, time] of this.lastAccess) {
      if (time < oldestTime) {
        oldestTime = time;
        oldestRepo = repoId;
      }
    }
    
    if (oldestRepo) {
      this.connections.get(oldestRepo)?.close();
      this.connections.delete(oldestRepo);
      this.lastAccess.delete(oldestRepo);
    }
  }
}
```

---

### 3. Documentation

#### 3.1 README.md
**File:** `README.md`

```markdown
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

## Documentation

- [Installation Guide](docs/installation.md)
- [Usage Guide](docs/usage.md)
- [MCP Integration](docs/mcp-integration.md)
- [Architecture](docs/architecture.md)
- [API Reference](docs/api-reference.md)

## Comparison with GitNexus

| Feature | GitNexus | CodeAtlas |
|---------|----------|-----------|
| Summaries | ❌ | ✅ Pre-computed via LLM |
| Auto context | Basic | ✅ Intent-aware + Session memory |
| Incremental indexing | ❌ | ✅ Git-diff based |
| Model routing | Fixed | ✅ Task-aware via 9Router |

## License

MIT
```

#### 3.2 Usage Guide
**File:** `docs/usage.md`

Complete guide covering:
- Installation
- Basic commands
- MCP setup for different editors
- Query examples
- Best practices
- Troubleshooting

#### 3.3 Architecture Documentation
**File:** `docs/architecture.md`

Detailed architecture documentation:
- Component diagram
- Data flow
- Graph schema
- LLM integration
- Performance considerations

---

### 4. Testing & Quality

#### 4.1 E2E Test Suite
**File:** `tests/e2e/full-workflow.test.ts`

```typescript
describe('CodeAtlas E2E', () => {
  it('should index a TypeScript repo', async () => {
    const testRepo = 'tests/fixtures/sample-ts-repo';
    
    // 1. Analyze
    await analyzeCommand(testRepo, {});
    
    // 2. Verify storage
    const storage = new KuzuDBStorage(getStoragePath(testRepo));
    const symbols = await storage.query('MATCH (s:Symbol) RETURN count(s)');
    expect(symbols.rows[0].count).toBeGreaterThan(0);
    
    // 3. Query via MCP
    const result = await queryTool({
      query: 'authentication',
      repo: testRepo,
      sessionId: 'test-session',
    });
    
    expect(result.results.length).toBeGreaterThan(0);
  });
  
  it('should handle incremental updates', async () => {
    // Test incremental indexing
  });
  
  it('should detect intent correctly', async () => {
    // Test intent detection
  });
});
```

#### 4.2 Performance Benchmarks
**File:** `tests/benchmarks/indexing.bench.ts`

```typescript
describe('Indexing Performance', () => {
  it('should index 1000 files in <30s', async () => {
    const start = Date.now();
    await analyzeCommand('tests/fixtures/large-repo', {});
    const duration = Date.now() - start;
    
    expect(duration).toBeLessThan(30000);
  });
  
  it('should query in <100ms', async () => {
    const start = Date.now();
    await queryTool({ query: 'test', sessionId: 'bench' });
    const duration = Date.now() - start;
    
    expect(duration).toBeLessThan(100);
  });
});
```

---

### 5. Deployment Preparation

#### 5.1 Package Configuration
**File:** `package.json`

```json
{
  "name": "code-atlas",
  "version": "1.0.0",
  "description": "Code intelligence engine for AI agents",
  "main": "dist/index.js",
  "bin": {
    "code-atlas": "dist/cli/index.js"
  },
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "test": "vitest",
    "test:e2e": "vitest run tests/e2e",
    "lint": "eslint src",
    "format": "prettier --write src"
  },
  "keywords": ["code-intelligence", "mcp", "ai-agents", "graph"],
  "author": "Your Name",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourusername/code-atlas"
  }
}
```

#### 5.2 CI/CD Pipeline
**File:** `.github/workflows/ci.yml`

```yaml
name: CI

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      - run: npm install
      - run: npm run build
      - run: npm test
      - run: npm run lint

  publish:
    needs: test
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
          registry-url: 'https://registry.npmjs.org'
      - run: npm install
      - run: npm run build
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

---

## Acceptance Criteria

- [ ] Multi-repo management works
- [ ] Cross-repo queries return results
- [ ] Query cache improves performance
- [ ] Connection pool manages resources
- [ ] Documentation complete
- [ ] E2E tests pass
- [ ] Performance benchmarks meet targets
- [ ] CI/CD pipeline configured
- [ ] Package ready for npm publish

---

## Estimated Effort

| Task | Effort |
|------|--------|
| Cross-Repo Support | 2 days |
| Performance Optimization | 1.5 days |
| Documentation | 1.5 days |
| Testing & QA | 1.5 days |
| Deployment Prep | 0.5 day |
| **Total** | **7 days** |

---

## Performance Targets

| Metric | Target |
|--------|--------|
| Index 1000 files | <30s |
| Query response | <100ms |
| Memory usage | <500MB |
| Incremental update | <5s |

---

## Launch Checklist

- [ ] All phases complete
- [ ] Tests passing (unit + integration + e2e)
- [ ] Documentation complete
- [ ] Performance targets met
- [ ] MCP integration tested with Claude Code, Cursor
- [ ] npm package published
- [ ] GitHub repo public
- [ ] README with examples
- [ ] License file
- [ ] Contributing guidelines

---

## Post-Launch

### Monitoring
- Track usage metrics
- Monitor error rates
- Collect user feedback

### Future Enhancements
- Support more languages (Python, Go, Rust)
- Web UI for visualization
- VS Code extension
- Semantic clustering improvements
- Advanced query DSL

---

**Plan Complete!**  
**Total Estimated Duration:** 5-8 weeks  
**Ready for implementation**