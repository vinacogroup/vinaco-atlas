export interface Node {
  id: string;
  type:
    | "File"
    | "Function"
    | "Class"
    | "Module"
    | "Interface"
    | "Variable"
    | "TypeAlias"
    | "Enum";
  name: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  signature?: string;
  summary?: string;
  tags?: string[];
  embedding?: number[];
  confidence?: number;
  createdAt: number;
  updatedAt: number;
}

export type EdgeType =
  | "IMPORTS"
  | "CALLS"
  | "EXTENDS"
  | "IMPLEMENTS"
  | "CONTAINS"
  | "CONTAINS_REL";

export interface Edge {
  srcId: string;
  tgtId: string;
  type: EdgeType;
  confidence: number;
  line?: number;
  createdAt: number;
}

export interface Graph {
  nodes: Map<string, Node>;
  edges: Edge[];
}
