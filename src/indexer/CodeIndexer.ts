import { Symbol } from "../parser/types.js";
import { KuzuDBStorage } from "../graph/storage/KuzuDBStorage.js";
import { IndexerOrchestrator } from "./IndexerOrchestrator.js";

export interface IndexerOptions {
  repoPath: string;
  incremental?: boolean;
  batchSize?: number;
  llmProvider?: "openai" | "anthropic" | "ollama";
  llmModel?: string;
  apiKey?: string;
}

export class CodeIndexer {
  private orchestrator: IndexerOrchestrator;

  constructor(options: IndexerOptions) {
    const llmConfig = {
      provider: options.llmProvider || "openai",
      apiKey: options.apiKey,
      model: options.llmModel || "gpt-4.1-mini",
      temperature: 0.2,
      maxTokens: 512,
    };

    this.orchestrator = new IndexerOrchestrator({
      llmConfig,
      batchSize: options.batchSize || 10,
      incremental: options.incremental,
    });

    if (options.incremental) {
      this.orchestrator.initializeIncremental(options.repoPath);
    }
  }

  async indexRepository(
    symbols: Symbol[],
    sourceFiles: Map<string, string>,
    storage: KuzuDBStorage,
    onProgress?: (processed: number, total: number) => void,
  ): Promise<void> {
    console.log("🔍 Starting LLM indexing...");

    const summaries = await this.orchestrator.indexSymbols(
      symbols,
      sourceFiles,
      onProgress,
    );

    const graph = await this.orchestrator.enrichGraph(
      { nodes: new Map(), edges: [] },
      symbols,
      sourceFiles,
    );

    await this.orchestrator.saveEnrichedGraph(graph, storage);

    console.log("✅ LLM indexing completed");
  }

  async indexSymbols(
    symbols: Symbol[],
    sourceFiles: Map<string, string>,
    onProgress?: (processed: number, total: number) => void,
  ) {
    return await this.orchestrator.indexSymbols(
      symbols,
      sourceFiles,
      onProgress,
    );
  }

  getOrchestrator(): IndexerOrchestrator {
    return this.orchestrator;
  }
}
