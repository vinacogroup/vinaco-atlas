import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TreeSitterParser } from '../../../src/parser/TreeSitterParser.js';
import { SymbolExtractor } from '../../../src/parser/SymbolExtractor.js';
import { GraphBuilder } from '../../../src/graph/GraphBuilder.js';

describe('Integration Tests', () => {
  describe('Parser -> SymbolExtractor -> GraphBuilder', () => {
    let parser: TreeSitterParser;
    let extractor: SymbolExtractor;
    let builder: GraphBuilder;

    beforeEach(() => {
      parser = new TreeSitterParser();
      extractor = new SymbolExtractor();
      builder = new GraphBuilder('/tmp/test');
    });

    it('should parse code, extract symbols, and build graph', async () => {
      const sourceCode = `
        function add(a: number, b: number): number {
          return a + b;
        }
        
        class Calculator {
          add(x: number, y: number): number {
            return add(x, y);
          }
        }
      `;
      
      // Step 1: Parse
      const tree = parser.parse(sourceCode);
      expect(tree).toBeDefined();
      expect(tree.rootNode).toBeDefined();

      const symbols = extractor.extractSymbols(tree, 'test.ts');
      expect(symbols).toBeDefined();
      expect(symbols.length).toBeGreaterThan(0);

      const imports = extractor.extractImports(tree, 'test.ts');
      expect(imports).toBeDefined();

      const graph = await builder.build([{
        filePath: 'test.ts',
        symbols,
        imports,
        exports: []
      }]);
      
      expect(graph).toBeDefined();
      expect(graph.nodes.size).toBeGreaterThan(0);
      expect(graph.edges).toBeDefined();
    });

    it('should handle complex code with imports and classes', async () => {
      const sourceCode = `
        import { useState } from 'react';
        
        interface IUser {
          name: string;
          age: number;
        }
        
        class UserService {
          getUser(id: number): IUser {
            return { name: 'test', age: 30 };
          }
        }
      `;
      
      const tree = parser.parse(sourceCode);
      const symbols = extractor.extractSymbols(tree, 'complex.ts');
      const imports = extractor.extractImports(tree, 'complex.ts');
      
      const graph = await builder.build([{
        filePath: 'complex.ts',
        symbols,
        imports,
        exports: []
      }]);
      
      expect(graph.nodes.size).toBeGreaterThan(0);
      expect(symbols.length).toBeGreaterThan(0);
      expect(imports.length).toBeGreaterThan(0);
    });
  });

  describe('SymbolExtractor edge cases', () => {
    let parser: TreeSitterParser;
    let extractor: SymbolExtractor;

    beforeEach(() => {
      parser = new TreeSitterParser();
      extractor = new SymbolExtractor();
    });

    it('should handle empty code', () => {
      const tree = parser.parse('');
      const symbols = extractor.extractSymbols(tree, 'empty.ts');
      const imports = extractor.extractImports(tree, 'empty.ts');
      
      expect(symbols).toEqual([]);
      expect(imports).toEqual([]);
    });

    it('should handle code with only comments', () => {
      const sourceCode = `
        // This is a comment
        /* 
         * Multi-line comment
         */
      `;
      
      const tree = parser.parse(sourceCode);
      const symbols = extractor.extractSymbols(tree, 'comments.ts');
      const imports = extractor.extractImports(tree, 'comments.ts');
      
      expect(symbols).toEqual([]);
      expect(imports).toEqual([]);
    });
  });
});