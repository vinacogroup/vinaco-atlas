import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RankingEngine, RankingFactors, RankedNode } from '../../../../src/context/ranking/RankingEngine';

describe('RankingEngine', () => {
  let rankingEngine: RankingEngine;

  beforeEach(() => {
    rankingEngine = new RankingEngine();
  });

  describe('computeScore', () => {
    it('should compute weighted score from factors', () => {
      const factors: RankingFactors = {
        confidence: 1.0,
        semanticSimilarity: 1.0,
        recency: 1.0,
        centrality: 1.0,
        sessionRelevance: 1.0,
      };

      const score = rankingEngine.computeScore(factors);

      expect(score).toBe(1.0);
    });

    it('should return 0 for all zero factors', () => {
      const factors: RankingFactors = {
        confidence: 0,
        semanticSimilarity: 0,
        recency: 0,
        centrality: 0,
        sessionRelevance: 0,
      };

      const score = rankingEngine.computeScore(factors);

      expect(score).toBe(0);
    });

    it('should clamp values to 0-1 range', () => {
      const factors: RankingFactors = {
        confidence: 2.0,
        semanticSimilarity: -1.0,
        recency: 0.5,
        centrality: 0.5,
        sessionRelevance: 0.5,
      };

      const score = rankingEngine.computeScore(factors);

      expect(score).toBe(0.55);
    });
  });

  describe('rankNodes', () => {
    it('should return empty array for empty input', () => {
      const nodes = [];
      const factors = new Map<string, RankingFactors>();

      const ranked = rankingEngine.rankNodes(nodes, factors);

      expect(ranked).toEqual([]);
    });

    it('should rank nodes by score descending', () => {
      const nodes = [
        { id: '1', name: 'node1', type: 'function' as const, content: '' },
        { id: '2', name: 'node2', type: 'function' as const, content: '' },
        { id: '3', name: 'node3', type: 'function' as const, content: '' },
      ];

      const factors = new Map<string, RankingFactors>([
        ['1', { confidence: 0.2, semanticSimilarity: 0.2, recency: 0.2, centrality: 0.2, sessionRelevance: 0.2 }],
        ['2', { confidence: 0.8, semanticSimilarity: 0.8, recency: 0.8, centrality: 0.8, sessionRelevance: 0.8 }],
        ['3', { confidence: 0.5, semanticSimilarity: 0.5, recency: 0.5, centrality: 0.5, sessionRelevance: 0.5 }],
      ]);

      const ranked = rankingEngine.rankNodes(nodes, factors);

      expect(ranked.length).toBe(3);
      expect(ranked[0].id).toBe('2');
      expect(ranked[1].id).toBe('3');
      expect(ranked[2].id).toBe('1');
    });

    it('should use default factors for missing nodes', () => {
      const nodes = [
        { id: '1', name: 'node1', type: 'function' as const, content: '' },
      ];

      const factors = new Map<string, RankingFactors>();

      const ranked = rankingEngine.rankNodes(nodes, factors);

      expect(ranked[0].score).toBe(0.25);
    });
  });

  describe('setWeights', () => {
    it('should update weights partially', () => {
      const newWeights = { confidence: 0.5 };

      rankingEngine.setWeights(newWeights);

      const factors: RankingFactors = {
        confidence: 1.0,
        semanticSimilarity: 1.0,
        recency: 1.0,
        centrality: 1.0,
        sessionRelevance: 1.0,
      };

      const score = rankingEngine.computeScore(factors);

      expect(score).toBe(1.2);
    });
  });
});
