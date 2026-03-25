import * as os from 'os';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Graph } from '../../graph/schema.js';
import { KuzuDBStorage } from './KuzuDBStorage.js';

export interface RepoMetadata {
  id: string;
  name: string;
  path: string;
  indexedAt: number;
  symbolCount: number;
  fileCount: number;
}

export class StorageManager {
  private storageMap: Map<string, KuzuDBStorage> = new Map();
  /** Coalesce concurrent opens for the same repo path (single embedded DB file). */
  private pendingOpens: Map<string, Promise<KuzuDBStorage>> = new Map();
  private registryPath: string;

  constructor(registryPath: string) {
    this.registryPath = registryPath.replace(/^~/, os.homedir());
  }

  async getStorage(repoPath: string): Promise<KuzuDBStorage> {
    if (this.storageMap.has(repoPath)) {
      const storage = this.storageMap.get(repoPath)!;
      // Test if storage is still accessible
      try {
        await storage.query("RETURN 1 LIMIT 1");
        return storage;
      } catch (error) {
        console.log(`Storage for ${repoPath} is no longer accessible, recreating...`);
        // Remove the bad storage and create a new one
        try {
          await storage.close(); // Close the problematic storage
        } catch (closeError) {
          console.warn(`Failed to close problematic storage for ${repoPath}:`, closeError);
        }
        this.storageMap.delete(repoPath);
      }
    }

    const inflight = this.pendingOpens.get(repoPath);
    if (inflight) {
      return inflight;
    }

    const promise = (async () => {
      const storagePath = this.getStoragePath(repoPath);
      console.log(`StorageManager: getting storage for path: ${repoPath}, storagePath: ${storagePath}`);
      await this.ensureDirectoryExists(storagePath);

      const storage = new KuzuDBStorage(storagePath);
      try {
        await storage.initialize();
      } catch (initError) {
        console.error(`Failed to initialize storage for ${repoPath}:`, initError);
        throw initError;
      }

      this.storageMap.set(repoPath, storage);
      return storage;
    })();

    this.pendingOpens.set(repoPath, promise);
    try {
      return await promise;
    } finally {
      this.pendingOpens.delete(repoPath);
    }
  }

  async saveGraph(repoPath: string, graph: Graph) {
    const storage = await this.getStorage(repoPath);
    await storage.saveGraph(graph);
    
    await this.updateRegistry(repoPath, graph);
  }

  async listRepos(): Promise<RepoMetadata[]> {
    try {
      await this.ensureDirectoryExists(this.registryPath);
      const data = await fs.readFile(this.registryPath, 'utf-8');
      const entries = JSON.parse(data);
      return Object.values(entries);
    } catch (error: any) {
      return [];
    }
  }

  private async updateRegistry(repoPath: string, graph: Graph) {
    try {
      await this.ensureDirectoryExists(this.registryPath);
      
      let registry: Record<string, RepoMetadata> = {};
      try {
        const data = await fs.readFile(this.registryPath, 'utf-8');
        registry = JSON.parse(data);
      } catch {
      }

      const repoId = this.getRepoId(repoPath);
      const fileCount = new Set([...graph.nodes.values()].map(n => n.filePath)).size;
      const symbolCount = [...graph.nodes.values()].filter(n => n.type !== 'File').length;

      registry[repoId] = {
        id: repoId,
        name: path.basename(repoPath),
        path: repoPath,
        indexedAt: Date.now(),
        symbolCount,
        fileCount
      };

      await fs.writeFile(this.registryPath, JSON.stringify(registry, null, 2), 'utf-8');
    } catch (error: any) {
      console.warn(`Failed to update registry: ${error.message}`);
    }
  }

  private getRepoId(repoPath: string): string {
    return repoPath.replace(/[\/\\]/g, '_');
  }

  private async ensureDirectoryExists(filePath: string) {
    try {
      await fs.mkdir(path.dirname(filePath), { recursive: true });
    } catch (error: any) {
      throw new Error(`Failed to create directory: ${error.message}`);
    }
  }

  private getStoragePath(repoPath: string): string {
    const repoName = this.getRepoName(repoPath);
    return path.join(os.homedir(), '.code-atlas', 'graph', repoName);
  }

  private getRepoName(repoPath: string): string {
    return repoPath.replace(/[\/\\]/g, '_');
  }

  async closeStorage(repoPath: string) {
    if (this.storageMap.has(repoPath)) {
      const storage = this.storageMap.get(repoPath)!;
      try {
        await storage.close();
      } catch (error) {
        console.warn(`Failed to close storage for ${repoPath}:`, error);
      } finally {
        this.storageMap.delete(repoPath);
      }
    }
  }

  async closeAll() {
    for (const [repoPath, storage] of this.storageMap.entries()) {
      try {
        await storage.close();
      } catch (error) {
        console.warn(`Failed to close storage for ${repoPath}:`, error);
      }
    }
    this.storageMap.clear();
  }

  // Clean up unused storage instances periodically
  async cleanupUnusedStorages(keepAliveThresholdMs: number = 30 * 60 * 1000) { // 30 minutes default
    // Since we don't track access times in the current implementation,
    // this is a placeholder for future enhancement
    console.log(`StorageManager: Running cleanup, currently managing ${this.storageMap.size} storages`);
  }
}