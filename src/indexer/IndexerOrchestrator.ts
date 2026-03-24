import { Symbol } from '../parser/types.js';
import { Graph } from '../graph/schema.js';
import { KuzuDBStorage } from '../graph/storage/KuzuDBStorage.js';
import { LLMIndexer, SymbolSummary } from './LLMIndexer.js';
import { BatchProcessor } from './BatchProcessor.js';
import { IncrementalIndexer } from './IncrementalIndexer.js';

export interface IndexerConfig {
  llmConfig: import('./LLMIndexer.js').LLMConfig;
  batchSize?: number;
  incremental?: boolean;
}

export class IndexerOrchestrator {
  private indexer: LLMIndexer;
  private batchProcessor: BatchProcessor;
  private incrementalIndexer?: IncrementalIndexer;
  private config: IndexerConfig;

  constructor(config: IndexerConfig) {
    this.config = config;
    this.indexer = new LLMIndexer(config.llmConfig);
    this.batchProcessor = new BatchProcessor({
      batchSize: config.batchSize || 10,
      delayMs: 1000,
      maxRetries: 3
    });
  }

  async initializeIncremental(repoPath: string): Promise<void> {
    this.incrementalIndexer = new IncrementalIndexer({
      repoPath,
      indexer: this.indexer,
      batchSize: this.config.batchSize || 10
    });
  }

  async indexSymbols(
    symbols: Symbol[],
    sourceFiles: Map<string, string>,
    onProgress?: (processed: number, total: number) => void
  ): Promise<SymbolSummary[]> {
    if (this.config.incremental && this.incrementalIndexer) {
      const updatedCount = await this.incrementalIndexer.incrementalUpdate(symbols, sourceFiles);
      
      if (updatedCount === 0) {
        return this.incrementalIndexer.getAllSummaries();
      }
      
      const filesToUpdate = await this.incrementalIndexer.getFilesToUpdate();
      const symbolsToUpdate = symbols.filter(sym => 
        filesToUpdate.includes(sym.filePath)
      );
      
      const newSummaries = await this.batchProcessor.processBatch(
        symbolsToUpdate,
        async (symbol) => {
          const sourceCode = sourceFiles.get(symbol.filePath) || '';
          return this.indexer.generateSummary(symbol, sourceCode);
        },
        onProgress
      );
      
      return newSummaries;
    } else {
      return await this.batchProcessor.processBatch(
        symbols,
        async (symbol) => {
          const sourceCode = sourceFiles.get(symbol.filePath) || '';
          return this.indexer.generateSummary(symbol, sourceCode);
        },
        onProgress
      );
    }
  }

  async enrichGraph(
    graph: Graph,
    symbols: Symbol[],
    sourceFiles: Map<string, string>
  ): Promise<Graph> {
    const summaries = await this.indexSymbols(symbols, sourceFiles);
    
    const enrichedGraph: Graph = {
      nodes: new Map(graph.nodes),
      edges: [...graph.edges]
    };

    for (const symbol of symbols) {
      const summary = summaries.find(s => s.id === symbol.id);
      if (summary) {
        const enrichedNode = {
          ...symbol,
          summary: summary.summary,
          tags: summary.tags,
          embedding: summary.embedding
        };
        
        enrichedGraph.nodes.set(symbol.id, enrichedNode as any);
      }
    }

    return enrichedGraph;
  }

  async saveEnrichedGraph(graph: Graph, storage: KuzuDBStorage): Promise<void> {
    await storage.saveGraph(graph);
  }

  getIncrementalIndexer(): IncrementalIndexer | undefined {
    return this.incrementalIndexer;
  }
}