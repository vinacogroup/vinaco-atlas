# Phase 5: Web Dashboard

**Duration:** 4 weeks  
**Goal:** Interactive web dashboard for graph visualization, debugging, and analytics

---

## Overview

Build a web-based dashboard to debug, visualize, and validate the CodeAtlas graph data:
- Interactive force-directed graph visualization with D3.js
- Node filtering by type (Files, Functions, Classes, Interfaces)
- Symbol search and highlighting
- Repository management
- Analytics for token usage tracking

---

## Architecture

```
┌─────────────────────────────────────┐
│         React + Vite Web App         │
│            (Port 5173)               │
└──────────────┬──────────────────────┘
               │ HTTP REST
┌──────────────▼──────────────────────┐
│        code-atlas serve             │
│         (Express.js)                │
│  - /api/repos                      │
│  - /api/graph/:repoId              │
│  - /api/query                      │
│  - /api/analytics                  │
│  - /api/query-history              │
└──────────────┬──────────────────────┘
               │
┌──────────────▼──────────────────────┐
│           KuzuDB Storage            │
│      (~/.code-atlas/graph/*)       │
└─────────────────────────────────────┘
```

---

## Tasks

### 1. Project Setup

#### 1.1 Install Backend Dependencies

```bash
cd /Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas
npm install express cors
```

**Verify:** `npm list express cors`

#### 1.2 Create Web Project

```bash
cd /Users/nvt/Documents/Workspace/Vinaco/code-graph/code-atlas
mkdir -p web
cd web
npm create vite@latest . -- --template react-ts
npm install
npm install d3 @types/d3 recharts axios
npm install -D tailwindcss postcss autoprefixer @types/d3
npx tailwindcss init -p
```

**Verify:** `npm list vite react d3`

#### 1.3 Configure Tailwind

**File:** `web/tailwind.config.js`

```javascript
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

**File:** `web/src/index.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

---

### 2. Backend Server

#### 2.1 Create Server Structure

```bash
mkdir -p src/server/routes src/server/middleware
```

**File:** `src/server/index.ts`

```typescript
import express from 'express';
import cors from 'cors';
import { reposRouter } from './routes/repos.js';
import { graphRouter } from './routes/graph.js';
import { queryRouter } from './routes/query.js';
import { analyticsRouter } from './routes/analytics.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/repos', reposRouter);
app.use('/api/graph', graphRouter);
app.use('/api/query', queryRouter);
app.use('/api/analytics', analyticsRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
```

**Verify:** `npm run build` passes

#### 2.2 Implement /api/repos

**File:** `src/server/routes/repos.ts`

```typescript
import { Router } from 'express';
import { StorageManager } from '../graph/storage/StorageManager.js';

export const reposRouter = Router();

reposRouter.get('/', async (req, res) => {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const repos = await storageManager.listRepos();
  res.json({ repos });
});
```

#### 2.3 Implement /api/graph/:repoId

**File:** `src/server/routes/graph.ts`

```typescript
import { Router } from 'express';
import { StorageManager } from '../graph/storage/StorageManager.js';

export const graphRouter = Router();

graphRouter.get('/:repoId', async (req, res) => {
  const { repoId } = req.params;
  const { nodeTypes, limit } = req.query;
  
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(repoId);
  
  const types = nodeTypes ? (nodeTypes as string).split(',') : null;
  const maxNodes = limit ? parseInt(limit as string) : 1000;
  
  // Query nodes
  let query = 'MATCH (s:Symbol)';
  if (types && types.length > 0) {
    query = `MATCH (s:Symbol) WHERE s.type IN [${types.map(t => `'${t}'`).join(',')}]`;
  }
  query += ' RETURN s LIMIT ' + maxNodes;
  
  const result = await storage.query(query);
  // Transform to graph format
  // ...
  
  res.json({ nodes, edges });
});
```

#### 2.4 Implement /api/query

**File:** `src/server/routes/query.ts`

```typescript
import { Router } from 'express';
import { StorageManager } from '../graph/storage/StorageManager.js';

export const queryRouter = Router();

queryRouter.post('/', async (req, res) => {
  const { query, repoId, limit } = req.body;
  
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(repoId);
  
  const result = await storage.query(`
    MATCH (s:Symbol)
    WHERE s.name CONTAINS '${query}' OR s.signature CONTAINS '${query}'
    RETURN s
    LIMIT ${limit || 10}
  `);
  
  res.json({ results: result.rows });
});
```

#### 2.5 Add serve Command

**File:** `src/cli/commands/serve.ts`

```typescript
import express from 'express';
import cors from 'cors';
// ... imports

export async function serveCommand(options: any) {
  const app = express();
  const PORT = options.port || 3000;
  
  app.use(cors());
  app.use(express.json());
  // ... routes
  
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
```

**File:** `src/cli/index.ts`

Add:
```typescript
program
  .command('serve')
  .description('Start HTTP server (for web UI)')
  .option('-p, --port <port>', 'Port number', '3000')
  .option('-o, --open', 'Open browser automatically')
  .action(serveCommand);
```

**Verify:** `npm run build` passes

---

### 3. Frontend - Setup

#### 3.1 Configure Vite Proxy

**File:** `web/vite.config.ts`

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
```

#### 3.2 Create API Service

**File:** `web/src/services/api.ts`

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

export const apiService = {
  getRepos: () => api.get('/repos').then(r => r.data),
  getGraph: (repoId: string, nodeTypes?: string[], limit?: number) => 
    api.get(`/graph/${repoId}`, { params: { nodeTypes, limit } }).then(r => r.data),
  search: (query: string, repoId: string, limit?: number) =>
    api.post('/query', { query, repoId, limit }).then(r => r.data),
  getAnalytics: (period: string) => 
    api.get('/analytics', { params: { period } }).then(r => r.data),
  getQueryHistory: () => 
    api.get('/query-history').then(r => r.data),
};
```

---

### 4. Frontend - Components

#### 4.1 Create Types

**File:** `web/src/types/graph.ts`

```typescript
export interface GraphNode {
  id: string;
  name: string;
  type: 'File' | 'Function' | 'Class' | 'Interface';
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: string;
}

export interface Repo {
  id: string;
  name: string;
  path: string;
  indexedAt: number;
  symbolCount: number;
  fileCount: number;
}
```

#### 4.2 ForceGraph Component

**File:** `web/src/components/ForceGraph/ForceGraph.tsx`

```typescript
import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { GraphNode, GraphEdge } from '../../types/graph';

interface ForceGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  onNodeClick: (node: GraphNode) => void;
}

export function ForceGraph({ nodes, edges, onNodeClick }: ForceGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    // Clear previous
    svg.selectAll('*').remove();

    // Create simulation
    const simulation = d3.forceSimulation(nodes as any)
      .force('link', d3.forceLink(edges as any).id((d: any) => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(30));

    // Draw links
    const link = svg.append('g')
      .selectAll('line')
      .data(edges)
      .join('line')
      .attr('stroke', '#999')
      .attr('stroke-opacity', 0.6);

    // Draw nodes
    const node = svg.append('g')
      .selectAll('circle')
      .data(nodes)
      .join('circle')
      .attr('r', 10)
      .attr('fill', (d: any) => colorByType(d.type))
      .call(drag(simulation) as any)
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick(d);
      });

    // Update positions
    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('cx', (d: any) => d.x)
        .attr('cy', (d: any) => d.y);
    });
  }, [nodes, edges]);

  return <svg ref={svgRef} className="w-full h-full" />;
}

function colorByType(type: string): string {
  const colors: Record<string, string> = {
    File: '#6366f1',
    Function: '#22c55e',
    Class: '#f59e0b',
    Interface: '#ec4899',
  };
  return colors[type] || '#94a3b8';
}
```

**File:** `web/src/components/ForceGraph/useForceGraph.ts`

```typescript
import { useState, useCallback } from 'react';
import { apiService } from '../../services/api';
import { GraphNode, GraphEdge } from '../../types/graph';

export function useForceGraph() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = useCallback(async (repoId: string, nodeTypes?: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiService.getGraph(repoId, nodeTypes);
      setNodes(data.nodes);
      setEdges(data.edges);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  return { nodes, edges, loading, error, loadGraph };
}
```

#### 4.3 NodeFilter Component

**File:** `web/src/components/NodeFilter/NodeFilter.tsx`

```typescript
import { useState } from 'react';

const NODE_TYPES = ['File', 'Function', 'Class', 'Interface'];

interface NodeFilterProps {
  onChange: (types: string[]) => void;
}

export function NodeFilter({ onChange }: NodeFilterProps) {
  const [selected, setSelected] = useState<string[]>(NODE_TYPES);

  const toggle = (type: string) => {
    const next = selected.includes(type)
      ? selected.filter(t => t !== type)
      : [...selected, type];
    setSelected(next);
    onChange(next);
  };

  const selectAll = () => {
    setSelected([...NODE_TYPES]);
    onChange(NODE_TYPES);
  };

  const clearAll = () => {
    setSelected([]);
    onChange([]);
  };

  return (
    <div className="flex flex-wrap gap-2 p-4 bg-white rounded-lg shadow">
      {NODE_TYPES.map(type => (
        <label key={type} className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={selected.includes(type)}
            onChange={() => toggle(type)}
            className="w-4 h-4"
          />
          <span>{type}</span>
        </label>
      ))}
      <div className="flex gap-2 ml-auto">
        <button onClick={selectAll} className="text-sm text-blue-600">Select All</button>
        <button onClick={clearAll} className="text-sm text-gray-600">Clear All</button>
      </div>
    </div>
  );
}
```

#### 4.4 SearchBar Component

**File:** `web/src/components/SearchBar/SearchBar.tsx`

```typescript
import { useState, useCallback } from 'react';
import { apiService } from '../../services/api';

interface SearchBarProps {
  repoId: string;
  onResults: (results: any[]) => void;
}

export function SearchBar({ repoId, onResults }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const data = await apiService.search(query, repoId, 10);
      onResults(data.results);
    } finally {
      setLoading(false);
    }
  }, [query, repoId, onResults]);

  return (
    <div className="flex gap-2 p-4 bg-white rounded-lg shadow">
      <input
        type="text"
        value={query}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && handleSearch()}
        placeholder="Search symbols..."
        className="flex-1 px-3 py-2 border rounded"
      />
      <button
        onClick={handleSearch}
        disabled={loading}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {loading ? '...' : 'Search'}
      </button>
    </div>
  );
}
```

#### 4.5 NodeDetailPanel Component

**File:** `web/src/components/NodeDetailPanel/NodeDetailPanel.tsx`

```typescript
import { GraphNode } from '../../types/graph';

interface NodeDetailPanelProps {
  node: GraphNode | null;
  onClose: () => void;
}

export function NodeDetailPanel({ node, onClose }: NodeDetailPanelProps) {
  if (!node) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-white shadow-lg p-4 overflow-y-auto">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold">Node Details</h2>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">✕</button>
      </div>
      
      <div className="space-y-3">
        <div>
          <label className="text-sm text-gray-500">Name</label>
          <p className="font-mono">{node.name}</p>
        </div>
        
        <div>
          <label className="text-sm text-gray-500">Type</label>
          <p className="px-2 py-1 bg-gray-100 rounded text-sm">{node.type}</p>
        </div>
        
        {node.filePath && (
          <div>
            <label className="text-sm text-gray-500">File</label>
            <p className="font-mono text-sm break-all">{node.filePath}</p>
          </div>
        )}
        
        {(node.lineStart || node.lineEnd) && (
          <div>
            <label className="text-sm text-gray-500">Lines</label>
            <p>{node.lineStart} - {node.lineEnd}</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

#### 4.6 RepoSelector Component

**File:** `web/src/components/RepoSelector/RepoSelector.tsx`

```typescript
import { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { Repo } from '../../types/graph';

interface RepoSelectorProps {
  onSelect: (repo: Repo) => void;
}

export function RepoSelector({ onSelect }: RepoSelectorProps) {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selected, setSelected] = useState<string>('');

  useEffect(() => {
    apiService.getRepos().then(data => {
      setRepos(data.repos);
      if (data.repos.length > 0) {
        setSelected(data.repos[0].id);
        onSelect(data.repos[0]);
      }
    });
  }, [onSelect]);

  return (
    <select
      value={selected}
      onChange={e => {
        setSelected(e.target.value);
        const repo = repos.find(r => r.id === e.target.value);
        if (repo) onSelect(repo);
      }}
      className="px-3 py-2 border rounded"
    >
      {repos.map(repo => (
        <option key={repo.id} value={repo.id}>
          {repo.name} ({repo.symbolCount} symbols)
        </option>
      ))}
    </select>
  );
}
```

#### 4.7 AnalyticsDashboard Component

**File:** `web/src/components/AnalyticsDashboard/AnalyticsDashboard.tsx`

```typescript
import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { apiService } from '../../services/api';

export function AnalyticsDashboard() {
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiService.getAnalytics(period).then(setData);
  }, [period]);

  if (!data) return <div>Loading...</div>;

  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold">Analytics</h2>
        <select
          value={period}
          onChange={e => setPeriod(e.target.value)}
          className="px-2 py-1 border rounded"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4">
        <div className="p-3 bg-blue-50 rounded">
          <div className="text-2xl font-bold">{data.totalQueries}</div>
          <div className="text-sm text-gray-600">Total Queries</div>
        </div>
        <div className="p-3 bg-green-50 rounded">
          <div className="text-2xl font-bold">{data.totalTokensSaved.toLocaleString()}</div>
          <div className="text-sm text-gray-600">Tokens Saved</div>
        </div>
        <div className="p-3 bg-purple-50 rounded">
          <div className="text-2xl font-bold">
            {Math.round(data.totalTokensSaved / data.totalQueries)}
          </div>
          <div className="text-sm text-gray-600">Avg per Query</div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data.daily}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Line type="monotone" dataKey="tokensSaved" stroke="#22c55e" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
```

#### 4.8 Main App Layout

**File:** `web/src/App.tsx`

```typescript
import { useState } from 'react';
import { ForceGraph } from './components/ForceGraph/ForceGraph';
import { NodeFilter } from './components/NodeFilter/NodeFilter';
import { SearchBar } from './components/SearchBar/SearchBar';
import { NodeDetailPanel } from './components/NodeDetailPanel/NodeDetailPanel';
import { RepoSelector } from './components/RepoSelector/RepoSelector';
import { AnalyticsDashboard } from './components/AnalyticsDashboard/AnalyticsDashboard';
import { useForceGraph } from './components/ForceGraph/useForceGraph';
import { GraphNode, Repo } from './types/graph';

export default function App() {
  const [repo, setRepo] = useState<Repo | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [filters, setFilters] = useState<string[]>(['File', 'Function', 'Class', 'Interface']);
  const { nodes, edges, loadGraph } = useForceGraph();

  const handleRepoSelect = (selectedRepo: Repo) => {
    setRepo(selectedRepo);
    loadGraph(selectedRepo.id, filters);
  };

  const handleFilterChange = (newFilters: string[]) => {
    setFilters(newFilters);
    if (repo) loadGraph(repo.id, newFilters);
  };

  return (
    <div className="h-screen flex flex-col">
      <header className="bg-gray-800 text-white p-4 flex items-center gap-4">
        <h1 className="text-xl font-bold">CodeAtlas Dashboard</h1>
        <RepoSelector onSelect={handleRepoSelect} />
      </header>

      <div className="flex-1 flex">
        <div className="flex-1 flex flex-col p-4 gap-4">
          <NodeFilter onChange={handleFilterChange} />
          <SearchBar repoId={repo?.id || ''} onResults={console.log} />
          <div className="flex-1 bg-gray-100 rounded-lg overflow-hidden">
            <ForceGraph
              nodes={nodes}
              edges={edges}
              onNodeClick={setSelectedNode}
            />
          </div>
        </div>

        <div className="w-80 p-4 border-l">
          <AnalyticsDashboard />
        </div>
      </div>

      <NodeDetailPanel
        node={selectedNode}
        onClose={() => setSelectedNode(null)}
      />
    </div>
  );
}
```

---

### 5. Integration Testing

#### 5.1 Test Backend Routes

```bash
# Start server
npm run serve &
sleep 2

# Test repos endpoint
curl http://localhost:3000/api/repos

# Test graph endpoint
curl "http://localhost:3000/api/graph/_Users_nvt_Documents_Workspace_Vinaco_smartadstvbe?nodeTypes=Function&limit=100"
```

#### 5.2 Test Frontend

```bash
cd web
npm run dev
# Open http://localhost:5173
```

---

## Verification

- [ ] Backend server starts on port 3000
- [ ] `/api/repos` returns list of indexed repos
- [ ] `/api/graph/:repoId` returns graph data
- [ ] `/api/query` returns search results
- [ ] Frontend builds without errors
- [ ] Force graph renders with nodes and edges
- [ ] Node filtering works
- [ ] Node click shows detail panel
- [ ] Search returns and highlights results
- [ ] Analytics charts display

---

## Dependencies Summary

### Backend
```bash
npm install express cors
```

### Frontend (web/)
```bash
cd web
npm install d3 @types/d3 recharts axios
npm install -D tailwindcss postcss autoprefixer @types/d3
```
