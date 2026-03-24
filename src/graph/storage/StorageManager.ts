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
  private registryPath: string;

  constructor(registryPath: string) {
    this.registryPath = registryPath.replace(/^~/, os.homedir());
  }

  async getStorage(repoPath: string): Promise<KuzuDBStorage> {
    if (this.storageMap.has(repoPath)) {
      return this.storageMap.get(repoPath)!;
    }

    const storagePath = this.getStoragePath(repoPath);
    await this.ensureDirectoryExists(storagePath);
    
    const storage = new KuzuDBStorage(storagePath);
    await storage.initialize();

    this.storageMap.set(repoPath, storage);
    return storage;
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
}