import { describe, it, expect, beforeEach } from "vitest";
import { SymbolExtractor } from "../../../src/parser/SymbolExtractor.js";
import { TreeSitterParser } from "../../../src/parser/TreeSitterParser.js";

describe("SymbolExtractor", () => {
  let extractor: SymbolExtractor;
  let parser: TreeSitterParser;

  beforeEach(() => {
    extractor = new SymbolExtractor();
    parser = new TreeSitterParser();
  });

  it("should extract function declarations", () => {
    const sourceCode = `
      function add(a: number, b: number): number {
        return a + b;
      }
    `;

    const tree = parser.parse(sourceCode, "test.ts");
    expect(tree).toBeTruthy();
    const symbols = extractor.extractSymbols(tree!, "test.ts");

    const funcSymbol = symbols.find((s) => s.name === "add");
    expect(funcSymbol).toBeDefined();
    expect(funcSymbol?.type).toBe("Function");
    expect(funcSymbol?.name).toBe("add");
    expect(funcSymbol?.params).toEqual(["a", "b"]);
  });

  it("should extract class declarations", () => {
    const sourceCode = `
      class Calculator {
        add(a: number, b: number): number {
          return a + b;
        }
      }
    `;

    const tree = parser.parse(sourceCode, "test.ts");
    expect(tree).toBeTruthy();
    const symbols = extractor.extractSymbols(tree!, "test.ts");

    const classSymbol = symbols.find((s) => s.name === "Calculator");
    expect(classSymbol).toBeDefined();
    expect(classSymbol?.type).toBe("Class");
  });

  it("should extract methods, arrow functions, variables, and enums", () => {
    const sourceCode = `
      class Service {
        run(input: string) {
          return transform(input);
        }
      }

      const transform = (value: string) => value.trim();
      const retries = 3;

      enum Status {
        Active,
        Disabled,
      }
    `;

    const tree = parser.parse(sourceCode, "example.ts");
    expect(tree).toBeTruthy();
    const symbols = extractor.extractSymbols(tree!, "example.ts");

    expect(symbols.find((s) => s.name === "Service.run")?.type).toBe(
      "Function",
    );
    expect(symbols.find((s) => s.name === "transform")?.type).toBe("Function");
    expect(symbols.find((s) => s.name === "retries")?.type).toBe("Variable");
    expect(symbols.find((s) => s.name === "Status")?.type).toBe("Enum");
  });

  it("should extract type aliases as TypeAlias", () => {
    const sourceCode = `
      type UserId = string;
    `;

    const tree = parser.parse(sourceCode, "types.ts");
    expect(tree).toBeTruthy();
    const symbols = extractor.extractSymbols(tree!, "types.ts");

    const typeAlias = symbols.find((s) => s.name === "UserId");
    expect(typeAlias).toBeDefined();
    expect(typeAlias?.type).toBe("TypeAlias");
  });

  it("should extract interface declarations", () => {
    const sourceCode = `
      interface IUser {
        name: string;
        age: number;
      }
    `;

    const tree = parser.parse(sourceCode, "test.ts");
    expect(tree).toBeTruthy();
    const symbols = extractor.extractSymbols(tree!, "test.ts");

    const interfaceSymbol = symbols.find((s) => s.name === "IUser");
    expect(interfaceSymbol).toBeDefined();
    expect(interfaceSymbol?.type).toBe("Interface");
  });

  it("should extract imports", () => {
    const sourceCode = `
      import { useState } from 'react';
      import * as fs from 'fs';
    `;

    const tree = parser.parse(sourceCode, "test.ts");
    expect(tree).toBeTruthy();
    const imports = extractor.extractImports(tree!, "test.ts");

    expect(imports).toHaveLength(2);
    expect(imports[0].source).toBe("react");
    expect(Array.isArray(imports[0].specifiers)).toBe(true);
    expect(imports[1].source).toBe("fs");
    expect(Array.isArray(imports[1].specifiers)).toBe(true);
  });
});
