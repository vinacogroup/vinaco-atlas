# CodeAtlas Web Dashboard - Design Specification

**Version:** 1.0  
**Date:** 2026-03-25  
**Status:** Design Draft

---

## 1. Overview

### 1.1 Purpose

Build a web-based dashboard to debug, visualize, and validate the CodeAtlas graph data. The dashboard provides:

- Interactive force-directed graph visualization
- Node filtering by type (Files, Functions, Classes, Interfaces)
- Symbol search and highlighting
- Repository management
- Analytics for token usage tracking

### 1.2 Goals

| Priority | Goal |
|----------|------|
| 🥇 | Interactive force-directed graph with D3.js |
| 🥇 | Node type filtering (Files, Functions, Classes, Interfaces) |
| 🥇 | Node detail panel (click to view properties) |
| 🥇 | Repository selector |
| 🥈 | Symbol search with graph highlighting |
| 🥈 | Zoom/pan controls |
| 🥈 | Query history log |
| 🥉 | Token usage analytics (daily/weekly/monthly) |

---

## 2. Architecture

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React + Vite Web App                      │
│                         (Port 5173)                          │
├─────────────────────────────────────────────────────────────┤
│  Components:                                                  │
│  ├── ForceGraph (D3.js force-directed)                     │
│  ├── NodeFilter (checkbox filters)                          │
│  ├── SearchBar (symbol search)                             │
│  ├── NodeDetailPanel (properties viewer)                   │
│  ├── RepoSelector (dropdown)                               │
│  ├── AnalyticsDashboard (charts)                           │
│  └── QueryHistory (list of past queries)                   │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTP REST API
┌────────────────────────────▼────────────────────────────────┐
│                  code-atlas serve                            │
│                    (Express/Fastify)                        │
├─────────────────────────────────────────────────────────────┤
│  Endpoints:                                                  │
│  ├── GET  /api/repos           - List indexed repos       │
│  ├── GET  /api/graph/:repoId   - Get graph data           │
│  ├── POST /api/query           - Search symbols           │
│  ├── GET  /api/analytics       - Token usage stats        │
│  └── GET  /api/query-history  - Query log history         │
└────────────────────────────┬────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│                   KuzuDB Storage                            │
│              (~/.code-atlas/graph/*)                       │
└─────────────────────────────────────────────────────────────┘
```

### 2.2 Project Structure

```
code-atlas/
├── src/
│   ├── cli/
│   │   └── commands/
│   │       ├── analyze.ts
│   │       ├── list.ts
│   │       ├── mcp.ts
│   │       ├── serve.ts          # NEW: HTTP server command
│   │       └── init.ts
│   ├── server/                    # NEW: HTTP server
│   │   ├── index.ts              # Express/Fastify entry
│   │   ├── routes/
│   │   │   ├── repos.ts
│   │   │   ├── graph.ts
│   │   │   ├── query.ts
│   │   │   └── analytics.ts
│   │   └── middleware/
│   │       └── cors.ts
│   ├── mcp/
│   ├── parser/
│   ├── graph/
│   └── query/
├── web/                          # NEW: React app
│   ├── public/
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── ForceGraph/
│   │   │   │   ├── ForceGraph.tsx
│   │   │   │   ├── ForceGraph.css
│   │   │   │   └── useForceGraph.ts
│   │   │   ├── NodeFilter/
│   │   │   │   └── NodeFilter.tsx
│   │   │   ├── SearchBar/
│   │   │   │   └── SearchBar.tsx
│   │   │   ├── NodeDetailPanel/
│   │   │   │   └── NodeDetailPanel.tsx
│   │   │   ├── RepoSelector/
│   │   │   │   └── RepoSelector.tsx
│   │   │   ├── AnalyticsDashboard/
│   │   │   │   ├── AnalyticsDashboard.tsx
│   │   │   │   └── TokenChart.tsx
│   │   │   ├── QueryHistory/
│   │   │   │   └── QueryHistory.tsx
│   │   │   └── Layout/
│   │   │       └── MainLayout.tsx
│   │   ├── hooks/
│   │   │   ├── useGraph.ts
│   │   │   ├── useRepos.ts
│   │   │   └── useAnalytics.ts
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── types/
│   │   │   └── graph.ts
│   │   └── utils/
│   │       └── d3-helpers.ts
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── package.json
└── package.json
```

---

## 3. API Specification

### 3.1 REST Endpoints

#### GET /api/repos

List all indexed repositories.

**Response:**
```json
{
  "repos": [
    {
      "id": "repo-id",
      "name": "my-repo",
      "path": "/path/to/repo",
      "indexedAt": 1774372157062,
      "symbolCount": 817,
      "fileCount": 479
    }
  ]
}
```

#### GET /api/graph/:repoId

Get graph data for visualization.

**Query Parameters:**
- `nodeTypes` (optional): Comma-separated filter - `File,Function,Class,Interface`
- `limit` (optional): Max nodes to return (default: 1000)

**Response:**
```json
{
  "nodes": [
    {
      "id": "unique-id",
      "name": "SymbolName",
      "type": "Function",
      "filePath": "/path/to/file.ts",
      "lineStart": 10,
      "lineEnd": 20
    }
  ],
  "edges": [
    {
      "source": "node-id-1",
      "target": "node-id-2",
      "type": "IMPORTS"
    }
  ]
}
```

#### POST /api/query

Search symbols in the graph.

**Request:**
```json
{
  "query": "Button",
  "repoId": "repo-id",
  "limit": 10
}
```

**Response:**
```json
{
  "results": [
    {
      "id": "node-id",
      "name": "Button",
      "type": "Component",
      "filePath": "/path/to/Button.tsx",
      "lineStart": 5,
      "lineEnd": 15,
      "score": 0.85
    }
  ]
}
```

#### GET /api/analytics

Get token usage analytics.

**Query Parameters:**
- `period`: `day`, `week`, `month` (default: week)

**Response:**
```json
{
  "period": "week",
  "totalQueries": 150,
  "totalTokensSaved": 125000,
  "daily": [
    { "date": "2026-03-25", "queries": 20, "tokensSaved": 15000 },
    { "date": "2026-03-24", "queries": 25, "tokensSaved": 18000 }
  ],
  "byIntent": {
    "EXPLORATION": 80,
    "DEBUG": 40,
    "REFACTOR": 20,
    "FEATURE_DEVELOPMENT": 10
  }
}
```

#### GET /api/query-history

Get query history log.

**Response:**
```json
{
  "history": [
    {
      "id": "query-1",
      "query": "Button",
      "repoId": "repo-id",
      "timestamp": 1774372157062,
      "resultCount": 5,
      "intent": "EXPLORATION"
    }
  ]
}
```

---

## 4. Frontend Components

### 4.1 ForceGraph

**Purpose:** Interactive force-directed graph visualization using D3.js

**Features:**
- Force simulation with charge, link, center forces
- Zoom and pan with d3-zoom
- Click node to select
- Hover to show tooltip
- Highlight connected nodes on hover
- Filter by node type
- Search highlighting

**D3 Configuration:**
```typescript
const simulation = d3.forceSimulation(nodes)
  .force('link', d3.forceLink(edges).id(d => d.id).distance(100))
  .force('charge', d3.forceManyBody().strength(-300))
  .force('center', d3.forceCenter(width / 2, height / 2))
  .force('collision', d3.forceCollide().radius(30));
```

### 4.2 NodeFilter

**Purpose:** Filter nodes by type

**UI:**
- Checkbox group with icons
- Types: File, Function, Class, Interface
- "Select All" / "Clear All" buttons
- Node count badges

### 4.3 SearchBar

**Purpose:** Search and highlight symbols on graph

**Features:**
- Text input with debounce (300ms)
- Auto-complete suggestions from API
- Clear button
- Result count display
- Highlights matching nodes in graph

### 4.4 NodeDetailPanel

**Purpose:** Show node properties when clicked

**UI:**
- Slide-out panel from right
- Sections:
  - Basic info (name, type, file path)
  - Location (line numbers)
  - Relationships (incoming/outgoing edges)
  - Signature (if Function/Class)
- "Go to source" button (open in editor)

### 4.5 RepoSelector

**Purpose:** Switch between indexed repositories

**UI:**
- Dropdown with repo names
- Shows symbol count badge
- "Refresh" button to re-index

### 4.6 AnalyticsDashboard

**Purpose:** Show token usage and savings

**Charts:**
- Line chart: Tokens saved over time (daily)
- Bar chart: Queries by intent type
- Summary cards: Total queries, total savings, avg per query

**Libraries:** Recharts or Chart.js

### 4.7 QueryHistory

**Purpose:** Log of past queries

**UI:**
- Scrollable list
- Each entry shows: query text, timestamp, result count
- Click to re-run query
- Clear history button

---

## 5. Data Models

### 5.1 Graph Node

```typescript
interface GraphNode {
  id: string;
  name: string;
  type: 'File' | 'Function' | 'Class' | 'Interface';
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  signature?: string;
}
```

### 5.2 Graph Edge

```typescript
interface GraphEdge {
  source: string;
  target: string;
  type: 'IMPORTS' | 'CALLS' | 'EXTENDS' | 'IMPLEMENTS' | 'CONTAINS_REL';
}
```

### 5.3 Query Result

```typescript
interface QueryResult {
  id: string;
  name: string;
  type: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  score: number;
}
```

### 5.4 Analytics

```typescript
interface Analytics {
  period: 'day' | 'week' | 'month';
  totalQueries: number;
  totalTokensSaved: number;
  daily: Array<{
    date: string;
    queries: number;
    tokensSaved: number;
  }>;
  byIntent: Record<string, number>;
}
```

---

## 6. Implementation Phases

### Phase 1: MVP (Week 1)

- [ ] Set up React + Vite project
- [ ] Implement Express server with basic routes
- [ ] Connect to existing KuzuDB storage
- [ ] ForceGraph component with D3.js
- [ ] NodeFilter component
- [ ] RepoSelector component
- [ ] Basic node detail panel
- [ ] Integration testing

### Phase 2: Search & Navigation (Week 2)

- [ ] SearchBar with API integration
- [ ] Node highlighting on search
- [ ] Zoom/pan controls
- [ ] Query history component
- [ ] Better edge visualization

### Phase 3: Analytics (Week 3)

- [ ] Token tracking middleware
- [ ] AnalyticsDashboard with charts
- [ ] Daily/weekly/monthly toggles
- [ ] Export functionality

### Phase 4: Polish (Week 4)

- [ ] UI/UX improvements
- [ ] Performance optimization
- [ ] Error handling
- [ ] Responsive design
- [ ] Unit tests

---

## 7. Technology Stack

| Layer | Technology |
|-------|-------------|
| Frontend | React 18 + Vite |
| Graph Visualization | D3.js v7 |
| Charts | Recharts |
| HTTP Client | Axios |
| Styling | Tailwind CSS |
| Backend Server | Express.js or Fastify |
| Database | KuzuDB (existing) |
| State Management | React Context + useReducer |

---

## 8. Security Considerations

- CORS configuration for local development
- Input validation on all API endpoints
- Sanitize graph data before rendering (prevent XSS)
- Rate limiting on API endpoints (future)

---

## 9. Performance Targets

- Initial graph load: < 2 seconds for 1000 nodes
- Search response: < 500ms
- Graph interaction (zoom/pan): 60fps
- Memory usage: < 200MB for large graphs

---

## 10. Open Questions

1. **Authentication:** Should the dashboard have auth? (MVP: No, local-only)
2. **Real-time updates:** Should graph update live when repo re-indexes? (Future)
3. **Multiple graph views:** Tree vs Force vs Table? (Future)
4. **Export:** Export graph as PNG/JSON? (Future)

---

## 11. Dependencies to Add

### Backend (package.json)
```json
{
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5"
  }
}
```

### Frontend (web/package.json)
```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "d3": "^7.8.5",
    "recharts": "^2.10.0",
    "axios": "^1.6.0"
  },
  "devDependencies": {
    "@types/d3": "^7.4.0",
    "autoprefixer": "^10.4.16",
    "postcss": "^8.4.32",
    "tailwindcss": "^3.4.0",
    "vite": "^5.0.0"
  }
}
```

---

## 12. CLI Commands

```bash
# Start HTTP server (with web UI)
code-atlas serve                    # Default port 3000
code-atlas serve --port 8080        # Custom port
code-atlas serve --open             # Auto-open browser

# Development
cd web && npm run dev               # Start React dev server
npm run serve                       # Start API server only
```
