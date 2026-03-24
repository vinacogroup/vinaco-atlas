import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IntentDetector, Intent } from '../../../../src/context/intent/IntentDetector';

describe('IntentDetector', () => {
  let detector: IntentDetector;

  beforeEach(() => {
    detector = new IntentDetector();
  });

  describe('detectIntent', () => {
    it('should detect debug intent', async () => {
      const result = await detector.detectIntent('why is this code broken');
      expect(result).toBe(Intent.DEBUG);
    });

    it('should detect feature development intent', async () => {
      const result = await detector.detectIntent('how to implement a class');
      expect(result).toBe(Intent.FEATURE_DEVELOPMENT);
    });

    it('should detect refactor intent', async () => {
      const result = await detector.detectIntent('how to refactor this function');
      expect(result).toBe(Intent.REFACTOR);
    });

    it('should detect exploration intent', async () => {
      const result = await detector.detectIntent('what is a function');
      expect(result).toBe(Intent.EXPLORATION);
    });

    it('should default to exploration for unclear queries', async () => {
      const result = await detector.detectIntent('some random text');
      expect(result).toBe(Intent.EXPLORATION);
    });
  });

  describe('detectIntentHeuristic', () => {
    it('should detect debug intent via heuristic', () => {
      // @ts-ignore - accessing private method for testing
      const result = (detector as any).detectIntentHeuristic('fix this bug');
      expect(result).toBe(Intent.DEBUG);
    });

    it('should detect feature development intent via heuristic', () => {
      // @ts-ignore - accessing private method for testing
      const result = (detector as any).detectIntentHeuristic('implement a new feature');
      expect(result).toBe(Intent.FEATURE_DEVELOPMENT);
    });

    it('should detect refactor intent via heuristic', () => {
      // @ts-ignore - accessing private method for testing
      const result = (detector as any).detectIntentHeuristic('refactor this function');
      expect(result).toBe(Intent.REFACTOR);
    });

    it('should default to exploration via heuristic', () => {
      // @ts-ignore - accessing private method for testing
      const result = (detector as any).detectIntentHeuristic('some random text');
      expect(result).toBe(Intent.EXPLORATION);
    });
  });
});