import { beforeEach, describe, expect, it, vi } from "vitest";
import { Intent } from "../../../src/context/intent/IntentDetector.js";
import { policyExecuteTool } from "../../../src/mcp/tools/policy-execute.js";

const { mockAutoContext, mockQuery, mockImpact, mockContext, mockRename } =
  vi.hoisted(() => ({
    mockAutoContext: vi.fn(),
    mockQuery: vi.fn(),
    mockImpact: vi.fn(),
    mockContext: vi.fn(),
    mockRename: vi.fn(),
  }));

vi.mock("../../../src/mcp/tools/auto_context.js", () => ({
  autoContextTool: mockAutoContext,
}));
vi.mock("../../../src/mcp/tools/query.js", () => ({
  queryTool: mockQuery,
}));
vi.mock("../../../src/mcp/tools/impact.js", () => ({
  impactTool: mockImpact,
}));
vi.mock("../../../src/mcp/tools/context.js", () => ({
  contextTool: mockContext,
}));
vi.mock("../../../src/mcp/tools/rename.js", () => ({
  renameTool: mockRename,
}));

describe("policyExecuteTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockAutoContext.mockResolvedValue({
      nodes: [{ name: "AuthService.login" }],
    });
    mockQuery.mockResolvedValue({ results: [{ name: "AuthService.login" }] });
    mockImpact.mockResolvedValue({ count: 2 });
    mockContext.mockResolvedValue({ symbol: { name: "AuthService.login" } });
    mockRename.mockResolvedValue({ status: "dry-run" });
  });

  it("runs DEBUG chain auto_context -> impact -> context", async () => {
    const result = await policyExecuteTool({
      sessionId: "s1",
      focus: "debug login failure",
      intent: "DEBUG",
      maxSteps: 3,
    });

    expect(result.intent).toBe(Intent.DEBUG);
    expect(result.executedSteps).toBe(3);
    expect(result.steps.map((s: any) => s.tool)).toEqual([
      "auto_context",
      "impact",
      "context",
    ]);
    expect(mockAutoContext).toHaveBeenCalledTimes(1);
    expect(mockImpact).toHaveBeenCalledTimes(1);
    expect(mockContext).toHaveBeenCalledTimes(1);
  });

  it("respects maxSteps guardrail", async () => {
    const result = await policyExecuteTool({
      sessionId: "s2",
      focus: "explore auth flow",
      intent: "EXPLORATION",
      maxSteps: 1,
    });

    expect(result.executedSteps).toBe(1);
    expect(result.steps).toHaveLength(1);
  });

  it("runs REFACTOR chain with rename dry-run when rename args exist", async () => {
    const result = await policyExecuteTool({
      sessionId: "s3",
      focus: "rename auth service",
      intent: "REFACTOR",
      renameFrom: "AuthService",
      renameTo: "IdentityService",
      maxSteps: 3,
    });

    expect(result.steps.map((s: any) => s.tool)).toEqual([
      "query",
      "impact",
      "rename",
    ]);
    expect(mockRename).toHaveBeenCalledWith(
      expect.objectContaining({
        oldName: "AuthService",
        newName: "IdentityService",
        dryRun: true,
      }),
    );
  });
});
