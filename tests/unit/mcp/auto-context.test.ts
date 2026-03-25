import { describe, expect, it, vi, beforeEach } from "vitest";
import { autoContextTool } from "../../../src/mcp/tools/auto_context.js";

const mockStorage = { query: vi.fn() };
const mockGetStorage = vi.fn().mockResolvedValue(mockStorage);
const mockQuery = vi.fn();
const mockCompress = vi.fn();

vi.mock("../../../src/graph/storage/StorageManager.js", () => ({
  StorageManager: vi.fn().mockImplementation(() => ({
    getStorage: mockGetStorage,
  })),
}));

vi.mock("../../../src/query/HybridQueryEngine.js", () => ({
  HybridQueryEngine: vi.fn().mockImplementation(() => ({
    query: mockQuery,
  })),
}));

vi.mock("../../../src/context/compression/ContextCompressor.js", async () => {
  const actual = await vi.importActual(
    "../../../src/context/compression/ContextCompressor.js",
  );
  return {
    ...actual,
    ContextCompressor: vi.fn().mockImplementation(() => ({
      compress: mockCompress,
      compressPacket: mockCompress,
    })),
  };
});

vi.mock("../../../src/analytics/EventLogger.js", () => ({
  EventLogger: vi.fn().mockImplementation(() => ({
    log: vi.fn().mockResolvedValue(undefined),
  })),
}));

describe("autoContextTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockQuery.mockResolvedValue([
      {
        id: "n1",
        name: "AuthService.login",
        type: "Function",
        filePath: "src/auth.ts",
        score: 0.92,
        summary: "Handles login flow",
      },
    ]);

    mockCompress.mockResolvedValue({
      level: "function",
      summary: "Top symbol is AuthService.login",
      symbols: [
        {
          id: "n1",
          name: "AuthService.login",
          type: "Function",
          filePath: "src/auth.ts",
          lineStart: 20,
          score: 0.92,
        },
      ],
      snippets: ["function login(credentials) { ... }"],
      flow: ["AuthService.login (Function)"],
      text: "Summary: Top symbol is AuthService.login",
      tokenEstimate: 42,
    });
  });

  it("returns backward-compatible context string plus packetized context", async () => {
    const result = await autoContextTool({
      sessionId: "s1",
      intent: "DEBUG",
      focus: "login failure",
    });

    expect(result).toHaveProperty("context");
    expect(result).toHaveProperty("contextPacket");

    const payload = result as any;
    expect(typeof payload.context).toBe("string");
    expect(payload.context).toContain("Summary:");
    expect(payload.contextPacket.summary).toContain("Top symbol");
    expect(payload.nodes[0].summary).toBe("Handles login flow");
  });
});
