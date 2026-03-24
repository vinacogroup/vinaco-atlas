import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StorageManager } from '../../../src/graph/storage/StorageManager.js';
import { Graph } from '../../../src/graph/schema.js';

vi.mock('../../../src/graph/storage/KuzuDBStorage.js', () => ({
  KuzuDBStorage: vi.fn().mockImplementation(() => ({
    initialize: vi.fn().mockResolvedValue(undefined),
    saveGraph: vi.fn().mockResolvedValue(undefined),
    query: vi.fn().mockResolvedValue({ rows: [] }),
  })),
}));

describe('StorageManager', () => {
  let storageManager: StorageManager;

  beforeEach(() => {
    storageManager = new StorageManager('/tmp/test-registry.json');
  });

  it('should create storage instance', async () => {
    const storage = await storageManager.getStorage('/tmp/test-repo');
    expect(storage).toBeDefined();
  });

  it('should save graph correctly', async () => {
    const mockGraph: Graph = {
      nodes: new Map(),
      edges: [],
    };

    await expect(storageManager.saveGraph('/tmp/test-repo', mockGraph)).resolves.not.toThrow();
  });

  it('should list repos', async () => {
    const repos = await storageManager.listRepos();
    expect(Array.isArray(repos)).toBe(true);
  });

  it('should generate correct repo ID', () => {
    const repoPath = '/path/to/my/repo';
    const repoId = storageManager['getRepoId'](repoPath);
    
    expect(typeof repoId).toBe('string');
    expect(repoId).toContain('path_to_my_repo');
  });

  it('should get correct repo name', () => {
    const repoPath = '/path/to/my/repo';
    const repoName = storageManager['getRepoName'](repoPath);

    expect(typeof repoName).toBe('string');
    expect(repoName).toBe('_path_to_my_repo');
  });
});