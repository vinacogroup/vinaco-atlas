import { Command } from 'commander';
import { TreeSitterParser } from '../parser/TreeSitterParser.js';
import { SymbolExtractor } from '../parser/SymbolExtractor.js';
import { FileWalker } from '../parser/FileWalker.js';
import { GraphBuilder } from '../graph/GraphBuilder.js';
import { StorageManager } from '../graph/storage/StorageManager.js';

export async function analyzeCommand(path: string, options: any) {
  console.log(`🔍 Analyzing ${path}...`);

  const walker = new FileWalker();
  const filePaths = await walker.walk(path);
  console.log(`📁 Found ${filePaths.length} files`);

  const parser = new TreeSitterParser();
  const extractor = new SymbolExtractor();
  const parsedFiles = [];

  for (const filePath of filePaths) {
    try {
      const sourceCode = await Bun.file(filePath).text();
      const tree = parser.parse(sourceCode);
      
      const symbols = extractor.extractSymbols(tree, filePath);
      const imports = extractor.extractImports(tree, filePath);
      const exports = extractor.extractExports(tree, filePath);

      parsedFiles.push({
        filePath,
        symbols,
        imports,
        exports
      });
    } catch (error) {
      console.warn(`⚠️  Failed to parse ${filePath}: ${error.message}`);
    }
  }

  console.log(`📊 Extracted ${parsedFiles.flatMap(f => f.symbols).length} symbols`);

  const builder = new GraphBuilder(path);
  const graph = await builder.build(parsedFiles);
  console.log(`🔗 Built graph with ${graph.nodes.size} nodes and ${graph.edges.length} edges`);

  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  await storageManager.saveGraph(path, graph);

  console.log(`✅ Indexed ${path} successfully`);
}

export async function listCommand() {
  console.log('📋 Indexed repositories:');
  console.log('(Not implemented yet)');
}

export async function statusCommand() {
  console.log('📊 Index status:');
  console.log('(Not implemented yet)');
}

export async function mcpCommand() {
  console.log('🚀 Starting MCP server...');
  console.log('(Not implemented yet)');
}
