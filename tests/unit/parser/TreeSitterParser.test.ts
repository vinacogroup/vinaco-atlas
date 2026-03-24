import { describe, it, expect, beforeEach } from "vitest";
import { TreeSitterParser } from "../../../src/parser/TreeSitterParser";

describe("TreeSitterParser", () => {
  let parser: TreeSitterParser;

  beforeEach(() => {
    parser = new TreeSitterParser();
  });

  it("should parse TypeScript code correctly", () => {
    const sourceCode = `
      function helloWorld(): string {
        return 'hello world';
      }
    `;

    const tree = parser.parse(sourceCode);
    expect(tree).toBeDefined();
    expect(tree.rootNode).toBeDefined();
    expect(tree.rootNode.type).toBe("program");
  });

  it("should parse JavaScript code correctly", () => {
    const sourceCode = `
      function helloWorld() {
        return 'hello world';
      }
    `;

    const tree = parser.parseJavaScript(sourceCode);
    expect(tree).toBeDefined();
    expect(tree.rootNode).toBeDefined();
  });

  it("should parse TSX code correctly", () => {
    const sourceCode = `
      import React from 'react';
      
      const App = () => {
        return <div>Hello World</div>;
      };
    `;

    const tree = parser.parseTSX(sourceCode);
    expect(tree).toBeDefined();
    expect(tree.rootNode).toBeDefined();
  });
});
