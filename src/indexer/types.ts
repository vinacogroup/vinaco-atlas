import { Node } from '../graph/schema.js';

export interface EnrichedNode extends Node {
  summary?: string;
  tags?: string[];
  embedding?: number[];
  confidence?: number;
}

export interface SymbolSummary {
  id: string;
  summary: string;
  tags: string[];
  embedding?: number[];
  confidence: number;
}