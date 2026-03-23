# Phase 3: Smart Context

**Duration:** 1-2 weeks  
**Goal:** Intent-aware context retrieval with ranking and compression

---

## Overview

Build intelligent context retrieval:
- Intent Engine to detect agent's goal
- Ranking Layer with 5-factor scoring
- Auto_context tool for proactive suggestions
- Multi-level context compression
- Hybrid retrieval pipeline

---

## Tasks

### 1. Intent Engine

**Location:** `src/context/intent/`

#### 1.1 Intent Detector
**File:** `src/context/intent/IntentDetector.ts`

```typescript
export enum Intent {
  DEBUG = 'DEBUG',
  FEATURE_DEVELOPMENT = 'FEATURE_DEVELOPMENT',
  REFACTOR = 'REFACTOR',
  EXPLORATION = 'EXPLORATION',
}

export class IntentDetector {
  private llmClient: LLMClient;
  
  async detectIntent(query: string, sessionHistory: string[]): Promise<Intent> {
    // Use LLM to classify intent
    const response = await this.llmClient.chat({
      model: 'openai/gpt-4.1-mini',
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: `Classify user intent into one of: DEBUG, FEATURE_DEVELOPMENT, REFACTOR, EXPLORATION.
          
          DEBUG: Finding bugs, tracing errors, understanding failures
          FEATURE_DEVELOPMENT: Adding new functionality, implementing features
          REFACTOR: Improving code structure, renaming, reorganizing
          EXPLORATION: Understanding codebase, learning how things work
          
          Return only the intent name.`
        },
        {
          role: 'user',
          content: `Query: ${query}\n\nRecent history: ${sessionHistory.slice(-5).join(', ')}`
        }
      ]
    });
    
    const intentStr = response.choices[0].message.content?.trim() || 'EXPLORATION';
    return Intent[intentStr as keyof typeof Intent] || Intent.EXPLORATION;
  }
  
  // Heuristic-based fallback (no LLM)
  detectIntentHeuristic(query: string): Intent {
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.match(/\b(bug|error|fix|crash|fail|broken)\b/)) {
      return Intent.DEBUG;
    }
    
    if (lowerQuery.match(/\b(add|create|implement|new|feature)\b/)) {
      return Intent.FEATURE_DEVELOPMENT;
    }
    
    if (lowerQuery.match(/\b(refactor|rename|move|reorganize|improve)\b/)) {
      return Intent.REFACTOR;
    }
    
    return Intent.EXPLORATION;
  }
}
```

#### 1.2 Intent Strategy
**File:** `src/context/intent/IntentStrategy.ts`

```typescript
export interface RetrievalStrategy {
  maxDepth: number;
  includeTests: boolean;
  priorityEdges: string[];
  expansionMode: 'breadth' | 'depth';
}

export class IntentStrategy {
  getStrategy(intent: Intent): RetrievalStrategy {
    switch (intent) {
      case Intent.DEBUG:
        return {
          maxDepth: 3,
          includeTests: true,
          priorityEdges: ['CALLS', 'IMPORTS'],
          expansionMode: 'depth', // Follow call chains deeply
        };
      
      case Intent.FEATURE_DEVELOPMENT:
        return {
          maxDepth: 2,
          includeTests: false,
          priorityEdges: ['IMPORTS', 'EXTENDS', 'IMPLEMENTS'],
          expansionMode: 'breadth', // Show related modules
        };
      
      case Intent.REFACTOR:
        return {
          maxDepth: 2,
          includeTests: true,
          priorityEdges: ['CALLS', 'IMPORTS'],
          expansionMode: 'breadth', // Show impact radius
        };
      
      case Intent.EXPLORATION:
        return {
          maxDepth: 1,
          includeTests: false,
          priorityEdges: ['CONTAINS', 'IMPORTS'],
          expansionMode: 'breadth', // High-level overview
        };
    }
  }
}
```

---

### 2. Ranking Layer

**Location:** `src/context/ranking/`

#### 2.1 Ranking Engine
**File:** `src/context/ranking/RankingEngine.ts`

```typescript
export interface RankingFactors {
  confidence: number;        // Graph edge confidence
  semanticSimilarity: number; // Embedding similarity
  recency: number;           // Recently accessed
  centrality: number;        // Graph centrality
  sessionRelevance: number;  // Session focus match
}

export class RankingEngine {
  private weights = {
    confidence: 0.3,
    semanticSimilarity: 0.2,
    recency: 0.1,
    centrality: 0.2,
    sessionRelevance: 0.2,
  };
  
  computeScore(factors: RankingFactors): number {
    return (
      this.weights.confidence * factors.confidence +
      this.weights.semanticSimilarity * factors.semanticSimilarity +
      this.weights.recency * factors.recency +
      this.weights.centrality * factors.centrality +
      this.weights.sessionRelevance * factors.sessionRelevance
    );
  }
  
  rankNodes(nodes: Node[], factors: Map<string, RankingFactors>): Node[] {
    return nodes
      .map(node => ({
        node,
        score: this.computeScore(factors.get(node.id) || this.defaultFactors()),
      }))
      .sort((a, b) => b.score - a.score)
      .map(item => item.node);
  }
  
  private defaultFactors(): RankingFactors {
    return {
      confidence: 0.5,
      semanticSimilarity: 0.0,
      recency: 0.0,
      centrality: 0.5,
      sessionRelevance: 0.0,
    };
  }
}
```

#### 2.2 Centrality Calculator
**File:** `src/context/ranking/CentralityCalculator.ts`

```typescript
export class CentralityCalculator {
  private storage: KuzuDBStorage;
  
  async computeDegreeCentrality(nodeId: string): Promise<number> {
    // Count incoming + outgoing edges
    const result = await this.storage.query(`
      MATCH (n:Symbol {id: '${nodeId}'})
      OPTIONAL MATCH (n)-[r1]->()
      OPTIONAL MATCH ()-[r2]->(n)
      RETURN count(r1) + count(r2) AS degree
    `);
    
    const degree = result.rows[0]?.degree || 0;
    
    // Normalize by max degree in graph
    const maxDegree = await this.getMaxDegree();
    return degree / maxDegree;
  }
  
  private async getMaxDegree(): Promise<number> {
    const result = await this.storage.query(`
      MATCH (n:Symbol)
      OPTIONAL MATCH (n)-[r1]->()
      OPTIONAL MATCH ()-[r2]->(n)
      WITH n, count(r1) + count(r2) AS degree
      RETURN max(degree) AS maxDegree
    `);
    
    return result.rows[0]?.maxDegree || 1;
  }
}
```

---

### 3. Hybrid Retrieval Pipeline

**Location:** `src/query/`

#### 3.1 Hybrid Query Engine
**File:** `src/query/HybridQueryEngine.ts`

```typescript
export class HybridQueryEngine {
  private vectorSearch: VectorSearch;
  private graphTraversal: GraphTraversal;
  private rankingEngine: RankingEngine;
  
  async query(params: {
    query: string;
    intent: Intent;
    sessionId: string;
    limit?: number;
  }): Promise<Node[]> {
    // 1. Semantic search → top K nodes
    const queryEmbedding = await this.generateEmbedding(params.query);
    const semanticResults = await this.vectorSearch.searchSimilar(
      queryEmbedding,
      params.limit || 20
    );
    
    // 2. Graph expansion
    const strategy = this.intentStrategy.getStrategy(params.intent);
    const expanded = await this.expandNodes(semanticResults, strategy);
    
    // 3. Compute ranking factors
    const factors = await this.computeRankingFactors(
      expanded,
      queryEmbedding,
      params.sessionId
    );
    
    // 4. Re-rank
    const ranked = this.rankingEngine.rankNodes(expanded, factors);
    
    // 5. Prune by token budget
    const pruned = this.pruneByTokenBudget(ranked, 8000);
    
    return pruned;
  }
  
  private async expandNodes(
    seeds: Node[],
    strategy: RetrievalStrategy
  ): Promise<Node[]> {
    const expanded = new Set<Node>(seeds);
    const queue = [...seeds];
    const visited = new Set<string>(seeds.map(n => n.id));
    
    let depth = 0;
    while (queue.length > 0 && depth < strategy.maxDepth) {
      const current = queue.shift()!;
      
      // Get neighbors via priority edges
      const neighbors = await this.getNeighbors(
        current.id,
        strategy.priorityEdges
      );
      
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor.id)) {
          visited.add(neighbor.id);
          expanded.add(neighbor);
          
          if (strategy.expansionMode === 'breadth') {
            queue.push(neighbor);
          }
        }
      }
      
      depth++;
    }
    
    return Array.from(expanded);
  }
  
  private async computeRankingFactors(
    nodes: Node[],
    queryEmbedding: number[],
    sessionId: string
  ): Promise<Map<string, RankingFactors>> {
    const factors = new Map<string, RankingFactors>();
    
    for (const node of nodes) {
      factors.set(node.id, {
        confidence: await this.getConfidence(node.id),
        semanticSimilarity: this.cosineSimilarity(
          queryEmbedding,
          node.embedding || []
        ),
        recency: this.getRecency(node.id, sessionId),
        centrality: await this.centralityCalc.computeDegreeCentrality(node.id),
        sessionRelevance: this.sessionManager.getRelevanceScore(sessionId, node.id),
      });
    }
    
    return factors;
  }
  
  private pruneByTokenBudget(nodes: Node[], maxTokens: number): Node[] {
    let totalTokens = 0;
    const result: Node[] = [];
    
    for (const node of nodes) {
      const nodeTokens = this.estimateTokens(node);
      
      if (totalTokens + nodeTokens <= maxTokens) {
        result.push(node);
        totalTokens += nodeTokens;
      } else {
        break;
      }
    }
    
    return result;
  }
  
  private estimateTokens(node: Node): number {
    // Rough estimate: 1 token ≈ 4 chars
    const codeLength = (node.lineEnd || 0) - (node.lineStart || 0);
    return Math.ceil(codeLength * 80 / 4); // Assume 80 chars/line
  }
}
```

---

### 4. Context Compression

**Location:** `src/context/compression/`

#### 4.1 Context Compressor
**File:** `src/context/compression/ContextCompressor.ts`

```typescript
export enum CompressionLevel {
  FUNCTION = 'function',   // Full code
  CLUSTER = 'cluster',     // Summaries only
  PATH = 'path',           // Execution flow
}

export class ContextCompressor {
  async compress(
    nodes: Node[],
    level: CompressionLevel
  ): Promise<string> {
    switch (level) {
      case CompressionLevel.FUNCTION:
        return this.compressFunctionLevel(nodes);
      
      case CompressionLevel.CLUSTER:
        return this.compressClusterLevel(nodes);
      
      case CompressionLevel.PATH:
        return this.compressPathLevel(nodes);
    }
  }
  
  private async compressFunctionLevel(nodes: Node[]): Promise<string> {
    // Include summaries + key parameters
    const parts: string[] = [];
    
    for (const node of nodes) {
      parts.push(`
## ${node.name} (${node.type})
**File:** ${node.filePath}:${node.lineStart}
**Summary:** ${node.summary}
**Signature:** ${node.signature}
      `.trim());
    }
    
    return parts.join('\n\n');
  }
  
  private async compressClusterLevel(nodes: Node[]): Promise<string> {
    // Group by cluster, show summaries
    const clusters = this.groupByClusters(nodes);
    const parts: string[] = [];
    
    for (const [clusterId, clusterNodes] of clusters) {
      const clusterName = await this.getClusterName(clusterId);
      parts.push(`
## Cluster: ${clusterName}
**Members:** ${clusterNodes.length}
**Key functions:** ${clusterNodes.slice(0, 3).map(n => n.name).join(', ')}
      `.trim());
    }
    
    return parts.join('\n\n');
  }
  
  private async compressPathLevel(nodes: Node[]): Promise<string> {
    // Show execution flow
    const paths = await this.extractPaths(nodes);
    const parts: string[] = [];
    
    for (const path of paths) {
      parts.push(`
**Flow:** ${path.map(n => n.name).join(' → ')}
**Purpose:** ${path[0].summary}
      `.trim());
    }
    
    return parts.join('\n\n');
  }
}
```

---

### 5. Auto Context Tool

**Location:** `src/mcp/tools/`

#### 5.1 Auto Context Tool
**File:** `src/mcp/tools/auto_context.ts`

```typescript
export async function autoContextTool(params: {
  intent?: string;
  focus?: string;
  repo?: string;
  sessionId: string;
}) {
  // 1. Detect intent
  const intentDetector = new IntentDetector();
  const sessionHistory = sessionManager.getOrCreate(params.sessionId).lastQueries;
  
  const intent = params.intent
    ? Intent[params.intent as keyof typeof Intent]
    : await intentDetector.detectIntent(params.focus || '', sessionHistory);
  
  // 2. Get focus context
  const focusNodes = params.focus
    ? await findNodesByName(params.focus)
    : await getRecentNodes(params.sessionId);
  
  // 3. Hybrid retrieval
  const queryEngine = new HybridQueryEngine();
  const relevantNodes = await queryEngine.query({
    query: params.focus || 'current context',
    intent,
    sessionId: params.sessionId,
    limit: 20,
  });
  
  // 4. Compress context
  const compressor = new ContextCompressor();
  const compressed = await compressor.compress(
    relevantNodes,
    CompressionLevel.FUNCTION
  );
  
  return {
    intent,
    nodes: relevantNodes.map(n => ({
      id: n.id,
      name: n.name,
      type: n.type,
      summary: n.summary,
    })),
    context: compressed,
  };
}
```

---

### 6. MCP Tool Updates

#### 6.1 Update Query Tool
**File:** `src/mcp/tools/query.ts` (update)

```typescript
export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
  sessionId: string;
}) {
  // Use hybrid query engine instead of simple keyword search
  const intentDetector = new IntentDetector();
  const intent = intentDetector.detectIntentHeuristic(params.query);
  
  const queryEngine = new HybridQueryEngine();
  const results = await queryEngine.query({
    query: params.query,
    intent,
    sessionId: params.sessionId,
    limit: params.limit,
  });
  
  // Track in session
  sessionManager.addQuery(params.sessionId, params.query);
  results.forEach(node => {
    sessionManager.addQueriedNode(params.sessionId, node.id);
  });
  
  return {
    intent,
    results: results.map(n => ({
      id: n.id,
      name: n.name,
      type: n.type,
      summary: n.summary,
      score: n.score,
    })),
  };
}
```

---

## Testing Strategy

### Unit Tests
- Intent detection accuracy
- Ranking score computation
- Context compression output
- Token budget pruning

### Integration Tests
- End-to-end hybrid retrieval
- Auto_context tool responses
- Session memory persistence

### Evaluation Metrics
- Precision@K for retrieval
- Intent classification accuracy
- Token efficiency (tokens used vs. relevance)

---

## Acceptance Criteria

- [ ] Intent detection works for 4 types
- [ ] Ranking produces relevant results
- [ ] Hybrid retrieval combines semantic + graph
- [ ] Auto_context suggests useful code
- [ ] Context compression reduces tokens
- [ ] Session memory biases ranking
- [ ] Token budget respected
- [ ] Tests pass

---

## Estimated Effort

| Task | Effort |
|------|--------|
| Intent Engine | 2 days |
| Ranking Layer | 2 days |
| Hybrid Retrieval | 2 days |
| Context Compression | 1 day |
| Auto Context Tool | 1 day |
| MCP Updates | 0.5 day |
| Testing | 1.5 days |
| **Total** | **10 days** |

---

## Next Phase

After Phase 3 completion, proceed to Phase 4: Scale & Polish (Cross-repo, optimization, docs)