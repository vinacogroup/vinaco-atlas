import { describe, expect, it } from "vitest";
import {
  CompressionLevel,
  ContextCompressor,
} from "../../../../src/context/compression/ContextCompressor.js";

describe("ContextCompressor", () => {
  it("returns packetized context with legacy text field", async () => {
    const compressor = new ContextCompressor();
    const packet = await compressor.compressPacket(
      [
        {
          id: "a",
          type: "Function",
          name: "handleRequest",
          filePath: "src/http.ts",
          lineStart: 10,
          lineEnd: 22,
          signature: "function handleRequest(req) {",
          summary: "Handles incoming API requests",
          createdAt: 1,
          updatedAt: 1,
          score: 0.9,
        } as any,
        {
          id: "b",
          type: "Class",
          name: "AuthService",
          filePath: "src/auth.ts",
          lineStart: 3,
          lineEnd: 80,
          signature: "class AuthService {",
          summary: "Auth orchestration",
          createdAt: 1,
          updatedAt: 1,
          score: 0.8,
        } as any,
      ],
      CompressionLevel.FUNCTION,
      500,
    );

    expect(packet.symbols.length).toBeGreaterThan(0);
    expect(packet.summary.length).toBeGreaterThan(0);
    expect(packet.text).toContain("Summary:");
    expect(packet.tokenEstimate).toBeGreaterThan(0);
  });

  it("respects token estimate under constrained budget", async () => {
    const compressor = new ContextCompressor();
    const packet = await compressor.compressPacket(
      [
        {
          id: "x",
          type: "Function",
          name: "veryLongFunctionName",
          filePath: "src/feature.ts",
          lineStart: 100,
          lineEnd: 260,
          signature: "function veryLongFunctionName() { /* many lines */ }",
          summary: "A long summary ".repeat(80),
          createdAt: 1,
          updatedAt: 1,
          score: 1,
        } as any,
      ],
      CompressionLevel.FUNCTION,
      250,
    );

    expect(packet.tokenEstimate).toBeLessThanOrEqual(320);
  });
});
