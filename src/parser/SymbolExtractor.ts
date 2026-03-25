import Parser from "tree-sitter";
import { Symbol, ImportStatement, ExportStatement } from "./types.js";

export class SymbolExtractor {
  extractSymbols(tree: Parser.Tree, filePath: string): Symbol[] {
    const symbols: Symbol[] = [];
    const seenIds = new Set<string>();

    const pushSymbol = (symbol: Symbol | null) => {
      if (!symbol) return;
      if (seenIds.has(symbol.id)) return;
      seenIds.add(symbol.id);
      symbols.push(symbol);
    };

    const visitNode = (node: Parser.SyntaxNode) => {
      switch (node.type) {
        case "function_declaration":
          pushSymbol(this.extractFunction(node, filePath));
          break;
        case "class_declaration":
          pushSymbol(this.extractClass(node, filePath));
          break;
        case "method_definition":
          pushSymbol(this.extractMethod(node, filePath));
          break;
        case "interface_declaration":
          pushSymbol(this.extractInterface(node, filePath));
          break;
        case "type_alias_declaration":
          pushSymbol(this.extractTypeAlias(node, filePath));
          break;
        case "enum_declaration":
          pushSymbol(this.extractEnum(node, filePath));
          break;
        case "lexical_declaration":
        case "variable_declaration":
          this.extractVariables(node, filePath).forEach(pushSymbol);
          break;
        case "arrow_function":
          if (node.parent?.type !== "variable_declarator") {
            pushSymbol(this.extractArrowFunction(node, filePath, "anonymous"));
          }
          break;
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(tree.rootNode);
    return symbols;
  }

  extractImports(tree: Parser.Tree, filePath: string): ImportStatement[] {
    const imports: ImportStatement[] = [];

    const visitNode = (node: Parser.SyntaxNode) => {
      if (node.type === "import_statement") {
        const importStmt = this.parseImport(node, filePath);
        if (importStmt) {
          imports.push(importStmt);
        }
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(tree.rootNode);
    return imports;
  }

  extractExports(tree: Parser.Tree, filePath: string): ExportStatement[] {
    const exports: ExportStatement[] = [];

    const visitNode = (node: Parser.SyntaxNode) => {
      if (node.type === "export_statement") {
        const exportStmt = this.parseExport(node, filePath);
        if (exportStmt) {
          exports.push(exportStmt);
        }
      }

      for (let i = 0; i < node.childCount; i++) {
        visitNode(node.child(i)!);
      }
    };

    visitNode(tree.rootNode);
    return exports;
  }

  private extractFunction(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");
    const paramsNode = node.childForFieldName("parameters");
    const returnTypeNode = node.childForFieldName("return_type");

    return {
      id: this.generateId(filePath, nameNode?.text || "anonymous"),
      type: "Function",
      name: nameNode?.text || "anonymous",
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split("\n")[0],
      params: this.extractParams(paramsNode),
      returnType: returnTypeNode?.text,
    };
  }

  private extractMethod(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");
    const paramsNode = node.childForFieldName("parameters");
    const returnTypeNode = node.childForFieldName("return_type");
    const className = this.findEnclosingClassName(node) || "Class";
    const methodName = nameNode?.text || "anonymousMethod";

    return {
      id: this.generateId(filePath, `${className}.${methodName}`),
      type: "Function",
      name: `${className}.${methodName}`,
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split("\n")[0],
      params: this.extractParams(paramsNode),
      returnType: returnTypeNode?.text,
    };
  }

  private extractArrowFunction(
    node: Parser.SyntaxNode,
    filePath: string,
    name: string,
  ): Symbol {
    const paramsNode = node.childForFieldName("parameters");
    return {
      id: this.generateId(filePath, name),
      type: "Function",
      name,
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split("\n")[0],
      params: this.extractParams(paramsNode),
    };
  }

  private extractVariables(
    node: Parser.SyntaxNode,
    filePath: string,
  ): Symbol[] {
    const symbols: Symbol[] = [];

    for (let i = 0; i < node.childCount; i++) {
      const child = node.child(i);
      if (child?.type !== "variable_declarator") continue;

      const nameNode = child.childForFieldName("name");
      if (!nameNode) continue;
      const variableName = nameNode.text;

      const valueNode = child.childForFieldName("value");
      if (
        valueNode?.type === "arrow_function" ||
        valueNode?.type === "function"
      ) {
        symbols.push(
          this.extractArrowFunction(valueNode, filePath, variableName),
        );
        continue;
      }

      symbols.push({
        id: this.generateId(filePath, variableName),
        type: "Variable",
        name: variableName,
        filePath,
        lineStart: child.startPosition.row + 1,
        lineEnd: child.endPosition.row + 1,
        signature: child.text.split("\n")[0],
      });
    }

    return symbols;
  }

  private extractClass(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");
    const heritageNode = node.childForFieldName("heritage");

    const extendsClause: string[] = [];
    const implementsClause: string[] = [];

    if (heritageNode) {
      for (let i = 0; i < heritageNode.childCount; i++) {
        const child = heritageNode.child(i);
        if (child?.type === "extends_clause") {
          extendsClause.push(child.text.replace("extends", "").trim());
        }
        if (child?.type === "implements_clause") {
          implementsClause.push(child.text.replace("implements", "").trim());
        }
      }
    }

    return {
      id: this.generateId(filePath, nameNode?.text || "anonymous"),
      type: "Class",
      name: nameNode?.text || "anonymous",
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      extends: extendsClause.length > 0 ? extendsClause : undefined,
      implements: implementsClause.length > 0 ? implementsClause : undefined,
    };
  }

  private extractInterface(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");

    return {
      id: this.generateId(filePath, nameNode?.text || "anonymous"),
      type: "Interface",
      name: nameNode?.text || "anonymous",
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
    };
  }

  private extractTypeAlias(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");

    return {
      id: this.generateId(filePath, nameNode?.text || "anonymous"),
      type: "TypeAlias",
      name: nameNode?.text || "anonymous",
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split("\n")[0],
    };
  }

  private extractEnum(node: Parser.SyntaxNode, filePath: string): Symbol {
    const nameNode = node.childForFieldName("name");

    return {
      id: this.generateId(filePath, nameNode?.text || "anonymous"),
      type: "Enum",
      name: nameNode?.text || "anonymous",
      filePath,
      lineStart: node.startPosition.row + 1,
      lineEnd: node.endPosition.row + 1,
      signature: node.text.split("\n")[0],
    };
  }

  private parseImport(
    node: Parser.SyntaxNode,
    filePath: string,
  ): ImportStatement | null {
    const sourceNode = node.childForFieldName("source");
    if (!sourceNode) return null;

    const source = sourceNode.text.replace(/["']/g, "");
    const specifiers: string[] = [];

    const clauseNode = node.childForFieldName("clause");
    if (clauseNode) {
      this.collectIdentifiers(clauseNode, specifiers);
    }

    return {
      source,
      specifiers,
      filePath,
      line: node.startPosition.row + 1,
    };
  }

  private parseExport(
    node: Parser.SyntaxNode,
    filePath: string,
  ): ExportStatement | null {
    const declarationNode = node.childForFieldName("declaration");
    if (!declarationNode) return null;

    const nameNode = declarationNode.childForFieldName("name");
    if (!nameNode) return null;

    return {
      name: nameNode.text,
      type: "named",
      filePath,
      line: node.startPosition.row + 1,
    };
  }

  private extractParams(paramsNode: Parser.SyntaxNode | null): string[] {
    if (!paramsNode) return [];

    const params: string[] = [];
    for (let i = 0; i < paramsNode.childCount; i++) {
      const child = paramsNode.child(i);
      if (
        child?.type === "required_parameter" ||
        child?.type === "optional_parameter" ||
        child?.type === "identifier"
      ) {
        const nameNode = child.childForFieldName("pattern") || child;
        if (nameNode) {
          params.push(nameNode.text);
        }
      }
    }
    return params;
  }

  private findEnclosingClassName(node: Parser.SyntaxNode): string | null {
    let current: Parser.SyntaxNode | null = node.parent;
    while (current) {
      if (current.type === "class_declaration") {
        const className = current.childForFieldName("name");
        return className?.text || null;
      }
      current = current.parent;
    }
    return null;
  }

  private collectIdentifiers(node: Parser.SyntaxNode, accumulator: string[]) {
    if (node.type === "identifier") {
      accumulator.push(node.text);
      return;
    }

    for (let i = 0; i < node.childCount; i++) {
      const child = node.child(i);
      if (child) this.collectIdentifiers(child, accumulator);
    }
  }

  private generateId(filePath: string, name: string): string {
    return `${filePath}:${name}`;
  }
}
