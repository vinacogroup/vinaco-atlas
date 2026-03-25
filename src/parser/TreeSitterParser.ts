import Parser from "tree-sitter";
import TypeScript from "tree-sitter-typescript";

const TREE_SITTER_MAX_INPUT = 32000;
const CHUNK_SIZE = 30000;

export class TreeSitterParser {
  private parser: Parser;

  constructor() {
    this.parser = new Parser();
  }

  parse(sourceCode: string, filePath?: string): Parser.Tree | null {
    if (sourceCode.length > TREE_SITTER_MAX_INPUT) {
      return null;
    }

    const language = this.detectLanguage(filePath);
    this.parser.setLanguage(language);
    return this.parser.parse(sourceCode);
  }

  parseJavaScript(sourceCode: string): Parser.Tree | null {
    return this.parse(sourceCode, "file.js");
  }

  parseTSX(sourceCode: string): Parser.Tree | null {
    return this.parse(sourceCode, "file.tsx");
  }

  parseMultiple(sourceCode: string, filePath?: string): Parser.Tree[] {
    if (sourceCode.length <= TREE_SITTER_MAX_INPUT) {
      const tree = this.parse(sourceCode, filePath);
      return tree ? [tree] : [];
    }

    const chunks = this.splitIntoChunks(sourceCode);
    const language = this.detectLanguage(filePath);
    const trees: Parser.Tree[] = [];

    for (const chunk of chunks) {
      let validTree: Parser.Tree | null = null;
      try {
        this.parser.setLanguage(language);
        validTree = this.parser.parse(chunk);
      } finally {
        if (validTree) trees.push(validTree);
      }
    }

    return trees.length > 0 ? trees : [];
  }

  private splitIntoChunks(sourceCode: string): string[] {
    if (sourceCode.length <= CHUNK_SIZE) {
      return [sourceCode];
    }
    return this.forceSplit(sourceCode);
  }

  private forceSplit(sourceCode: string): string[] {
    const chunks: string[] = [];
    const totalLength = sourceCode.length;
    const numChunks = Math.ceil(totalLength / CHUNK_SIZE);

    for (let i = 0; i < numChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, totalLength);
      chunks.push(sourceCode.substring(start, end));
    }

    return chunks;
  }

  private detectLanguage(filePath?: string) {
    if (!filePath) return TypeScript.typescript;
    if (filePath.endsWith(".tsx") || filePath.endsWith(".jsx")) {
      return TypeScript.tsx;
    }
    if (
      filePath.endsWith(".ts") ||
      filePath.endsWith(".js") ||
      filePath.endsWith(".mjs") ||
      filePath.endsWith(".cjs")
    ) {
      return TypeScript.typescript;
    }
    return TypeScript.typescript;
  }
}
