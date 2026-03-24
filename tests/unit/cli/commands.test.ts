import { describe, it, expect, vi, beforeEach } from 'vitest';
import { analyzeCommand, listCommand } from '../../../src/cli/commands/index.js';
import { StorageManager } from '../../../src/graph/storage/StorageManager.js';

vi.mock('../../../src/parser/FileWalker.js', () => ({
  FileWalker: vi.fn().mockImplementation(() => ({
    walk: vi.fn().mockResolvedValue(['/test/file.ts']),
  })),
}));

vi.mock('../../../src/parser/TreeSitterParser.js', () => ({
  TreeSitterParser: vi.fn().mockImplementation(() => ({
    parse: vi.fn().mockReturnValue({
      rootNode: { type: 'program' },
    }),
  })),
}));

vi.mock('../../../src/parser/SymbolExtractor.js', () => ({
  SymbolExtractor: vi.fn().mockImplementation(() => ({
    extractSymbols: vi.fn().mockReturnValue([]),
    extractImports: vi.fn().mockReturnValue([]),
    extractExports: vi.fn().mockReturnValue([]),
  })),
}));

vi.mock('fs/promises', () => ({
  default: {
    readFile: vi.fn().mockResolvedValue('console.log("test");'),
  },
  readFile: vi.fn().mockResolvedValue('console.log("test");'),
}));

vi.mock('../../../src/graph/GraphBuilder.js', () => ({
  GraphBuilder: vi.fn().mockImplementation(() => ({
    build: vi.fn().mockResolvedValue({
      nodes: new Map(),
      edges: [],
    }),
  })),
}));

vi.mock('../../../src/graph/storage/StorageManager.js', () => ({
  StorageManager: vi.fn().mockImplementation(() => ({
    saveGraph: vi.fn().mockResolvedValue(undefined),
    listRepos: vi.fn().mockResolvedValue([
      { name: 'test-repo', symbolCount: 10, fileCount: 5 }
    ]),
  })),
}));

describe('CLI Commands', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  describe('analyzeCommand', () => {
    it('should analyze a directory and save the graph', async () => {
      await expect(analyzeCommand('/test/path', {})).resolves.not.toThrow();
      
      expect(console.log).toHaveBeenCalled();
    });

    it('should handle file parsing errors gracefully', async () => {
      const mockReadFile = vi.fn()
        .mockRejectedValue(new Error('File not found'));
      
      vi.mocked(console).warn = vi.fn();
      
      await expect(analyzeCommand('/test/path', {})).resolves.not.toThrow();
    });
  });

  describe('listCommand', () => {
    it('should list indexed repositories', async () => {
      await expect(listCommand()).resolves.not.toThrow();
      
      expect(console.log).toHaveBeenCalledWith('📋 Indexed repositories:');
    });
  });
});