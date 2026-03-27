import { IntentDetector } from "../../context/intent/IntentDetector.js";
import { sessionMemory } from "../../context/session/SessionMemory.js";
import { HybridQueryEngine } from "../../query/HybridQueryEngine.js";
import { StorageManager } from "../../graph/storage/StorageManager.js";
import { EventLogger } from "../../analytics/EventLogger.js";
import { QueryOrigin } from "../../analytics/types.js";

const eventLogger = new EventLogger();

export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
  sessionId?: string;
  taskId?: string;
  endState?: "resolved" | "unresolved";
  origin?: QueryOrigin;
}) {
  const startTime = Date.now();
  const origin = params.origin || "mcp_direct";

  if (!params.query || typeof params.query !== "string") {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "query",
      success: false,
      phase: "error",
      durationMs: duration,
      repoId: params.repo,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      origin,
    });
    return {
      error: "Query parameter is required and must be a string",
      results: [],
      count: 0,
    };
  }

  if (
    params.limit !== undefined &&
    (typeof params.limit !== "number" || params.limit < 1 || params.limit > 100)
  ) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "query",
      success: false,
      phase: "error",
      durationMs: duration,
      repoId: params.repo,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      origin,
    });
    return {
      error: "Limit must be a number between 1 and 100",
      results: [],
      count: 0,
    };
  }

  const sessionId = params.sessionId || "default";
  const fingerprint = `query:${params.query.trim().toLowerCase()}:${params.repo || "cwd"}`;
  if (sessionMemory.shouldBlockFingerprint(sessionId, fingerprint, 3)) {
    return {
      error:
        "Repeated identical query detected. Refine the query to avoid loop.",
      results: [],
      count: 0,
    };
  }

  const detector = new IntentDetector(getIntentDetectorConfigFromEnv());
  const state = sessionMemory.getOrCreate(sessionId);
  const intent = await detector.detectIntent(params.query, state.lastQueries);

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );
    const engine = new HybridQueryEngine(storage, sessionMemory);
    const nodes = await engine.query({
      query: params.query,
      intent,
      sessionId,
      repo: params.repo,
      limit: params.limit || 10,
    });

    sessionMemory.addQuery(sessionId, params.query);
    nodes.forEach((node) => sessionMemory.addQueriedNode(sessionId, node.id));

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "query",
      intent: intent.toString(),
      repoId: params.repo,
      tokensSaved: calculateTokensSaved(nodes),
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      origin,
      resultCount: nodes.length,
      expansionDepth: 3,
    });

    return {
      intent,
      results: nodes.map((node) => ({
        id: node.id,
        name: node.name,
        type: node.type,
        filePath: node.filePath,
        lineStart: node.lineStart,
        lineEnd: node.lineEnd,
        score: node.score,
      })),
      count: nodes.length,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "query",
      intent: intent.toString(),
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      origin,
      errorType: "query_execution_error",
      errorMessage: error.message,
    });

    return {
      error: `Query failed: ${error.message}`,
      results: [],
      count: 0,
    };
  }
}

function calculateTokensSaved(results: any[]): number {
  const rawLength = results.reduce(
    (acc, node) =>
      acc +
      (node.name?.length || 0) +
      (node.filePath?.length || 0) +
      (node.summary?.length || 0),
    0,
  );
  return Math.max(0, rawLength) * 4;
}

function getIntentDetectorConfigFromEnv() {
  return {
    enabled: process.env.CODE_ATLAS_INTENT_LLM_ENABLED === "true",
    model: process.env.CODE_ATLAS_INTENT_LLM_MODEL || "gpt-4.1-mini",
    apiKey: process.env.CODE_ATLAS_INTENT_LLM_API_KEY,
    baseURL: process.env.CODE_ATLAS_INTENT_LLM_BASE_URL,
  };
}
