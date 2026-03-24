import * as fs from 'fs/promises';
import * as path from 'path';
import { execSync } from 'child_process';
import { Symbol } from '../parser/types.js';
import { LLMIndexer, SymbolSummary } from './LLMIndexer.js';

export interface IncrementalIndexConfig {
  repoPath: string;
  indexer: LLMIndexer;
  batchSize: number;
}

export interface IndexState {
  indexedAt: number;
  fileHashes: Map<string, string>;
  symbolSummaries: Map<string, SymbolSummary>;
}

export class IncrementalIndexer {
  private config: IncrementalIndexConfig;
  private state: IndexState;

  constructor(config: IncrementalIndexConfig) {
    this.config = config;
    this.state = {
      indexedAt: 0,
      fileHashes: new Map(),
      symbolSummaries: new Map()
    };
  }

  async loadState(): Promise<void> {
    try {
      const statePath = path.join(this.config.repoPath, '.code-atlas', 'index-state.json');
      const stateData = await fs.readFile(statePath, 'utf-8');
      const parsed = JSON.parse(stateData);
      
      this.state.indexedAt = parsed.indexedAt;
      this.state.fileHashes = new Map(parsed.fileHashes);
      this.state.symbolSummaries = new Map(parsed.symbolSummaries);
    } catch {
      this.state = {
        indexedAt: 0,
        fileHashes: new Map(),
        symbolSummaries: new Map()
      };
    }
  }

  async saveState(): Promise<void> {
    const indexPath = path.join(this.config.repoPath, '.code-atlas');
    await fs.mkdir(indexPath, { recursive: true });
    
    const statePath = path.join(indexPath, 'index-state.json');
    const stateData = JSON.stringify({
      indexedAt: this.state.indexedAt,
      fileHashes: Object.fromEntries(this.state.fileHashes),
      symbolSummaries: Object.fromEntries(this.state.symbolSummaries)
    }, null, 2);
    
    await fs.writeFile(statePath, stateData, 'utf-8');
  }

  async getChangedFiles(): Promise<string[]> {
    try {
      const output = execSync('git diff --name-only HEAD', {
        cwd: this.config.repoPath,
        encoding: 'utf-8'
      });
      
      return output
        .split('\n')
        .filter(Boolean)
        .map(file => path.join(this.config.repoPath, file))
        .filter(file => this.isCodeFile(file));
    } catch {
      return [];
    }
  }

  private isCodeFile(filePath: string): boolean {
    const ext = path.extname(filePath);
    return ['.ts', '.tsx', '.js', '.jsx'].includes(ext);
  }

  private async computeFileHash(filePath: string): Promise<string> {
    const content = await fs.readFile(filePath, 'utf-8');
    const crypto = await import('crypto');
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  async getFilesToUpdate(): Promise<string[]> {
    const changedFiles = await this.getChangedFiles();
    const filesToUpdate: string[] = [];

    for (const file of changedFiles) {
      const currentHash = await this.computeFileHash(file);
      const previousHash = this.state.fileHashes.get(file);

      if (!previousHash || previousHash !== currentHash) {
        filesToUpdate.push(file);
      }
    }

    return filesToUpdate;
  }

  async updateIndex(
    filesToUpdate: string[],
    symbols: Symbol[],
    sourceFiles: Map<string, string>
  ): Promise<void> {
    // Filter symbols to only those in changed files
    const symbolsToUpdate = symbols.filter(sym => 
      filesToUpdate.includes(sym.filePath)
    );

    if (symbolsToUpdate.length === 0) {
      return;
    }

    const newSummaries = await this.config.indexer.generateBulkSummaries(
      symbolsToUpdate,
      sourceFiles
    );

    for (const summary of newSummaries) {
      this.state.symbolSummaries.set(summary.id, summary);
    }

    for (const file of filesToUpdate) {
      const hash = await this.computeFileHash(file);
      this.state.fileHashes.set(file, hash);
    }

    this.state.indexedAt = Date.now();
  }

  async incrementalUpdate(
    symbols: Symbol[],
    sourceFiles: Map<string, string>
  ): Promise<number> {
    await this.loadState();
    
    const filesToUpdate = await this.getFilesToUpdate();
    
    if (filesToUpdate.length === 0) {
      return 0;
    }

    await this.updateIndex(filesToUpdate, symbols, sourceFiles);
    await this.saveState();

    return filesToUpdate.length;
  }

  getSymbolSummary(symbolId: string): SymbolSummary | undefined {
    return this.state.symbolSummaries.get(symbolId);
  }

  getAllSummaries(): SymbolSummary[] {
    return Array.from(this.state.symbolSummaries.values());
  }
}