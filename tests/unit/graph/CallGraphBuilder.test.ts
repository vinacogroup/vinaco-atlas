import { describe, expect, it } from "vitest";
import * as fs from "fs/promises";
import * as os from "os";
import * as path from "path";
import { CallGraphBuilder } from "../../../src/graph/CallGraphBuilder.js";
import { Symbol } from "../../../src/parser/types.js";

describe("CallGraphBuilder", () => {
  it("builds CALLS edges from function and method bodies", async () => {
    const tempDir = await fs.mkdtemp(
      path.join(os.tmpdir(), "code-atlas-callgraph-"),
    );
    const filePath = path.join(tempDir, "service.ts");

    const sourceCode = `
      function helper() {
        return 1;
      }

      function runner() {
        return helper();
      }

      class Worker {
        execute() {
          return runner();
        }
      }
    `;

    await fs.writeFile(filePath, sourceCode, "utf8");

    const symbols: Symbol[] = [
      {
        id: `${filePath}:helper`,
        type: "Function",
        name: "helper",
        filePath,
        lineStart: 2,
        lineEnd: 4,
      },
      {
        id: `${filePath}:runner`,
        type: "Function",
        name: "runner",
        filePath,
        lineStart: 6,
        lineEnd: 8,
      },
      {
        id: `${filePath}:Worker`,
        type: "Class",
        name: "Worker",
        filePath,
        lineStart: 10,
        lineEnd: 14,
      },
      {
        id: `${filePath}:Worker.execute`,
        type: "Function",
        name: "Worker.execute",
        filePath,
        lineStart: 11,
        lineEnd: 13,
      },
    ];

    const builder = new CallGraphBuilder(tempDir);
    const edges = await builder.buildCallGraph(symbols, []);

    const callEdges = edges.filter((edge) => edge.type === "CALLS");
    expect(callEdges.length).toBeGreaterThan(0);

    expect(
      callEdges.some(
        (edge) =>
          edge.srcId === `${filePath}:runner` &&
          edge.tgtId === `${filePath}:helper`,
      ),
    ).toBe(true);

    expect(
      callEdges.some(
        (edge) =>
          edge.srcId === `${filePath}:Worker.execute` &&
          edge.tgtId === `${filePath}:runner`,
      ),
    ).toBe(true);
  });
});
