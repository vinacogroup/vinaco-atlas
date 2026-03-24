import { Graph } from '../../graph/schema.js';
import { KuzuDBStorage } from './KuzuDBStorage.js';

export class StorageManager {
  private storageMap: Map<string, KuzuDBStorage> = new Map();
  private registryPath: string;

  constructor(registryPath: string) {
    this.registryPath = registryPath;
  }

  async getStorage(repoPath: string): Promise<KuzuDBStorage> {
    if (this.storageMap.has(repoPath)) {
      return this.storageMap.get(repoPath)!;
    }

    const storagePath = this.getStoragePath(repoPath);
    const storage = new KuzuDBStorage(storagePath);
    await storage.initialize();

    this.storageMap.set(repoPath, storage);
    return storage;
  }

  async saveGraph(repoPath: string, graph: Graph) {
    const storage = await this.getStorage(repoPath);
    await storage.saveGraph(graph);
  }

  private getStoragePath(repoPath: string): string {
    const repoName = this.getRepoName(repoPath);
    return `${process.env.HOME}/.code-atlas/graph/${repoName}`;
  }

  private getRepoName(repoPath: string): string {
    return repoPath.replace(/[\/\\]/g, '_');
  }
}
