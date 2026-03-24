export interface Node {
  id: string;
  type: 'File' | 'Function' | 'Class' | 'Module' | 'Interface' | 'Variable';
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

export interface Graph {
  nodes: Map<string, Node>;
  edges: Edge[];
}
