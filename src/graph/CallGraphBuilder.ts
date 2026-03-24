import { Graph, Node, Edge } from './schema.js';
import { Symbol, ImportStatement } from '../parser/types.js';
import { ImportResolver } from './ImportResolver.js';

export class CallGraphBuilder {
  private resolver: ImportResolver;

  constructor(rootPath: string) {
    this.resolver = new ImportResolver(rootPath);
  }

  async buildCallGraph(
    symbols: Symbol[],
    imports: ImportStatement[]
  ): Promise<Edge[]> {
    const edges: Edge[] = [];
    const symbolMap = this.buildSymbolMap(symbols);

    for (const symbol of symbols) {
      if (symbol.type === 'Function' || symbol.type === 'Class') {
        const calls = await this.findCalls(symbol, symbolMap);
        edges.push(...calls);
      }
    }

    return edges;
  }

  async buildImportGraph(
    imports: ImportStatement[],
    symbols: Symbol[]
  ): Promise<Edge[]> {
    const edges: Edge[] = [];
    const symbolMap = this.buildSymbolMap(symbols);

    for (const importStmt of imports) {
      const resolvedPath = await this.resolver.resolveImport(
        importStmt.source,
        importStmt.filePath
      );

      if (!resolvedPath) continue;

      for (const specifier of importStmt.specifiers) {
        const targetSymbol = symbolMap.get(`${resolvedPath}:${specifier}`);
        if (targetSymbol) {
          edges.push({
            srcId: `${importStmt.filePath}:import`,
            tgtId: targetSymbol.id,
            type: 'IMPORTS',
            confidence: 1.0,
            line: importStmt.line,
            createdAt: Date.now(),
          });
        }
      }
    }

    return edges;
  }

  buildInheritanceGraph(symbols: Symbol[]): Edge[] {
    const edges: Edge[] = [];

    for (const symbol of symbols) {
      if (symbol.type === 'Class') {
        if (symbol.extends) {
          for (const parent of symbol.extends) {
            edges.push({
              srcId: symbol.id,
              tgtId: `${symbol.filePath}:${parent}`,
              type: 'EXTENDS',
              confidence: 1.0,
              createdAt: Date.now(),
            });
          }
        }

        if (symbol.implements) {
          for (const iface of symbol.implements) {
            edges.push({
              srcId: symbol.id,
              tgtId: `${symbol.filePath}:${iface}`,
              type: 'IMPLEMENTS',
              confidence: 1.0,
              createdAt: Date.now(),
            });
          }
        }
      }
    }

    return edges;
  }

  private buildSymbolMap(symbols: Symbol[]): Map<string, Symbol> {
    const map = new Map<string, Symbol>();
    for (const symbol of symbols) {
      map.set(symbol.id, symbol);
    }
    return map;
  }

  private async findCalls(
    symbol: Symbol,
    symbolMap: Map<string, Symbol>
  ): Promise<Edge[]> {
    const edges: Edge[] = [];
    return edges;
  }

  computeConfidence(edge: Edge): number {
    if (edge.type === 'IMPORTS' || edge.type === 'EXTENDS' || edge.type === 'IMPLEMENTS') {
      return 1.0;
    }

    if (edge.type === 'CALLS') {
      return 0.8;
    }

    return 0.5;
  }
}
