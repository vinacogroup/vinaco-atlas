import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CentralityCalculator } from '../../../../src/context/ranking/CentralityCalculator';
import { KuzuDBStorage } from '../../../../src/graph/storage/KuzuDBStorage';

const mockStorage = {
  query: vi.fn(),
};

describe('CentralityCalculator', () => {
  let calculator: CentralityCalculator;

  beforeEach(() => {
    calculator = new CentralityCalculator(mockStorage as unknown as KuzuDBStorage);
    vi.clearAllMocks();
  });

  describe('computeDegreeCentrality', () => {
    it('should return 0 when node not found', async () => {
      mockStorage.query.mockResolvedValueOnce({ rows: [] });
      mockStorage.query.mockResolvedValueOnce({ rows: [{ maxDegree: 1 }] });
      
      const result = await calculator.computeDegreeCentrality('nonexistent');
      
      expect(result).toBe(0);
    });

    it('should return normalized degree centrality', async () => {
      mockStorage.query
        .mockResolvedValueOnce({ rows: [{ degree: 5 }] })
        .mockResolvedValueOnce({ rows: [{ maxDegree: 10 }] });
      
      const result = await calculator.computeDegreeCentrality('node1');
      
      expect(result).toBe(0.5);
    });

    it('should handle errors gracefully', async () => {
      mockStorage.query.mockRejectedValue(new Error('Query failed'));
      
      await expect(calculator.computeDegreeCentrality('node1')).rejects.toThrow('Query failed');
    });
  });
});
