import { Node } from "../../graph/schema.js";
import { TokenAllocator } from "./TokenAllocator.js";

export enum CompressionLevel {
  FUNCTION = "function",
  CLUSTER = "cluster",
  PATH = "path",
}

export interface ContextPacket {
  level: CompressionLevel;
  summary: string;
  symbols: Array<{
    id: string;
    name: string;
    type: string;
    filePath?: string;
    lineStart?: number;
    score?: number;
  }>;
  snippets: string[];
  flow: string[];
  text: string;
  tokenEstimate: number;
}

export class ContextCompressor {
  private allocator = new TokenAllocator();

  async compress(
    nodes: Node[],
    level: CompressionLevel,
    maxTokens = 1200,
  ): Promise<string> {
    if (nodes.length === 0) {
      return "";
    }
    const packet = await this.compressPacket(nodes, level, maxTokens);
    return packet.text;
  }

  async compressPacket(
    nodes: Node[],
    level: CompressionLevel,
    maxTokens = 1200,
  ): Promise<ContextPacket> {
    const allocation = this.allocator.allocate(maxTokens);
    const sorted = [...nodes].sort(
      (a, b) => this.scoreNode(b) - this.scoreNode(a),
    );

    const symbols = this.buildSymbols(sorted, allocation.symbolBudget);
    const snippets = this.buildSnippets(sorted, allocation.snippetBudget);
    const flow = this.buildFlow(sorted, allocation.flowBudget);
    const summary = this.buildSummary(sorted, allocation.summaryBudget);

    const symbolLines = symbols.map(
      (symbol) =>
        `- ${symbol.name} (${symbol.type}) @ ${symbol.filePath || "unknown"}:${symbol.lineStart || 0}`,
    );

    let text = "";
    if (level === CompressionLevel.CLUSTER) {
      const clusterCounts = new Map<string, number>();
      for (const node of sorted) {
        const key = String(node.type).toLowerCase();
        clusterCounts.set(key, (clusterCounts.get(key) || 0) + 1);
      }
      const clusterText = Array.from(clusterCounts.entries())
        .map(([type, count]) => `${type}: ${count} nodes`)
        .join("\n");
      text = [`Summary: ${summary}`, clusterText, symbolLines.join("\n")]
        .filter(Boolean)
        .join("\n\n");
    } else if (level === CompressionLevel.PATH) {
      const flowLine = flow.length > 0 ? flow.join(" -> ") : "";
      text = [
        `Summary: ${summary}`,
        `Flow: ${flowLine}`,
        symbolLines.join("\n"),
      ]
        .filter(Boolean)
        .join("\n\n");
    } else {
      text = [
        `Summary: ${summary}`,
        symbolLines.length
          ? `Symbols:\n${symbolLines.join("\n")}`
          : "Symbols: none",
        snippets.length
          ? `Snippets:\n${snippets.map((snippet) => `- ${snippet}`).join("\n")}`
          : "Snippets: none",
      ].join("\n\n");
    }

    return {
      level,
      summary,
      symbols,
      snippets,
      flow,
      text,
      tokenEstimate: this.allocator.estimateTokens(text),
    };
  }

  private buildSymbols(nodes: Node[], tokenBudget: number) {
    const symbols: ContextPacket["symbols"] = [];
    let tokens = 0;

    for (const node of nodes) {
      const line = `${node.name} (${node.type})`;
      const estimate = this.allocator.estimateTokens(line);
      if (tokens + estimate > tokenBudget) break;

      symbols.push({
        id: node.id,
        name: node.name,
        type: node.type,
        filePath: node.filePath,
        lineStart: node.lineStart,
        score: (node as any).score,
      });
      tokens += estimate;
    }

    return symbols;
  }

  private buildSnippets(nodes: Node[], tokenBudget: number): string[] {
    const snippets: string[] = [];
    let tokens = 0;

    for (const node of nodes) {
      const snippet = this.allocator.truncateToBudget(
        [node.signature, node.summary].filter(Boolean).join(" — ") || node.name,
        60,
      );
      if (!snippet) continue;
      const estimate = this.allocator.estimateTokens(snippet);
      if (tokens + estimate > tokenBudget) break;
      snippets.push(snippet);
      tokens += estimate;
    }

    return snippets;
  }

  private buildFlow(nodes: Node[], tokenBudget: number): string[] {
    const ordered = [...nodes].sort(
      (a, b) =>
        (a.lineStart || Number.MAX_SAFE_INTEGER) -
        (b.lineStart || Number.MAX_SAFE_INTEGER),
    );

    const flow: string[] = [];
    let tokens = 0;
    for (const node of ordered) {
      const step = `${node.name} (${node.type})`;
      const estimate = this.allocator.estimateTokens(step);
      if (tokens + estimate > tokenBudget) break;
      flow.push(step);
      tokens += estimate;
    }

    return flow;
  }

  private buildSummary(nodes: Node[], tokenBudget: number): string {
    if (nodes.length === 0) return "No relevant symbols found.";

    const countsByType = new Map<string, number>();
    for (const node of nodes) {
      countsByType.set(node.type, (countsByType.get(node.type) || 0) + 1);
    }

    const summary =
      `Top ${nodes.length} symbols across ${countsByType.size} categories. ` +
      `Highest priority: ${nodes[0].name}${nodes[0].filePath ? ` in ${nodes[0].filePath}` : ""}.`;

    return this.allocator.truncateToBudget(summary, tokenBudget);
  }

  private scoreNode(node: Node): number {
    const score = (node as any).score;
    if (typeof score === "number") return score;
    return 0;
  }
}
