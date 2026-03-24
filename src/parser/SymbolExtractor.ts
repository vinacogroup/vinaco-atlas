import Parser from 'tree-sitter';
import { Symbol, ImportStatement, ExportStatement } from './types.js';

export class SymbolExtractor {
  extractSymbols(tree: Parser.Tree, filePath: string): Symbol[] {
    const symbols: Symbol[] = [];
    const cursor = tree.walk();

    const visitNode = (node: Parser.SyntaxNode) => {
      switch (node.type) {
        case 'function_declaration':
          symbols.push(this.extractFunction(node, filePath));
          break;
        case 'class_declaration':
          symbols.push(this.extractClass(node, filePath));
          break;
        case 'interface_declaration':
          symbols.push(this.extractInterface(node, filePath));
          break;
        case 'type_alias_declaration':
          symbols.push(this.extractTypeAlias(node, filePath));
          break;
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(cursor.currentNode);
    return symbols;
  }

  extractImports(tree: Parser.Tree, filePath: string): ImportStatement[] {
    const imports: ImportStatement[] = [];
    const cursor = tree.walk();

    const visitNode = (node: Parser.SyntaxNode) => {
      if (node.type === 'import_statement') {
        const importStmt = this.parseImport(node, filePath);
        if (importStmt) {
          imports.push(importStmt);
        }
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(cursor.currentNode);
    return imports;
  }

  extractExports(tree: Parser.Tree, filePath: string): ExportStatement[] {
    const exports: ExportStatement[] = [];
    const cursor = tree.walk();

    const visitNode = (node: Parser.SyntaxNode) => {
      if (node.type === 'export_statement') {
        const exportStmt = this.parseExport(node, filePath);
        if (exportStmt) {
          exports.push(exportStmt);
        }
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(cursor.currentNode);
    return exports;
  }

  private extractFunction(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName('name');
    const paramsNode = node.childForFieldName('parameters');
    const returnTypeNode = node.childForFieldName('return_type');

    return {
      id: this.generateId(filePath, nameNode?.text || 'anonymous'),
      type: 'Function',
      name: nameNode?.text || 'anonymous',
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split('\n')[0],
      params: this.extractParams(paramsNode),
      returnType: returnTypeNode?.text,
    };
  }

  private extractClass(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName('name');
    const heritageNode = node.childForFieldName('heritage');

    const extendsClause: string[] = [];
    const implementsClause: string[] = [];

    if (heritageNode) {
      for (let i = 0; i < heritageNode.childCount; i++) {
        const child = heritageNode.child(i);
        if (child?.type === 'extends_clause') {
          extendsClause.push(child.text.replace('extends', '').trim());
        }
        if (child?.type === 'implements_clause') {
          implementsClause.push(child.text.replace('implements', '').trim());
        }
      }
    }

    return {
      id: this.generateId(filePath, nameNode?.text || 'anonymous'),
      type: 'Class',
      name: nameNode?.text || 'anonymous',
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      extends: extendsClause.length > 0 ? extendsClause : undefined,
      implements: implementsClause.length > 0 ? implementsClause : undefined,
    };
  }

  private extractInterface(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName('name');

    return {
      id: this.generateId(filePath, nameNode?.text || 'anonymous'),
      type: 'Interface',
      name: nameNode?.text || 'anonymous',
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
    };
  }

  private extractTypeAlias(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName('name');

    return {
      id: this.generateId(filePath, nameNode?.text || 'anonymous'),
      type: 'Interface',
      name: nameNode?.text || 'anonymous',
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
    };
  }

  private parseImport(node: Parser.SyntaxNode, filePath: string): ImportStatement | null {
    const sourceNode = node.childForFieldName('source');
    if (!sourceNode) return null;

    const source = sourceNode.text.replace(/['"]/g, '');
    const specifiers: string[] = [];

    const clauseNode = node.childForFieldName('clause');
    if (clauseNode) {
      for (let i = 0; i < clauseNode.childCount; i++) {
        const child = clauseNode.child(i);
        if (child?.type === 'identifier') {
          specifiers.push(child.text);
        }
      }
    }

    return {
      source,
      specifiers,
      filePath,
      line: node.startPosition.row + 1,
    };
  }

  private parseExport(node: Parser.SyntaxNode, filePath: string): ExportStatement | null {
    const declarationNode = node.childForFieldName('declaration');
    if (!declarationNode) return null;

    const nameNode = declarationNode.childForFieldName('name');
    if (!nameNode) return null;

    return {
      name: nameNode.text,
      type: 'named',
      filePath,
      line: node.startPosition.row + 1,
    };
  }

  private extractParams(paramsNode: Parser.SyntaxNode | null): string[] {
    if (!paramsNode) return [];

    const params: string[] = [];
    for (let i = 0; i < paramsNode.childCount; i++) {
      const child = paramsNode.child(i);
      if (child?.type === 'required_parameter' || child?.type === 'optional_parameter') {
        const nameNode = child.childForFieldName('pattern');
        if (nameNode) {
          params.push(nameNode.text);
        }
      }
    }
    return params;
  }

  private generateId(filePath: string, name: string): string {
    return `${filePath}:${name}`;
  }
}
