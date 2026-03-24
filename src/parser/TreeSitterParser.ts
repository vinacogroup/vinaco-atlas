import Parser from 'tree-sitter';
import TypeScript from 'tree-sitter-typescript';

export class TreeSitterParser {
  private parser: Parser;
  
  constructor() {
    this.parser = new Parser();
  }
  
  parse(sourceCode: string, filePath?: string): Parser.Tree {
    const language = this.detectLanguage(filePath);
    this.parser.setLanguage(language);
    return this.parser.parse(sourceCode);
  }

  parseTypeScript(sourceCode: string): Parser.Tree {
    this.parser.setLanguage(TypeScript.typescript);
    return this.parser.parse(sourceCode);
  }

  parseTSX(sourceCode: string): Parser.Tree {
    this.parser.setLanguage(TypeScript.tsx);
    return this.parser.parse(sourceCode);
  }

  parseJavaScript(sourceCode: string): Parser.Tree {
    this.parser.setLanguage(TypeScript.typescript);
    return this.parser.parse(sourceCode);
  }

  private detectLanguage(filePath?: string) {
    if (!filePath) return TypeScript.typescript;
    if (filePath.endsWith('.tsx')) return TypeScript.tsx;
    if (filePath.endsWith('.jsx')) return TypeScript.typescript;
    return TypeScript.typescript;
  }
}
