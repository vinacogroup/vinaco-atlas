import { describe, it, expect, vi, beforeEach } from "vitest";
import { queryTool } from "../../../src/mcp/tools/query.js";
import { contextTool } from "../../../src/mcp/tools/context.js";
import { StorageManager } from "../../../src/graph/storage/StorageManager.js";

vi.mock("../../../src/graph/storage/StorageManager.js", () => ({
  StorageManager: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(StorageManager).mockImplementation(
    () =>
      ({
        getStorage: vi.fn().mockResolvedValue({
          query: vi
            .fn()
            .mockResolvedValue({ rows: [{ id: "test", name: "test" }] }),
        }),
      }) as any,
  );
});

describe("MCP Tools", () => {
  describe("queryTool", () => {
    it("should handle basic query", async () => {
      const result = await queryTool({
        query: "test",
        sessionId: "test-session",
        origin: "test",
      });
      expect(result).toHaveProperty("results");
      expect(result).toHaveProperty("count");
    });

    it("should validate input parameters", async () => {
      const result = await queryTool({ query: "", origin: "test" });
      expect(result.error).toBeDefined();
    });

    it("should validate limit parameter", async () => {
      const result = await queryTool({
        query: "test",
        limit: -1,
        origin: "test",
      });
      expect(result.error).toBeDefined();

      const result2 = await queryTool({
        query: "test",
        limit: 150,
        origin: "test",
      });
      expect(result2.error).toBeDefined();
    });

    it("should handle query errors gracefully", async () => {
      const storageWithError = {
        query: vi.fn().mockRejectedValue(new Error("Query failed")),
      };

      const storageManagerWithError = {
        getStorage: vi.fn().mockResolvedValue(storageWithError),
      };

      vi.mocked(StorageManager).mockImplementation(
        () => storageManagerWithError as any,
      );

      const result = await queryTool({
        query: "test",
        sessionId: "test-session",
        origin: "test",
      });
      expect(result.error).toBeDefined();
    });
  });

  describe("contextTool", () => {
    it("should handle context query", async () => {
      const result = await contextTool({ name: "test" });
      expect(result).toHaveProperty("symbol");
      expect(result).toHaveProperty("incoming");
      expect(result).toHaveProperty("outgoing");
    });

    it("should validate input parameters", async () => {
      const result = await contextTool({ name: "" });
      expect(result.error).toBe(
        "Name parameter is required and must be a string",
      );
    });

    it("should handle missing symbol", async () => {
      const storageWithNoResults = {
        query: vi.fn().mockResolvedValue({ rows: [] }),
      };

      const storageManagerWithNoResults = {
        getStorage: vi.fn().mockResolvedValue(storageWithNoResults),
      };

      vi.mocked(StorageManager).mockImplementation(
        () => storageManagerWithNoResults as any,
      );

      const result = await contextTool({ name: "nonexistent" });
      expect(result.error).toBe("Symbol not found");
    });
  });
});
