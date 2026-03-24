import { Node } from '../../graph/schema.js';

export enum CompressionLevel {
  FUNCTION = 'function',
  CLUSTER = 'cluster',
  PATH = 'path',
}

export class ContextCompressor {
  async compress(nodes: Node[], level: CompressionLevel): Promise<string> {
    switch (level) {
      case CompressionLevel.FUNCTION:
        return this.compressFunctionLevel(nodes);
      case CompressionLevel.CLUSTER:
        return this.compressClusterLevel(nodes);
      case CompressionLevel.PATH:
        return this.compressPathLevel(nodes);
      default:
        return this.compressFunctionLevel(nodes);
    }
  }

  private compressFunctionLevel(nodes: Node[]): string {
    const lines: string[] = [];
    for (const node of nodes) {
      const file = node.filePath || 'unknown';
      const line = node.lineStart || 0;
      lines.push(`- ${node.name} (${node.type}) @ ${file}:${line}`);
    }
    return lines.join('\n');
  }

  private compressClusterLevel(nodes: Node[]): string {
    const groups = new Map<string, Node[]>();
    for (const node of nodes) {
      const key = node.type;
      const arr = groups.get(key) || [];
      arr.push(node);
      groups.set(key, arr);
    }

    const lines: string[] = [];
    for (const [group, items] of groups) {
      const preview = items.slice(0, 5).map((n) => n.name).join(', ');
      lines.push(`- ${group}: ${items.length} nodes (${preview})`);
    }
    return lines.join('\n');
  }

  private compressPathLevel(nodes: Node[]): string {
    if (nodes.length === 0) {
      return '';
    }
    const ordered = [...nodes].sort((a, b) => (a.lineStart || 0) - (b.lineStart || 0));
    return `Flow: ${ordered.map((n) => n.name).join(' -> ')}`;
  }
}
