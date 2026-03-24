import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { StorageManager } from '../../src/graph/storage/StorageManager';
import { KuzuDBStorage } from '../../src/graph/storage/KuzuDBStorage';
import { QueryCache } from '../../src/optimization/QueryCache';
import { ConnectionPool } from '../../src/optimization/ConnectionPool';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

const testDir = path.join(os.tmpdir(), 'code-atlas-e2e-test');

async function cleanup() {
  try {
    await fs.rm(testDir, { recursive: true, force: true });
  } catch {
  }
}

beforeAll(async () => {
  await cleanup();
  await fs.mkdir(testDir, { recursive: true });
});

afterAll(async () => {
  await cleanup();
});

describe('CodeAtlas E2E', () => {
  describe('QueryCache', () => {
    it('should cache and retrieve results', () => {
      const cache = new QueryCache(60000);

      cache.set('key1', { result: 'test' });
      const cached = cache.get<{ result: string }>('key1');

      expect(cached).toBeDefined();
      expect(cached?.result).toBe('test');
    });

    it('should return null for expired entries', async () => {
      const cache = new QueryCache(10);

      cache.set('key1', 'value');
      expect(cache.get('key1')).toBe('value');

      await new Promise((r) => setTimeout(r, 20));
      expect(cache.get('key1')).toBeNull();
    });

    it('should generate consistent cache keys', () => {
      const key1 = QueryCache.generateKey({ b: 2, a: 1 });
      const key2 = QueryCache.generateKey({ a: 1, b: 2 });

      expect(key1).toBe(key2);
    });

    it('should evict oldest entries when max size reached', () => {
      const cache = new QueryCache(60000, 3);

      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.set('key3', 'value3');
      cache.set('key4', 'value4');

      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key4')).toBe('value4');
    });
  });

  describe('ConnectionPool', () => {
    it('should manage connections efficiently', () => {
      const getPath = (id: string) => path.join(testDir, `db-${id}`);

      const pool = new ConnectionPool(getPath, {
        maxConnections: 2,
        evictionTimeoutMs: 1000,
      });

      const conn1 = pool.get('repo1');
      const conn2 = pool.get('repo2');

      expect(conn1).toBeDefined();
      expect(conn2).toBeDefined();
      expect(pool.getStats().active).toBe(2);

      pool.closeAll();
    });

    it('should evict stale connections', async () => {
      const getPath = (id: string) => path.join(testDir, `db-stale-${id}`);

      const pool = new ConnectionPool(getPath, {
        maxConnections: 2,
        evictionTimeoutMs: 50,
      });

      pool.get('repo1');
      pool.get('repo2');

      expect(pool.getStats().active).toBe(2);

      await new Promise((r) => setTimeout(r, 100));

      pool.get('repo3');

      expect(pool.getStats().active).toBeLessThanOrEqual(2);

      pool.closeAll();
    });
  });

  describe('StorageManager', () => {
    it('should list repos from registry', async () => {
      const registryPath = path.join(testDir, 'registry.json');
      const manager = new StorageManager(registryPath);

      const repos = await manager.listRepos();
      expect(Array.isArray(repos)).toBe(true);
    });
  });
});
