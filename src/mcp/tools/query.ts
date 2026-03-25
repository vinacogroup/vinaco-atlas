import { IntentDetector } from "../../context/intent/IntentDetector.js";
import { sessionMemory } from "../../context/session/SessionMemory.js";
import { HybridQueryEngine } from "../../query/HybridQueryEngine.js";
import { StorageManager } from "../../graph/storage/StorageManager.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
  sessionId?: string;
}) {
  const startTime = Date.now();

  if (!params.query || typeof params.query !== "string") {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "query",
      success: false,
      durationMs: duration,
      repoId: params.repo,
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
      durationMs: duration,
      repoId: params.repo,
    });
    return {
      error: "Limit must be a number between 1 and 100",
      results: [],
      count: 0,
    };
  }

  const sessionId = params.sessionId || "default";
  const detector = new IntentDetector();
  const intent = detector.detectIntentHeuristic(params.query);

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
      durationMs: duration,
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
      durationMs: duration,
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
      acc + (node.name?.length || 0) + (node.filePath?.length || 0),
    0,
  );
  return Math.max(0, rawLength) * 4;
}
