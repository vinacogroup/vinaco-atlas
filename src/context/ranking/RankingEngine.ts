import { Node } from '../../graph/schema.js';

export interface RankingFactors {
  confidence: number;
  semanticSimilarity: number;
  recency: number;
  centrality: number;
  sessionRelevance: number;
}

export interface RankedNode extends Node {
  score: number;
}

export class RankingEngine {
  private weights: RankingFactors = {
    confidence: 0.3,
    semanticSimilarity: 0.2,
    recency: 0.1,
    centrality: 0.2,
    sessionRelevance: 0.2,
  };

  setWeights(weights: Partial<RankingFactors>): void {
    this.weights = {
      ...this.weights,
      ...weights,
    };
  }

  computeScore(factors: RankingFactors): number {
    const score =
      this.weights.confidence * this.clamp01(factors.confidence) +
      this.weights.semanticSimilarity * this.clamp01(factors.semanticSimilarity) +
      this.weights.recency * this.clamp01(factors.recency) +
      this.weights.centrality * this.clamp01(factors.centrality) +
      this.weights.sessionRelevance * this.clamp01(factors.sessionRelevance);

    return Number(score.toFixed(4));
  }

  rankNodes(nodes: Node[], factors: Map<string, RankingFactors>): RankedNode[] {
    return nodes
      .map((node) => {
        const base = factors.get(node.id) || this.defaultFactors();
        return {
          ...node,
          score: this.computeScore(base),
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  private defaultFactors(): RankingFactors {
    return {
      confidence: 0.5,
      semanticSimilarity: 0,
      recency: 0,
      centrality: 0.5,
      sessionRelevance: 0,
    };
  }

  private clamp01(v: number): number {
    if (Number.isNaN(v)) return 0;
    if (v < 0) return 0;
    if (v > 1) return 1;
    return v;
  }
}
