import { Symbol } from '../parser/types.js';
import OpenAI from 'openai';

export interface LLMConfig {
  provider: 'openai' | 'anthropic' | 'ollama';
  apiKey?: string;
  baseURL?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
}

export interface SymbolSummary {
  id: string;
  summary: string;
  tags: string[];
  embedding?: number[];
  confidence: number;
}

export class LLMIndexer {
  private client: OpenAI;
  private config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
    
    if (config.provider === 'openai') {
      this.client = new OpenAI({
        apiKey: config.apiKey,
        baseURL: config.baseURL,
      });
    } else {
      this.client = new OpenAI({
        apiKey: config.apiKey || 'dummy-key',
        baseURL: config.baseURL,
      });
    }
  }

  async generateSummary(symbol: Symbol, sourceCode: string): Promise<SymbolSummary> {
    const prompt = this.buildSummaryPrompt(symbol, sourceCode);
    
    const response = await this.client.chat.completions.create({
      model: this.config.model,
      messages: [
        {
          role: 'system',
          content: 'You are a code documentation expert. Generate concise, accurate summaries of code symbols.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: this.config.temperature || 0.2,
      max_tokens: this.config.maxTokens || 200
    });

    const summary = response.choices[0].message.content || '';
    
    const tags = await this.extractTags(summary, symbol);
    
    const embedding = await this.generateEmbedding(`${symbol.name} ${summary}`);

    return {
      id: symbol.id,
      summary,
      tags,
      embedding,
      confidence: 0.9
    };
  }

  async generateBulkSummaries(symbols: Symbol[], sourceFiles: Map<string, string>): Promise<SymbolSummary[]> {
    const summaries: SymbolSummary[] = [];
    
    for (const symbol of symbols) {
      const sourceCode = sourceFiles.get(symbol.filePath) || '';
      const summary = await this.generateSummary(symbol, sourceCode);
      summaries.push(summary);
    }
    
    return summaries;
  }

  private buildSummaryPrompt(symbol: Symbol, sourceCode: string): string {
    return `
      Analyze this code symbol and provide a concise summary:

      Symbol: ${symbol.name} (${symbol.type})
      File: ${symbol.filePath}
      Signature: ${symbol.signature || ''}
      Code:
      ${sourceCode.substring(0, 1000)}  // Limit to first 1000 chars

      Provide:
      1. A 1-2 sentence summary of what this symbol does
      2. Identify its main purpose and functionality
      3. Note any important parameters or return values
    `;
  }

  private async extractTags(summary: string, symbol: Symbol): Promise<string[]> {
    const tags: string[] = [symbol.type.toLowerCase()];
    
    if (summary.toLowerCase().includes('api') || summary.toLowerCase().includes('endpoint')) {
      tags.push('api', 'endpoint');
    }
    
    if (summary.toLowerCase().includes('validation') || summary.toLowerCase().includes('validate')) {
      tags.push('validation');
    }
    
    if (summary.toLowerCase().includes('error') || summary.toLowerCase().includes('exception')) {
      tags.push('error-handling');
    }
    
    if (summary.toLowerCase().includes('auth') || summary.toLowerCase().includes('authentication')) {
      tags.push('authentication', 'auth');
    }
    
    if (summary.toLowerCase().includes('database') || summary.toLowerCase().includes('db')) {
      tags.push('database', 'persistence');
    }
    
    return [...new Set(tags)];
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    if (!this.client.embeddings) {
      throw new Error('Embeddings not supported by this client');
    }

    const response = await this.client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });

    return response.data[0].embedding;
  }
}