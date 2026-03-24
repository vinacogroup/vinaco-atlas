import { Graph, Node, Edge } from './schema.js';
import { Symbol, ParsedFile } from '../parser/types.js';
import { CallGraphBuilder } from './CallGraphBuilder.js';

export class GraphBuilder {
  private callGraphBuilder: CallGraphBuilder;

  constructor(rootPath: string) {
    this.callGraphBuilder = new CallGraphBuilder(rootPath);
  }

  async build(parsedFiles: ParsedFile[]): Promise<Graph> {
    const nodes = new Map<string, Node>();
    const edges: Edge[] = [];

    const allSymbols: Symbol[] = [];
    const allImports = parsedFiles.flatMap(f => f.imports);

    for (const file of parsedFiles) {
      const fileNode: Node = {
        id: file.filePath,
        type: 'File',
        name: file.filePath,
        filePath: file.filePath,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      nodes.set(fileNode.id, fileNode);

      for (const symbol of file.symbols) {
        const symbolNode: Node = {
          id: symbol.id,
          type: symbol.type,
          name: symbol.name,
          filePath: symbol.filePath,
          lineStart: symbol.lineStart,
          lineEnd: symbol.lineEnd,
          signature: symbol.signature,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        nodes.set(symbolNode.id, symbolNode);
        allSymbols.push(symbol);

        edges.push({
          srcId: file.filePath,
          tgtId: symbol.id,
          type: 'CONTAINS',
          confidence: 1.0,
          createdAt: Date.now(),
        });
      }
    }

    const importEdges = await this.callGraphBuilder.buildImportGraph(allImports, allSymbols);
    edges.push(...importEdges);

    const callEdges = await this.callGraphBuilder.buildCallGraph(allSymbols, allImports);
    edges.push(...callEdges);

    const inheritanceEdges = this.callGraphBuilder.buildInheritanceGraph(allSymbols);
    edges.push(...inheritanceEdges);

    return { nodes, edges };
  }
}
