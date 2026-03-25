import { Node } from "../graph/schema.js";
import { StorageManager } from "../graph/storage/StorageManager.js";
import { escapeCypherString } from "../utils/cypher-utils.js";
import { Intent } from "../context/intent/IntentDetector.js";
import { IntentStrategy } from "../context/intent/IntentStrategy.js";
import {
  RankingEngine,
  RankingFactors,
  RankedNode,
} from "../context/ranking/RankingEngine.js";
import { sessionMemory } from "../context/session/SessionMemory.js";
import { CentralityCalculator } from "../context/ranking/CentralityCalculator.js";

export interface HybridQueryParams {
  query: string;
  intent: Intent;
  sessionId: string;
  repo?: string;
  limit?: number;
}

export class HybridQueryEngine {
  private intentStrategy = new IntentStrategy();
  private rankingEngine = new RankingEngine();
  private storage: any;
  private sessionMemory: any;

  constructor(storage: any, sessionMemory: any) {
    this.storage = storage;
    this.sessionMemory = sessionMemory;
  }

  async query(params: HybridQueryParams): Promise<RankedNode[]> {
    const safeQuery = escapeCypherString(params.query);
    const seedLimit = Math.min(Math.max(5, params.limit || 20), 100);

    const seedRows = await this.storage.query(`
      MATCH (s:Symbol)
      WHERE s.name CONTAINS '${safeQuery}' OR s.signature CONTAINS '${safeQuery}'
      RETURN s
      LIMIT ${seedLimit}
    `);

    const seeds = this.mapRowsToNodes(seedRows.rows || []);
    if (seeds.length === 0) {
      return [];
    }

    const strategy = this.intentStrategy.getStrategy(params.intent);
    this.applyIntentWeights(params.intent);
    const expanded = await this.expandNodes(
      this.storage,
      seeds,
      strategy.maxDepth,
      strategy.priorityEdges,
    );
    const allNodes = this.uniqueById([...seeds, ...expanded]);

    const centralityCalc = new CentralityCalculator(this.storage);
    const factors = new Map<string, RankingFactors>();

    for (const node of allNodes) {
      factors.set(node.id, {
        confidence: this.computeConfidence(node),
        semanticSimilarity: this.computeSemanticSimilarity(node, params.query),
        recency: this.sessionMemory.getRecencyScore(params.sessionId, node.id),
        centrality: await centralityCalc.computeDegreeCentrality(node.id),
        sessionRelevance: this.sessionMemory.getRelevanceScore(
          params.sessionId,
          node.id,
        ),
      });
    }

    const ranked = this.rankingEngine.rankNodes(allNodes, factors);
    return this.pruneByTokenBudget(ranked, 8000).slice(0, params.limit || 20);
  }

  private async expandNodes(
    storage: any,
    seeds: Node[],
    maxDepth: number,
    edgeTypes: string[],
  ): Promise<Node[]> {
    const visited = new Set<string>(seeds.map((n) => n.id));
    let frontier = [...seeds];
    const collected: Node[] = [];

    for (let depth = 0; depth < maxDepth; depth++) {
      if (frontier.length === 0) {
        break;
      }

      const next: Node[] = [];
      for (const current of frontier) {
        const safeId = escapeCypherString(current.id);
        for (const edgeType of edgeTypes) {
          try {
            const rows = await storage.query(`
              MATCH (a:Symbol {id: '${safeId}'})-[r:${edgeType}]->(b:Symbol)
              RETURN b
              LIMIT 20
            `);

            const neighbors = this.mapRowsToNodes(
              (rows.rows || []).map((r: any) => r.b || r),
            );
            for (const neighbor of neighbors) {
              if (!visited.has(neighbor.id)) {
                visited.add(neighbor.id);
                collected.push(neighbor);
                next.push(neighbor);
              }
            }
          } catch {
            // No relationships found, continue to next edge type
          }
        }
      }
      frontier = next;
    }

    return collected;
  }

  private mapRowsToNodes(rows: any[]): Node[] {
    return rows
      .map((row) => row.s || row)
      .filter(Boolean)
      .map((s: any) => ({
        id: String(s.id),
        type: (s.type || "Function") as Node["type"],
        name: String(s.name || ""),
        filePath: s.filePath ? String(s.filePath) : undefined,
        lineStart: typeof s.lineStart === "number" ? s.lineStart : undefined,
        lineEnd: typeof s.lineEnd === "number" ? s.lineEnd : undefined,
        signature: s.signature ? String(s.signature) : undefined,
        summary: s.summary ? String(s.summary) : undefined,
        tags: this.parseTagsField(s.tags),
        confidence:
          typeof s.confidence === "number"
            ? s.confidence
            : Number(s.confidence || 0),
        createdAt: Number(s.createdAt || Date.now()),
        updatedAt: Number(s.updatedAt || Date.now()),
      }))
      .filter((n) => n.id && n.name);
  }

  private computeConfidence(node: Node): number {
    if (typeof node.confidence === "number" && node.confidence > 0) {
      return Number(Math.min(Math.max(node.confidence, 0), 1).toFixed(4));
    }

    if (node.signature && node.signature.length > 0) {
      return 0.85;
    }
    return 0.6;
  }

  private computeSemanticSimilarity(node: Node, query: string): number {
    const q = query.toLowerCase();
    const terms = q.split(/\s+/).filter(Boolean);
    const name = node.name.toLowerCase();
    const sig = (node.signature || "").toLowerCase();
    const summary = (node.summary || "").toLowerCase();
    const tagText = (node.tags || []).join(" ").toLowerCase();

    if (name === q) {
      return 1;
    }

    let score = 0;
    if (name.includes(q) || q.includes(name)) score = Math.max(score, 0.85);
    if (sig.includes(q)) score = Math.max(score, 0.75);
    if (summary.includes(q)) score = Math.max(score, 0.65);
    if (tagText.includes(q)) score = Math.max(score, 0.6);

    if (score < 0.65 && terms.length > 1) {
      const matchedTerms = terms.filter(
        (term) =>
          name.includes(term) ||
          sig.includes(term) ||
          summary.includes(term) ||
          tagText.includes(term),
      ).length;
      if (matchedTerms > 0) {
        score = Math.max(score, Math.min(0.25 + matchedTerms * 0.18, 0.7));
      }
    }

    return Number(score.toFixed(4));
  }

  private applyIntentWeights(intent: Intent): void {
    switch (intent) {
      case Intent.DEBUG:
        this.rankingEngine.setWeights({
          confidence: 0.25,
          semanticSimilarity: 0.2,
          recency: 0.15,
          centrality: 0.25,
          sessionRelevance: 0.15,
        });
        break;
      case Intent.REFACTOR:
        this.rankingEngine.setWeights({
          confidence: 0.2,
          semanticSimilarity: 0.2,
          recency: 0.1,
          centrality: 0.35,
          sessionRelevance: 0.15,
        });
        break;
      case Intent.FEATURE_DEVELOPMENT:
        this.rankingEngine.setWeights({
          confidence: 0.25,
          semanticSimilarity: 0.3,
          recency: 0.1,
          centrality: 0.15,
          sessionRelevance: 0.2,
        });
        break;
      case Intent.EXPLORATION:
      default:
        this.rankingEngine.setWeights({
          confidence: 0.3,
          semanticSimilarity: 0.25,
          recency: 0.1,
          centrality: 0.15,
          sessionRelevance: 0.2,
        });
        break;
    }
  }

  private parseTagsField(raw: unknown): string[] {
    if (Array.isArray(raw)) {
      return raw.map((item) => String(item));
    }
    if (typeof raw !== "string" || raw.trim() === "") {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item));
      }
      return [];
    } catch {
      return raw
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  private pruneByTokenBudget(
    nodes: RankedNode[],
    maxTokens: number,
  ): RankedNode[] {
    let total = 0;
    const result: RankedNode[] = [];

    for (const node of nodes) {
      const estimated = this.estimateTokens(node);
      if (total + estimated > maxTokens) {
        break;
      }
      result.push(node);
      total += estimated;
    }

    return result;
  }

  private estimateTokens(node: Node): number {
    const span = Math.max(1, (node.lineEnd || 0) - (node.lineStart || 0));
    return Math.ceil((span * 80) / 4);
  }

  private uniqueById(nodes: Node[]): Node[] {
    const map = new Map<string, Node>();
    for (const n of nodes) {
      if (!map.has(n.id)) {
        map.set(n.id, n);
      }
    }
    return [...map.values()];
  }
}
