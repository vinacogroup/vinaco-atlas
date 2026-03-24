import { KuzuDBStorage } from '../graph/storage/KuzuDBStorage.js';

export interface PoolConfig {
  maxConnections?: number;
  evictionTimeoutMs?: number;
}

export class ConnectionPool {
  private connections: Map<string, KuzuDBStorage> = new Map();
  private lastAccess: Map<string, number> = new Map();
  private maxConnections: number;
  private evictionTimeout: number;
  private getDbPath: (repoId: string) => string;

  constructor(
    getDbPath: (repoId: string) => string,
    config: PoolConfig = {}
  ) {
    this.getDbPath = getDbPath;
    this.maxConnections = config.maxConnections || 5;
    this.evictionTimeout = config.evictionTimeoutMs || 5 * 60 * 1000;
  }

  get(repoId: string): KuzuDBStorage {
    this.evictStale();

    if (this.connections.has(repoId)) {
      this.lastAccess.set(repoId, Date.now());
      return this.connections.get(repoId)!;
    }

    if (this.connections.size >= this.maxConnections) {
      this.evictOldest();
    }

    const storage = new KuzuDBStorage(this.getDbPath(repoId));
    this.connections.set(repoId, storage);
    this.lastAccess.set(repoId, Date.now());

    return storage;
  }

  async initialize(repoId: string): Promise<KuzuDBStorage> {
    const storage = this.get(repoId);
    await storage.initialize();
    return storage;
  }

  close(repoId: string): void {
    const conn = this.connections.get(repoId);
    if (conn) {
      conn.close?.();
      this.connections.delete(repoId);
      this.lastAccess.delete(repoId);
    }
  }

  closeAll(): void {
    for (const conn of this.connections.values()) {
      conn.close?.();
    }
    this.connections.clear();
    this.lastAccess.clear();
  }

  private evictStale(): void {
    const now = Date.now();

    for (const [repoId, lastTime] of this.lastAccess) {
      if (now - lastTime > this.evictionTimeout) {
        const conn = this.connections.get(repoId);
        conn?.close?.();
        this.connections.delete(repoId);
        this.lastAccess.delete(repoId);
      }
    }
  }

  private evictOldest(): void {
    let oldestRepo: string | null = null;
    let oldestTime = Infinity;

    for (const [repoId, time] of this.lastAccess) {
      if (time < oldestTime) {
        oldestTime = time;
        oldestRepo = repoId;
      }
    }

    if (oldestRepo) {
      const conn = this.connections.get(oldestRepo);
      conn?.close?.();
      this.connections.delete(oldestRepo);
      this.lastAccess.delete(oldestRepo);
    }
  }

  getStats(): { active: number; max: number; oldestAge: number } {
    const now = Date.now();
    let oldestAge = 0;

    for (const time of this.lastAccess.values()) {
      const age = now - time;
      if (age > oldestAge) oldestAge = age;
    }

    return {
      active: this.connections.size,
      max: this.maxConnections,
      oldestAge,
    };
  }
}
