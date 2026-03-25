export interface GraphNode {
  id: string;
  name: string;
  type: 'File' | 'Function' | 'Class' | 'Interface';
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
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

export interface QueryResult {
  id: string;
  name: string;
  type: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  score: number;
}

export interface Analytics {
  period: string;
  totalQueries: number;
  totalTokensSaved: number;
  daily: Array<{
    date: string;
    queries: number;
    tokensSaved: number;
  }>;
  byIntent: Record<string, number>;
}
