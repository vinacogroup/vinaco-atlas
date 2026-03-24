import { describe, it, expect, beforeEach, vi } from 'vitest';
import { LLMIndexer } from '../../../src/indexer/LLMIndexer.js';

vi.mock('openai', () => ({
  default: vi.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [{
            message: {
              content: 'This is a test summary for the function'
            }
          }]
        })
      }
    },
    embeddings: {
      create: vi.fn().mockResolvedValue({
        data: [{
          embedding: [0.1, 0.2, 0.3]
        }]
      })
    }
  }))
}));

describe('LLMIndexer', () => {
  let indexer: LLMIndexer;
  const mockConfig = {
    provider: 'openai' as const,
    apiKey: 'test-key',
    model: 'gpt-4.1-mini',
    temperature: 0.2,
    maxTokens: 200
  };

  beforeEach(() => {
    indexer = new LLMIndexer(mockConfig);
  });

  it('should initialize with proper config', () => {
    expect(indexer).toBeDefined();
  });

  it('should generate summary for a symbol', async () => {
    const mockSymbol = {
      id: 'test-func',
      type: 'Function',
      name: 'testFunction',
      filePath: '/path/to/file.ts',
      signature: '(param: string): void'
    };

    const sourceCode = 'function testFunction(param: string): void { console.log(param); }';
    
    const result = await indexer.generateSummary(mockSymbol as any, sourceCode);
    
    expect(result).toBeDefined();
    expect(result.id).toBe('test-func');
    expect(result.summary).toBeDefined();
    expect(Array.isArray(result.tags)).toBe(true);
    expect(result.confidence).toBe(0.9);
  });

  it('should extract appropriate tags', async () => {
    const mockSymbol = {
      id: 'api-handler',
      type: 'Function',
      name: 'apiHandler',
      filePath: '/path/to/api.ts',
    };

    const sourceCode = `
      function apiHandler(req, res) {
        // API endpoint that handles validation
        if (req.validation) {
          // Handle validation errors
        }
      }
    `;
    
    const result = await indexer.generateSummary(mockSymbol as any, sourceCode);
    
    expect(result.tags).toContain('function');
  });

  it('should handle bulk summary generation', async () => {
    const mockSymbols = [
      {
        id: 'func1',
        type: 'Function',
        name: 'function1',
        filePath: '/path/to/file1.ts'
      },
      {
        id: 'func2',
        type: 'Function',
        name: 'function2',
        filePath: '/path/to/file2.ts'
      }
    ];

    const sourceFiles = new Map([
      ['/path/to/file1.ts', 'function function1() {}'],
      ['/path/to/file2.ts', 'function function2() {}']
    ]);
    
    const result = await (indexer as any).generateBulkSummaries(mockSymbols as any, sourceFiles);
    
    expect(result).toHaveLength(2);
    expect(result[0]).toBeDefined();
    expect(result[1]).toBeDefined();
  });
});