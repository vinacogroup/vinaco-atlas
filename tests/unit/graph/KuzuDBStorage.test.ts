import { describe, expect, it, vi } from "vitest";
import { KuzuDBStorage } from "../../../src/graph/storage/KuzuDBStorage.js";

describe("KuzuDBStorage", () => {
  it("serializes enriched symbol fields when inserting symbol nodes", async () => {
    const storage = new KuzuDBStorage("/tmp/test-kuzu") as any;
    const query = vi.fn().mockResolvedValue(undefined);

    storage.conn = { query };
    storage.runExclusive = async (fn: any) => fn();

    await storage.insertNode({
      id: "file.ts:doThing",
      type: "Function",
      name: "doThing",
      filePath: "file.ts",
      lineStart: 10,
      lineEnd: 20,
      signature: "function doThing() {}",
      summary: "Handles business logic",
      tags: ["logic", "service"],
      embedding: [0.1, 0.2, 0.3],
      confidence: 0.9,
      createdAt: 1,
      updatedAt: 2,
    });

    const queryText = query.mock.calls[0][0] as string;
    expect(queryText).toContain("summary: 'Handles business logic'");
    expect(queryText).toContain('tags: \'["logic","service"]\'');
    expect(queryText).toContain("embedding: '[0.1,0.2,0.3]'");
    expect(queryText).toContain("confidence: 0.9");
  });
});
