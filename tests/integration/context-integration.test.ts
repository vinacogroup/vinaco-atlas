import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IntentDetector, Intent } from '../../src/context/intent/IntentDetector';
import { IntentStrategy } from '../../src/context/intent/IntentStrategy';
import { SessionMemory } from '../../src/context/session/SessionMemory';
import { RankingEngine, RankingFactors } from '../../src/context/ranking/RankingEngine';
import { CentralityCalculator } from '../../src/context/ranking/CentralityCalculator';
import { ContextCompressor, CompressionLevel } from '../../src/context/compression/ContextCompressor';

describe('Phase 3 Integration Tests', () => {
  describe('Intent Detection + Strategy', () => {
    it('should detect DEBUG intent and apply correct strategy', () => {
      const detector = new IntentDetector();
      const strategy = new IntentStrategy();

      const query = 'why is this code broken';
      const intent = detector.detectIntentHeuristic(query);
      const retrievalStrategy = strategy.getStrategy(intent);

      expect(intent).toBe(Intent.DEBUG);
      expect(retrievalStrategy.maxDepth).toBe(3);
      expect(retrievalStrategy.includeTests).toBe(true);
      expect(retrievalStrategy.expansionMode).toBe('depth');
    });

    it('should detect FEATURE_DEVELOPMENT intent and apply correct strategy', () => {
      const detector = new IntentDetector();
      const strategy = new IntentStrategy();

      const query = 'implement a new feature';
      const intent = detector.detectIntentHeuristic(query);
      const retrievalStrategy = strategy.getStrategy(intent);

      expect(intent).toBe(Intent.FEATURE_DEVELOPMENT);
      expect(retrievalStrategy.maxDepth).toBe(2);
      expect(retrievalStrategy.includeTests).toBe(false);
      expect(retrievalStrategy.expansionMode).toBe('breadth');
    });

    it('should detect REFACTOR intent and apply correct strategy', () => {
      const detector = new IntentDetector();
      const strategy = new IntentStrategy();

      const query = 'refactor this function';
      const intent = detector.detectIntentHeuristic(query);
      const retrievalStrategy = strategy.getStrategy(intent);

      expect(intent).toBe(Intent.REFACTOR);
      expect(retrievalStrategy.maxDepth).toBe(2);
      expect(retrievalStrategy.includeTests).toBe(true);
    });

    it('should detect EXPLORATION intent and apply correct strategy', () => {
      const detector = new IntentDetector();
      const strategy = new IntentStrategy();

      const query = 'what is this';
      const intent = detector.detectIntentHeuristic(query);
      const retrievalStrategy = strategy.getStrategy(intent);

      expect(intent).toBe(Intent.EXPLORATION);
      expect(retrievalStrategy.maxDepth).toBe(1);
      expect(retrievalStrategy.includeTests).toBe(false);
    });
  });

  describe('SessionMemory', () => {
    it('should track session state and provide recency scores', () => {
      const memory = new SessionMemory();

      memory.addQueriedNode('session1', 'node1');
      memory.addQuery('session1', 'test query');

      const recencyScore = memory.getRecencyScore('session1', 'node1');
      expect(recencyScore).toBeGreaterThan(0.9);

      const relevanceScore = memory.getRelevanceScore('session1', 'node1');
      expect(relevanceScore).toBe(1);
    });

    it('should maintain separate sessions', () => {
      const memory = new SessionMemory();

      memory.addQueriedNode('session1', 'node1');
      memory.addQueriedNode('session2', 'node2');

      expect(memory.getRecencyScore('session1', 'node1')).toBeGreaterThan(0);
      expect(memory.getRecencyScore('session2', 'node2')).toBeGreaterThan(0);
      expect(memory.getRecencyScore('session1', 'node2')).toBe(0);
    });

    it('should respect max queries limit', () => {
      const memory = new SessionMemory();

      for (let i = 0; i < 60; i++) {
        memory.addQuery('session1', `query ${i}`);
      }

      const state = memory.getOrCreate('session1');
      expect(state.lastQueries.length).toBeLessThanOrEqual(50);
    });
  });

  describe('RankingEngine', () => {
    it('should rank nodes by combined factors', () => {
      const engine = new RankingEngine();

      const nodes = [
        { id: '1', name: 'high', type: 'function' as const, content: '' },
        { id: '2', name: 'medium', type: 'function' as const, content: '' },
        { id: '3', name: 'low', type: 'function' as const, content: '' },
      ];

      const factors = new Map<string, RankingFactors>([
        ['1', { confidence: 1, semanticSimilarity: 1, recency: 1, centrality: 1, sessionRelevance: 1 }],
        ['2', { confidence: 0.5, semanticSimilarity: 0.5, recency: 0.5, centrality: 0.5, sessionRelevance: 0.5 }],
        ['3', { confidence: 0.1, semanticSimilarity: 0.1, recency: 0.1, centrality: 0.1, sessionRelevance: 0.1 }],
      ]);

      const ranked = engine.rankNodes(nodes, factors);

      expect(ranked[0].id).toBe('1');
      expect(ranked[1].id).toBe('2');
      expect(ranked[2].id).toBe('3');
    });

    it('should allow custom weight configuration', () => {
      const engine = new RankingEngine();
      engine.setWeights({ confidence: 1, semanticSimilarity: 0, recency: 0, centrality: 0, sessionRelevance: 0 });

      const factors: RankingFactors = {
        confidence: 0.5,
        semanticSimilarity: 1,
        recency: 1,
        centrality: 1,
        sessionRelevance: 1,
      };

      const score = engine.computeScore(factors);
      expect(score).toBe(0.5);
    });
  });

  describe('ContextCompressor', () => {
    it('should compress nodes at function level', async () => {
      const compressor = new ContextCompressor();

      const nodes = [
        { id: '1', name: 'func1', type: 'function' as const, filePath: 'test.ts', lineStart: 1, lineEnd: 10, content: '' },
        { id: '2', name: 'func2', type: 'function' as const, filePath: 'test.ts', lineStart: 20, lineEnd: 30, content: '' },
      ];

      const compressed = await compressor.compress(nodes, CompressionLevel.FUNCTION);

      expect(compressed).toContain('func1');
      expect(compressed).toContain('func2');
      expect(compressed).toContain('test.ts');
    });

    it('should compress nodes at cluster level', async () => {
      const compressor = new ContextCompressor();

      const nodes = [
        { id: '1', name: 'func1', type: 'function' as const, filePath: 'test.ts', content: '' },
        { id: '2', name: 'class1', type: 'class' as const, filePath: 'test.ts', content: '' },
        { id: '3', name: 'func2', type: 'function' as const, filePath: 'test.ts', content: '' },
      ];

      const compressed = await compressor.compress(nodes, CompressionLevel.CLUSTER);

      expect(compressed).toContain('function');
      expect(compressed).toContain('class');
      expect(compressed).toContain('2 nodes');
      expect(compressed).toContain('1 nodes');
    });

    it('should compress nodes at path level', async () => {
      const compressor = new ContextCompressor();

      const nodes = [
        { id: '1', name: 'start', type: 'function' as const, lineStart: 1, content: '' },
        { id: '2', name: 'middle', type: 'function' as const, lineStart: 50, content: '' },
        { id: '3', name: 'end', type: 'function' as const, lineStart: 100, content: '' },
      ];

      const compressed = await compressor.compress(nodes, CompressionLevel.PATH);

      expect(compressed).toContain('Flow');
      expect(compressed).toContain('start');
      expect(compressed).toContain('end');
      expect(compressed).toContain('->');
    });

    it('should handle empty nodes', async () => {
      const compressor = new ContextCompressor();

      const compressed = await compressor.compress([], CompressionLevel.FUNCTION);
      expect(compressed).toBe('');
    });
  });
});
