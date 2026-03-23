# Phase 2: Intelligence Layer

**Duration:** 1-2 weeks  
**Goal:** LLM-enhanced indexing with summaries, tags, and embeddings

---

## Overview

Add intelligence to the graph through LLM-powered analysis:
- Generate summaries for functions/modules
- Auto-tag code with semantic labels
- Create embeddings for semantic search
- Implement incremental indexing
- Add session memory tracking

---

## Tasks

### 1. LLM Indexer Core

**Location:** `src/indexer/`

#### 1.1 LLM Client with 9Router
**File:** `src/indexer/LLMClient.ts`

```typescript
import OpenAI from 'openai';

export class LLMClient {
  private client: OpenAI;
  
  constructor() {
    this.client = new OpenAI({
      baseURL: process.env.NINE_ROUTER_BASE_URL || 'https://api.9router.com/v1',
      apiKey: process.env.NINE_ROUTER_API_KEY,
    });
  }
  
  async generateSummary(code: string, symbolType: string): Promise<string> {
    const response = await this.client.chat.completions.create({
      model: 'openai/gpt-4.1-mini',
      temperature: 0.2,
      max_tokens: 512,
      messages: [
        {
          role: 'system',
          content: 'You are a code documentation expert. Generate concise 1-2 sentence summaries.'
        },
        {
          role: 'user',
          content: `Summarize this ${symbolType}:\n\n${code}`
        }
      ]
    });
    
    return response.choices[0].message.content || '';
  }
  
  async generateTags(code: string, symbolType: string): Promise<string[]> {
    const response = await this.client.chat.completions.create({
      model: 'openai/gpt-4.1-mini',
      temperature: 0.2,
      max_tokens: 100,
      messages: [
        {
          role: 'system',
          content: 'Generate semantic tags for code. Return comma-separated tags only.'
        },
        {
          role: 'user',
          content: `Tags for this ${symbolType}:\n\n${code}`
        }
      ]
    });
    
    const tagsStr = response.choices[0].message.content || '';
    return tagsStr.split(',').map(t => t.trim()).filter(Boolean);
  }
  
  async generateEmbedding(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    
    return response.data[0].embedding;
  }
}
```

#### 1.2 Batch Processor
**File:** `src/indexer/BatchProcessor.ts`

```typescript
export class BatchProcessor {
  private llmClient: LLMClient;
  private batchSize = 10;
  private delayMs = 1000; // Rate limiting
  
  async processBatch<T, R>(
    items: T[],
    processor: (item: T) => Promise<R>
  ): Promise<R[]> {
    const results: R[] = [];
    
    for (let i = 0; i < items.length; i += this.batchSize) {
      const batch = items.slice(i, i + this.batchSize);
      
      const batchResults = await Promise.all(
        batch.map(item => processor(item))
      );
      
      results.push(...batchResults);
      
      // Rate limiting
      if (i + this.batchSize < items.length) {
        await this.delay(this.delayMs);
      }
    }
    
    return results;
  }
  
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

#### 1.3 Symbol Enricher
**File:** `src/indexer/SymbolEnricher.ts`

```typescript
export class SymbolEnricher {
  private llmClient: LLMClient;
  private batchProcessor: BatchProcessor;
  
  async enrichSymbol(symbol: Symbol, sourceCode: string): Promise<EnrichedSymbol> {
    // Extract code snippet
    const code = this.extractCode(sourceCode, symbol.lineStart, symbol.lineEnd);
    
    // Generate summary
    const summary = await this.llmClient.generateSummary(code, symbol.type);
    
    // Generate tags
    const tags = await this.llmClient.generateTags(code, symbol.type);
    
    // Generate embedding
    const embedding = await this.llmClient.generateEmbedding(
      `${symbol.name} ${summary}`
    );
    
    return {
      ...symbol,
      summary,
      tags,
      embedding,
    };
  }
  
  async enrichSymbols(symbols: Symbol[], sourceFiles: Map<string, string>): Promise<EnrichedSymbol[]> {
    return this.batchProcessor.processBatch(
      symbols,
      async (symbol) => {
        const sourceCode = sourceFiles.get(symbol.filePath) || '';
        return this.enrichSymbol(symbol, sourceCode);
      }
    );
  }
  
  private extractCode(source: string, startLine: number, endLine: number): string {
    const lines = source.split('\n');
    return lines.slice(startLine - 1, endLine).join('\n');
  }
}
```

---

### 2. Incremental Indexing

**Location:** `src/indexer/incremental/`

#### 2.1 File Hash Tracker
**File:** `src/indexer/incremental/FileHashTracker.ts`

```typescript
import crypto from 'crypto';
import fs from 'fs/promises';

export class FileHashTracker {
  private hashMap: Map<string, string> = new Map();
  private storePath: string;
  
  constructor(repoPath: string) {
    this.storePath = `${repoPath}/.code-atlas/hashes.json`;
  }
  
  async load() {
    try {
      const data = await fs.readFile(this.storePath, 'utf-8');
      this.hashMap = new Map(Object.entries(JSON.parse(data)));
    } catch {
      // File doesn't exist yet
    }
  }
  
  async save() {
    const data = JSON.stringify(Object.fromEntries(this.hashMap));
    await fs.writeFile(this.storePath, data, 'utf-8');
  }
  
  async computeHash(filePath: string): Promise<string> {
    const content = await fs.readFile(filePath, 'utf-8');
    return crypto.createHash('sha256').update(content).digest('hex');
  }
  
  async hasChanged(filePath: string): Promise<boolean> {
    const currentHash = await this.computeHash(filePath);
    const previousHash = this.hashMap.get(filePath);
    
    if (!previousHash || currentHash !== previousHash) {
      this.hashMap.set(filePath, currentHash);
      return true;
    }
    
    return false;
  }
}
```

#### 2.2 Dependency Tracker
**File:** `src/indexer/incremental/DependencyTracker.ts`

```typescript
export class DependencyTracker {
  private deps: Map<string, Set<string>> = new Map(); // file -> dependents
  
  addDependency(file: string, dependsOn: string) {
    if (!this.deps.has(dependsOn)) {
      this.deps.set(dependsOn, new Set());
    }
    this.deps.get(dependsOn)!.add(file);
  }
  
  getDependents(file: string): string[] {
    return Array.from(this.deps.get(file) || []);
  }
  
  invalidate(file: string): string[] {
    // Return all files that depend on this file
    const toInvalidate = new Set<string>([file]);
    const queue = [file];
    
    while (queue.length > 0) {
      const current = queue.shift()!;
      const dependents = this.getDependents(current);
      
      for (const dep of dependents) {
        if (!toInvalidate.has(dep)) {
          toInvalidate.add(dep);
          queue.push(dep);
        }
      }
    }
    
    return Array.from(toInvalidate);
  }
}
```

#### 2.3 Incremental Indexer
**File:** `src/indexer/incremental/IncrementalIndexer.ts`

```typescript
import { execSync } from 'child_process';

export class IncrementalIndexer {
  private hashTracker: FileHashTracker;
  private depTracker: DependencyTracker;
  
  async getChangedFiles(repoPath: string): Promise<string[]> {
    // Get git diff
    try {
      const output = execSync('git diff --name-only HEAD', {
        cwd: repoPath,
        encoding: 'utf-8'
      });
      
      return output.split('\n').filter(Boolean);
    } catch {
      // Not a git repo or no changes
      return [];
    }
  }
  
  async incrementalUpdate(repoPath: string): Promise<string[]> {
    await this.hashTracker.load();
    
    // Get changed files from git
    const gitChanged = await this.getChangedFiles(repoPath);
    
    // Check hash changes
    const hashChanged: string[] = [];
    for (const file of gitChanged) {
      if (await this.hashTracker.hasChanged(file)) {
        hashChanged.push(file);
      }
    }
    
    // Invalidate dependents
    const toReindex = new Set<string>();
    for (const file of hashChanged) {
      const invalidated = this.depTracker.invalidate(file);
      invalidated.forEach(f => toReindex.add(f));
    }
    
    await this.hashTracker.save();
    
    return Array.from(toReindex);
  }
}
```

---

### 3. Session Memory

**Location:** `src/context/`

#### 3.1 Session Manager
**File:** `src/context/SessionManager.ts`

```typescript
export interface SessionState {
  lastQueries: string[];
  focusModule: string | null;
  recentErrors: string[];
  queriedNodes: Set<string>;
  startTime: number;
}

export class SessionManager {
  private sessions: Map<string, SessionState> = new Map();
  private maxQueries = 50;
  
  getOrCreate(sessionId: string): SessionState {
    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, {
        lastQueries: [],
        focusModule: null,
        recentErrors: [],
        queriedNodes: new Set(),
        startTime: Date.now(),
      });
    }
    return this.sessions.get(sessionId)!;
  }
  
  addQuery(sessionId: string, query: string) {
    const session = this.getOrCreate(sessionId);
    session.lastQueries.push(query);
    
    // Keep only last N queries
    if (session.lastQueries.length > this.maxQueries) {
      session.lastQueries.shift();
    }
  }
  
  setFocus(sessionId: string, module: string) {
    const session = this.getOrCreate(sessionId);
    session.focusModule = module;
  }
  
  addQueriedNode(sessionId: string, nodeId: string) {
    const session = this.getOrCreate(sessionId);
    session.queriedNodes.add(nodeId);
  }
  
  getRelevanceScore(sessionId: string, nodeId: string): number {
    const session = this.getOrCreate(sessionId);
    
    // Higher score if recently queried
    if (session.queriedNodes.has(nodeId)) {
      return 1.0;
    }
    
    // Higher score if in focus module
    // (implement module matching logic)
    
    return 0.0;
  }
}
```

---

### 4. Storage Updates

#### 4.1 Update KuzuDB Schema
**File:** `src/graph/storage/KuzuDBStorage.ts` (update)

Add fields to Symbol table:
```sql
ALTER TABLE Symbol ADD summary STRING;
ALTER TABLE Symbol ADD tags STRING[];
ALTER TABLE Symbol ADD embedding DOUBLE[];
```

#### 4.2 Vector Search Support
**File:** `src/graph/storage/VectorSearch.ts`

```typescript
export class VectorSearch {
  private storage: KuzuDBStorage;
  
  async searchSimilar(embedding: number[], limit: number = 10): Promise<Symbol[]> {
    // Cosine similarity search
    const result = await this.storage.query(`
      MATCH (s:Symbol)
      WHERE s.embedding IS NOT NULL
      WITH s, 
           vector_cosine_similarity(s.embedding, $embedding) AS similarity
      WHERE similarity > 0.7
      RETURN s
      ORDER BY similarity DESC
      LIMIT ${limit}
    `, { embedding });
    
    return result.rows;
  }
}
```

---

### 5. CLI Updates

#### 5.1 Update Analyze Command
**File:** `src/cli/commands/analyze.ts` (update)

```typescript
export async function analyzeCommand(path: string, options: any) {
  console.log(`Analyzing ${path}...`);
  
  // Check if incremental
  if (options.incr && !options.force) {
    const incrementalIndexer = new IncrementalIndexer();
    const changedFiles = await incrementalIndexer.incrementalUpdate(path);
    
    if (changedFiles.length === 0) {
      console.log('✓ No changes detected');
      return;
    }
    
    console.log(`Updating ${changedFiles.length} files...`);
    // Re-index only changed files
  } else {
    // Full index
  }
  
  // ... existing parsing logic ...
  
  // NEW: Enrich with LLM
  console.log('Enriching symbols with LLM...');
  const enricher = new SymbolEnricher();
  const enrichedSymbols = await enricher.enrichSymbols(symbols, sourceFiles);
  
  // Store enriched symbols
  await storage.saveEnrichedSymbols(enrichedSymbols);
  
  console.log(`✓ Indexed ${symbols.length} symbols with summaries`);
}
```

---

## Testing Strategy

### Unit Tests
- LLM Client: Mock API responses
- Batch Processor: Test rate limiting
- Hash Tracker: Test change detection
- Session Manager: Test state management

### Integration Tests
- End-to-end enrichment
- Incremental indexing flow
- Vector search accuracy

### Cost Management
- Use test fixtures (don't call real LLM in tests)
- Implement caching for repeated calls
- Monitor token usage

---

## Acceptance Criteria

- [ ] LLM generates summaries for functions
- [ ] Tags are semantically relevant
- [ ] Embeddings enable semantic search
- [ ] Incremental indexing detects changes
- [ ] Only changed files are re-indexed
- [ ] Session memory tracks queries
- [ ] Vector search returns relevant results
- [ ] Batch processing respects rate limits
- [ ] Tests pass

---

## Estimated Effort

| Task | Effort |
|------|--------|
| LLM Client | 1 day |
| Batch Processor | 0.5 day |
| Symbol Enricher | 1 day |
| Incremental Indexing | 2 days |
| Session Memory | 1 day |
| Storage Updates | 1 day |
| CLI Updates | 0.5 day |
| Testing | 1 day |
| **Total** | **8 days** |

---

## Cost Estimation

**For a medium repo (~1000 functions):**
- Summaries: 1000 × $0.0001 = $0.10
- Tags: 1000 × $0.0001 = $0.10
- Embeddings: 1000 × $0.00001 = $0.01
- **Total: ~$0.21 per full index**

**Incremental updates:** Only changed files, typically <$0.01

---

## Next Phase

After Phase 2 completion, proceed to Phase 3: Smart Context (Intent Engine + Ranking)