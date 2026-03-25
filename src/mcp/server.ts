import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  autoContextTool,
  contextTool,
  cypherTool,
  detectChangesTool,
  impactTool,
  listReposTool,
  queryTool,
  renameTool,
  policyExecuteTool,
} from "./tools/index.js";
import { realtimeLogBus } from "../analytics/RealtimeLogBus.js";
import { markMCPClientSeen } from "./presence.js";

type ToolHandler = (args: any) => Promise<any>;

const TOOL_REGISTRY: Record<
  string,
  { description: string; inputSchema: any; handler: ToolHandler }
> = {
  list_repos: {
    description: "List indexed repositories",
    inputSchema: {
      type: "object",
      properties: {
        repo: { type: "string" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      additionalProperties: false,
    },
    handler: async (args) => listReposTool(args),
  },
  query: {
    description: "Query symbols with hybrid retrieval and ranking",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        repo: { type: "string" },
        limit: { type: "number" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["query"],
      additionalProperties: false,
    },
    handler: async (args) => queryTool(args),
  },
  auto_context: {
    description: "Auto-detect intent and return compressed context",
    inputSchema: {
      type: "object",
      properties: {
        sessionId: { type: "string" },
        intent: { type: "string" },
        focus: { type: "string" },
        repo: { type: "string" },
        limit: { type: "number" },
        compressionLevel: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["sessionId"],
      additionalProperties: false,
    },
    handler: async (args) => autoContextTool(args),
  },
  policy_execute: {
    description: "Execute rule-based MCP tool chain by detected intent",
    inputSchema: {
      type: "object",
      properties: {
        sessionId: { type: "string" },
        focus: { type: "string" },
        repo: { type: "string" },
        intent: { type: "string" },
        maxSteps: { type: "number" },
        renameFrom: { type: "string" },
        renameTo: { type: "string" },
        taskId: { type: "string" },
      },
      required: ["sessionId", "focus"],
      additionalProperties: false,
    },
    handler: async (args) => policyExecuteTool(args),
  },
  context: {
    description: "Get incoming/outgoing graph context for a symbol",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        repo: { type: "string" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["name"],
      additionalProperties: false,
    },
    handler: async (args) => contextTool(args),
  },
  impact: {
    description: "Analyze transitive impact of symbol changes",
    inputSchema: {
      type: "object",
      properties: {
        target: { type: "string" },
        direction: { type: "string" },
        minConfidence: { type: "number" },
        repo: { type: "string" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["target"],
      additionalProperties: false,
    },
    handler: async (args) => impactTool(args),
  },
  detect_changes: {
    description: "Detect changed files and impacted symbols",
    inputSchema: {
      type: "object",
      properties: {
        scope: { type: "string" },
        repo: { type: "string" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      additionalProperties: false,
    },
    handler: async (args) => detectChangesTool(args),
  },
  rename: {
    description: "Safely rename symbol references",
    inputSchema: {
      type: "object",
      properties: {
        oldName: { type: "string" },
        newName: { type: "string" },
        repo: { type: "string" },
        dryRun: { type: "boolean" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["oldName", "newName"],
      additionalProperties: false,
    },
    handler: async (args) => renameTool(args),
  },
  cypher: {
    description: "Run raw Cypher query against graph storage",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string" },
        repo: { type: "string" },
        intent: { type: "string" },
        sessionId: { type: "string" },
        taskId: { type: "string" },
        endState: { type: "string", enum: ["resolved", "unresolved"] },
      },
      required: ["query"],
      additionalProperties: false,
    },
    handler: async (args) => cypherTool(args),
  },
};

export async function startMCPServer() {
  const server = new Server(
    { name: "code-atlas-mcp", version: "0.1.0" },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: Object.entries(TOOL_REGISTRY).map(([name, config]) => ({
      name,
      description: config.description,
      inputSchema: config.inputSchema,
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
    const name = request.params?.name;
    const args = request.params?.arguments || {};
    const tool = name ? TOOL_REGISTRY[name] : undefined;
    const presenceClientId =
      args.sessionId || args.taskId || `tool-${name || "unknown"}`;
    const startTime = Date.now();
    const requestId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    await markMCPClientSeen(presenceClientId);

    realtimeLogBus.publish({
      timestamp: new Date().toISOString(),
      requestId,
      tool: name || "unknown",
      status: "received",
      sessionId: args.sessionId,
      taskId: args.taskId,
      repoId: args.repo,
      intent: args.intent,
      endState: args.endState,
    });

    if (!tool) {
      realtimeLogBus.publish({
        timestamp: new Date().toISOString(),
        requestId,
        tool: name || "unknown",
        status: "error",
        durationMs: Date.now() - startTime,
        sessionId: args.sessionId,
        taskId: args.taskId,
        repoId: args.repo,
        intent: args.intent,
        endState: args.endState,
        errorMessage: `Unknown tool: ${name}`,
      });

      return {
        isError: true,
        content: [{ type: "text", text: `Unknown tool: ${name}` }],
      };
    }

    try {
      const result = await tool.handler(args);
      realtimeLogBus.publish({
        timestamp: new Date().toISOString(),
        requestId,
        tool: name,
        status: "success",
        durationMs: Date.now() - startTime,
        sessionId: args.sessionId,
        taskId: args.taskId,
        repoId: args.repo,
        intent: args.intent,
        endState: args.endState,
      });

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } catch (error: any) {
      realtimeLogBus.publish({
        timestamp: new Date().toISOString(),
        requestId,
        tool: name,
        status: "error",
        durationMs: Date.now() - startTime,
        sessionId: args.sessionId,
        taskId: args.taskId,
        repoId: args.repo,
        intent: args.intent,
        endState: args.endState,
        errorMessage: error?.message || String(error),
      });

      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Tool '${name}' failed: ${error?.message || String(error)}`,
          },
        ],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
