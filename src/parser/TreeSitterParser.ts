import Parser from 'tree-sitter';
import TypeScript from 'tree-sitter-typescript';

export class TreeSitterParser {
  private parser: Parser;
  
  constructor() {
    this.parser = new Parser();
    this.parser.setLanguage(TypeScript.typescript);
  }
  
  parse(sourceCode: string): Parser.Tree {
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
}
