# Phase 1: MVP (Core Infrastructure)

**Duration:** 2-3 weeks  
**Goal:** Basic indexing pipeline + MCP server

---

## Overview

Build the foundational components:
- AST Parser using Tree-sitter
- Graph Builder for cross-file linking
- KuzuDB storage layer
- MCP server with 7 basic tools
- CLI interface

---

## Tasks

### 1. Project Setup

#### 1.1 Initialize Project
```bash
mkdir -p src/{parser,graph,mcp,cli,utils}
npm init -y
npm install typescript @types/node --save-dev
npx tsc --init
```

**Config:**
- TypeScript strict mode
- ESM modules
- Node 18+ target

#### 1.2 Install Core Dependencies
```bash
npm install tree-sitter tree-sitter-typescript
npm install kuzu
npm install @modelcontextprotocol/sdk
npm install commander
npm install openai
```

#### 1.3 Setup Development Tools
```bash
npm install -D vitest eslint prettier
npm install -D @typescript-eslint/parser @typescript-eslint/eslint-plugin
```

---

### 2. AST Parser Layer

**Location:** `src/parser/`

#### 2.1 Tree-sitter Wrapper
**File:** `src/parser/TreeSitterParser.ts`

```typescript
import Parser from 'tree-sitter';
import TypeScript from 'tree-sitter-typescript';

export class TreeSitterParser {
  private parser: Parser;
  
  constructor() {
    this.parser = new Parser();
    this.parser.setLanguage(TypeScript.typescript);
  }
  
  parse(sourceCode: string): Parser.Tree {
    return this.parser.parse(sourceCode);
  }
}
```

#### 2.2 Symbol Extractor
**File:** `src/parser/SymbolExtractor.ts`

Extract:
- Functions (name, params, return type, line range)
- Classes (name, methods, properties, extends, implements)
- Imports (source, specifiers)
- Exports (name, type)
- Interfaces/Types

**Query patterns:**
```scheme
; Function declarations
(function_declaration
  name: (identifier) @function.name
  parameters: (formal_parameters) @function.params
  return_type: (type_annotation)? @function.return)

; Class declarations
(class_declaration
  name: (type_identifier) @class.name
  (class_heritage)? @class.heritage
  body: (class_body) @class.body)

; Import statements
(import_statement
  source: (string) @import.source
  (import_clause) @import.clause)
```

#### 2.3 File Walker
**File:** `src/parser/FileWalker.ts`

- Recursively walk directory
- Filter by extensions (.ts, .tsx, .js, .jsx)
- Respect .gitignore
- Skip node_modules, dist, build

---

### 3. Graph Builder

**Location:** `src/graph/`

#### 3.1 Graph Schema
**File:** `src/graph/schema.ts`

```typescript
export interface Node {
  id: string;
  type: 'File' | 'Function' | 'Class' | 'Module' | 'Interface';
  name: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  signature?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Edge {
  srcId: string;
  tgtId: string;
  type: 'IMPORTS' | 'CALLS' | 'EXTENDS' | 'IMPLEMENTS' | 'CONTAINS';
  confidence: number;
  line?: number;
  createdAt: number;
}
```

#### 3.2 Import Resolver
**File:** `src/graph/ImportResolver.ts`

- Resolve relative imports (`./utils`)
- Resolve absolute imports (`@/components`)
- Handle node_modules imports
- Support path aliases (from tsconfig.json)

**Algorithm:**
```typescript
function resolveImport(importPath: string, fromFile: string): string {
  if (importPath.startsWith('.')) {
    // Relative import
    return path.resolve(path.dirname(fromFile), importPath);
  } else if (importPath.startsWith('@/')) {
    // Alias import
    return resolveAlias(importPath);
  } else {
    // node_modules
    return resolveNodeModule(importPath);
  }
}
```

#### 3.3 Call Graph Builder
**File:** `src/graph/CallGraphBuilder.ts`

- Find function calls in AST
- Match call to definition
- Create CALLS edges

**Confidence scoring:**
- 100%: Direct import + exact name match
- 80%: Type annotation match
- 60%: Fuzzy name match
- 40%: Structural similarity

#### 3.4 Graph Builder Orchestrator
**File:** `src/graph/GraphBuilder.ts`

```typescript
export class GraphBuilder {
  async build(rootPath: string): Promise<Graph> {
    // 1. Walk files
    const files = await this.walkFiles(rootPath);
    
    // 2. Parse each file
    const symbols = await this.parseFiles(files);
    
    // 3. Resolve imports
    const imports = await this.resolveImports(symbols);
    
    // 4. Build call graph
    const calls = await this.buildCallGraph(symbols);
    
    // 5. Create graph
    return this.createGraph(symbols, imports, calls);
  }
}
```

---

### 4. KuzuDB Storage Layer

**Location:** `src/graph/storage/`

#### 4.1 KuzuDB Wrapper
**File:** `src/graph/storage/KuzuDBStorage.ts`

```typescript
import kuzu from 'kuzu';

export class KuzuDBStorage {
  private db: kuzu.Database;
  private conn: kuzu.Connection;
  
  constructor(dbPath: string) {
    this.db = new kuzu.Database(dbPath);
    this.conn = new kuzu.Connection(this.db);
  }
  
  async initialize() {
    // Create node tables
    await this.conn.query(`
      CREATE NODE TABLE File(
        id STRING,
        path STRING,
        language STRING,
        hash STRING,
        PRIMARY KEY(id)
      )
    `);
    
    await this.conn.query(`
      CREATE NODE TABLE Symbol(
        id STRING,
        type STRING,
        name STRING,
        fileId STRING,
        lineStart INT64,
        lineEnd INT64,
        signature STRING,
        PRIMARY KEY(id)
      )
    `);
    
    // Create edge tables
    await this.conn.query(`
      CREATE REL TABLE IMPORTS(
        FROM Symbol TO Symbol,
        confidence DOUBLE,
        line INT64
      )
    `);
    
    await this.conn.query(`
      CREATE REL TABLE CALLS(
        FROM Symbol TO Symbol,
        confidence DOUBLE,
        line INT64
      )
    `);
  }
  
  async insertNode(node: Node) {
    // Insert logic
  }
  
  async insertEdge(edge: Edge) {
    // Insert logic
  }
  
  async query(cypher: string) {
    return this.conn.query(cypher);
  }
}
```

#### 4.2 Storage Manager
**File:** `src/graph/storage/StorageManager.ts`

- Manage multiple repo indexes
- Registry at `~/.code-atlas/registry.json`
- Per-repo storage at `~/.code-atlas/repos/{repo-name}/`

---

### 5. MCP Server

**Location:** `src/mcp/`

#### 5.1 MCP Server Setup
**File:** `src/mcp/server.ts`

```typescript
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

const server = new Server({
  name: 'code-atlas',
  version: '1.0.0',
}, {
  capabilities: {
    tools: {},
    resources: {},
    prompts: {},
  },
});

// Register tools
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'list_repos',
      description: 'List all indexed repositories',
      inputSchema: { type: 'object', properties: {} }
    },
    // ... other tools
  ]
}));

// Start server
const transport = new StdioServerTransport();
await server.connect(transport);
```

#### 5.2 Tool Implementations

**File:** `src/mcp/tools/`

Each tool in separate file:
- `list_repos.ts`
- `query.ts`
- `context.ts`
- `impact.ts`
- `detect_changes.ts`
- `rename.ts`
- `cypher.ts`

**Example - query tool:**
```typescript
export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
}) {
  const storage = getStorage(params.repo);
  
  // Simple keyword search for MVP
  const result = await storage.query(`
    MATCH (s:Symbol)
    WHERE s.name CONTAINS '${params.query}'
    RETURN s
    LIMIT ${params.limit || 10}
  `);
  
  return {
    results: result.rows,
    count: result.rows.length
  };
}
```

#### 5.3 Resource Endpoints
**File:** `src/mcp/resources.ts`

- `codeatlas://repos`
- `codeatlas://repo/{name}/stats`
- `codeatlas://repo/{name}/schema`

---

### 6. CLI Interface

**Location:** `src/cli/`

#### 6.1 CLI Entry Point
**File:** `src/cli/index.ts`

```typescript
import { Command } from 'commander';

const program = new Command();

program
  .name('code-atlas')
  .description('Code intelligence engine for AI agents')
  .version('1.0.0');

program
  .command('analyze [path]')
  .description('Index a repository')
  .option('--force', 'Force full re-index')
  .action(analyzeCommand);

program
  .command('list')
  .description('List indexed repositories')
  .action(listCommand);

program
  .command('status')
  .description('Show index status')
  .action(statusCommand);

program
  .command('mcp')
  .description('Start MCP server')
  .action(mcpCommand);

program.parse();
```

#### 6.2 Analyze Command
**File:** `src/cli/commands/analyze.ts`

```typescript
export async function analyzeCommand(path: string, options: any) {
  console.log(`Analyzing ${path}...`);
  
  // 1. Parse files
  const parser = new TreeSitterParser();
  const extractor = new SymbolExtractor();
  const symbols = await extractSymbols(path, parser, extractor);
  
  // 2. Build graph
  const builder = new GraphBuilder();
  const graph = await builder.build(symbols);
  
  // 3. Store in KuzuDB
  const storage = new KuzuDBStorage(getStoragePath(path));
  await storage.initialize();
  await storage.saveGraph(graph);
  
  console.log(`✓ Indexed ${symbols.length} symbols`);
}
```

---

## Testing Strategy

### Unit Tests
- Parser: Test symbol extraction
- Graph Builder: Test import resolution
- Storage: Test CRUD operations

### Integration Tests
- End-to-end indexing
- MCP tool responses
- CLI commands

### Test Data
Create small test repos:
- `tests/fixtures/simple-ts/` - Basic TypeScript
- `tests/fixtures/with-imports/` - Cross-file imports
- `tests/fixtures/classes/` - Class hierarchies

---

## Acceptance Criteria

- [ ] Can parse TypeScript/JavaScript files
- [ ] Extracts functions, classes, imports
- [ ] Resolves cross-file imports
- [ ] Builds call graph with confidence scores
- [ ] Stores in KuzuDB
- [ ] MCP server responds to queries
- [ ] CLI `analyze` command works
- [ ] CLI `list` command shows indexed repos
- [ ] Tests pass

---

## Estimated Effort

| Task | Effort |
|------|--------|
| Project setup | 0.5 day |
| AST Parser | 2 days |
| Graph Builder | 3 days |
| KuzuDB Storage | 2 days |
| MCP Server | 2 days |
| CLI Interface | 1 day |
| Testing | 2 days |
| **Total** | **12.5 days** |

---

## Next Phase

After Phase 1 completion, proceed to Phase 2: Intelligence Layer (LLM Indexer)