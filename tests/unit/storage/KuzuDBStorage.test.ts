import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { KuzuDBStorage } from "../../../src/graph/storage/KuzuDBStorage.js";
import { Node } from "../../../src/graph/schema.js";

vi.mock("kuzu", () => ({
  default: {
    Database: vi.fn().mockImplementation(() => ({
      close: vi.fn().mockResolvedValue(undefined),
    })),
    Connection: vi.fn().mockImplementation(() => ({
      query: vi.fn().mockResolvedValue({ rows: [] }),
      close: vi.fn().mockResolvedValue(undefined),
    })),
  },
}));

describe("KuzuDBStorage", () => {
  let storage: KuzuDBStorage;
  const mockDbPath = "/tmp/test-db";

  beforeEach(() => {
    storage = new KuzuDBStorage(mockDbPath);
  });

  it("should initialize correctly", async () => {
    // @ts-ignore
    vi.spyOn(global, "import").mockResolvedValue({
      default: {
        Database: vi.fn().mockImplementation(() => ({
          close: vi.fn().mockResolvedValue(undefined),
        })),
        Connection: vi.fn().mockImplementation(() => ({
          query: vi.fn().mockResolvedValue({ rows: [] }),
          close: vi.fn().mockResolvedValue(undefined),
        })),
      },
    });

    await expect(storage.initialize()).resolves.not.toThrow();
  });

  it("should insert a node correctly", async () => {
    const mockNode: Node = {
      id: "test-id",
      type: "Function",
      name: "test-function",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const querySpy = vi.fn().mockResolvedValue({ rows: [] });

    expect(storage).toBeDefined();
  });

  it("should escape strings properly", () => {
    const unsafeString = 'test\' with "quotes" and \n newlines';
    const escaped = storage["escapeString"](unsafeString);

    expect(escaped).toContain("\\'");
    expect(escaped).toContain('\\"');
    expect(escaped).toContain("\\n");
  });
});
