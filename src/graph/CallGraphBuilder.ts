import * as fs from "fs/promises";
import { Graph, Node, Edge } from "./schema.js";
import { Symbol, ImportStatement } from "../parser/types.js";
import { ImportResolver } from "./ImportResolver.js";

export class CallGraphBuilder {
  private resolver: ImportResolver;

  constructor(rootPath: string) {
    this.resolver = new ImportResolver(rootPath);
  }

  async buildCallGraph(
    symbols: Symbol[],
    imports: ImportStatement[],
  ): Promise<Edge[]> {
    const edges: Edge[] = [];
    const symbolMap = this.buildSymbolMap(symbols);

    for (const symbol of symbols) {
      if (symbol.type === "Function" || symbol.type === "Class") {
        const calls = await this.findCalls(symbol, symbolMap);
        edges.push(...calls);
      }
    }

    return edges;
  }

  async buildImportGraph(
    imports: ImportStatement[],
    symbols: Symbol[],
  ): Promise<Edge[]> {
    const edges: Edge[] = [];
    const symbolMap = this.buildSymbolMap(symbols);

    for (const importStmt of imports) {
      const resolvedPath = await this.resolver.resolveImport(
        importStmt.source,
        importStmt.filePath,
      );

      if (!resolvedPath) continue;

      for (const specifier of importStmt.specifiers) {
        const targetSymbol = symbolMap.get(`${resolvedPath}:${specifier}`);
        if (targetSymbol) {
          edges.push({
            srcId: `${importStmt.filePath}:import`,
            tgtId: targetSymbol.id,
            type: "IMPORTS",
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
      if (symbol.type === "Class") {
        if (symbol.extends) {
          for (const parent of symbol.extends) {
            edges.push({
              srcId: symbol.id,
              tgtId: `${symbol.filePath}:${parent}`,
              type: "EXTENDS",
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
              type: "IMPLEMENTS",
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
    symbolMap: Map<string, Symbol>,
  ): Promise<Edge[]> {
    if (!symbol.filePath || !symbol.lineStart || !symbol.lineEnd) {
      return [];
    }

    let sourceText = "";
    try {
      sourceText = await fs.readFile(symbol.filePath, "utf8");
    } catch {
      return [];
    }

    const lines = sourceText.split(/\r?\n/);
    const block = lines.slice(symbol.lineStart - 1, symbol.lineEnd).join("\n");
    if (!block.trim()) {
      return [];
    }

    const callCandidates = this.extractCallCandidates(block);
    if (callCandidates.length === 0) {
      return [];
    }

    const edges: Edge[] = [];
    const seen = new Set<string>();

    for (const candidate of callCandidates) {
      const target = this.resolveCallTarget(candidate, symbol, symbolMap);
      if (!target || target.id === symbol.id) {
        continue;
      }

      const edgeId = `${symbol.id}->${target.id}`;
      if (seen.has(edgeId)) {
        continue;
      }
      seen.add(edgeId);

      edges.push({
        srcId: symbol.id,
        tgtId: target.id,
        type: "CALLS",
        confidence: this.computeCallConfidence(symbol, target),
        createdAt: Date.now(),
      });
    }

    return edges;
  }

  private extractCallCandidates(block: string): string[] {
    const callPattern = /([A-Za-z_$][\w$]*)\s*\(/g;
    const keywords = new Set([
      "if",
      "for",
      "while",
      "switch",
      "catch",
      "return",
      "function",
      "class",
      "new",
      "typeof",
    ]);

    const candidates: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = callPattern.exec(block))) {
      const name = match[1];
      if (keywords.has(name)) continue;
      candidates.push(name);
    }

    return candidates;
  }

  private resolveCallTarget(
    candidate: string,
    source: Symbol,
    symbolMap: Map<string, Symbol>,
  ): Symbol | null {
    const sameFileId = `${source.filePath}:${candidate}`;
    const sameFile = symbolMap.get(sameFileId);
    if (sameFile) return sameFile;

    for (const symbol of symbolMap.values()) {
      if (symbol.name === candidate) return symbol;
      const shortName = symbol.name.split(".").pop();
      if (shortName === candidate) return symbol;
    }

    return null;
  }

  private computeCallConfidence(source: Symbol, target: Symbol): number {
    if (source.filePath === target.filePath) {
      return 0.85;
    }
    return 0.75;
  }

  computeConfidence(edge: Edge): number {
    if (
      edge.type === "IMPORTS" ||
      edge.type === "EXTENDS" ||
      edge.type === "IMPLEMENTS"
    ) {
      return 1.0;
    }

    if (edge.type === "CALLS") {
      return 0.8;
    }

    return 0.5;
  }
}
