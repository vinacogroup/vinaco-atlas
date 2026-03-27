import { Intent, IntentDetector } from "../../context/intent/IntentDetector.js";
import { sessionMemory } from "../../context/session/SessionMemory.js";
import {
  ContextCompressor,
  CompressionLevel,
} from "../../context/compression/ContextCompressor.js";
import { StorageManager } from "../../graph/storage/StorageManager.js";
import { HybridQueryEngine } from "../../query/HybridQueryEngine.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function autoContextTool(params: {
  sessionId: string;
  intent?: keyof typeof Intent;
  focus?: string;
  repo?: string;
  limit?: number;
  compressionLevel?: CompressionLevel;
  taskId?: string;
  endState?: "resolved" | "unresolved";
}) {
  const startTime = Date.now();

  if (!params.sessionId || typeof params.sessionId !== "string") {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "auto_context",
      success: false,
      phase: "error",
      durationMs: duration,
      repoId: params.repo,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
    });
    return { error: "sessionId is required and must be a string" };
  }

  const focus = params.focus || "current context";
  const fingerprint = `auto_context:${focus.trim().toLowerCase()}:${params.repo || "cwd"}`;
  if (sessionMemory.shouldBlockFingerprint(params.sessionId, fingerprint, 3)) {
    return {
      error:
        "Repeated identical auto_context call detected. Refine focus to continue.",
    };
  }

  const detector = new IntentDetector(getIntentDetectorConfigFromEnv());
  const state = sessionMemory.getOrCreate(params.sessionId);
  const intent = params.intent
    ? Intent[params.intent]
    : await detector.detectIntent(focus, state.lastQueries);

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );
    const engine = new HybridQueryEngine(storage, sessionMemory);

    const results = await engine.query({
      query: focus,
      intent,
      sessionId: params.sessionId,
      limit: params.limit || 20,
    });

    const compressor = new ContextCompressor();
    const contextPacket = await compressor.compressPacket(
      results,
      params.compressionLevel || CompressionLevel.FUNCTION,
    );

    results.forEach((node) =>
      sessionMemory.addQueriedNode(params.sessionId, node.id),
    );
    sessionMemory.addQuery(params.sessionId, focus);

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "auto_context",
      intent: intent.toString(),
      repoId: params.repo,
      tokensSaved: calculateTokensSaved(results, contextPacket.text),
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      resultCount: results.length,
      expansionDepth: 2,
    });

    return {
      intent,
      nodes: results.map((node) => ({
        id: node.id,
        name: node.name,
        type: node.type,
        filePath: node.filePath,
        summary: node.summary || "",
        score: node.score,
      })),
      context: contextPacket.text,
      contextPacket,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const message = error instanceof Error ? error.message : String(error);
    await eventLogger.log({
      tool: "auto_context",
      intent: intent?.toString(),
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      errorType: "auto_context_error",
      errorMessage: message,
    });
    throw error;
  }
}

function calculateTokensSaved(results: any[], context: any): number {
  const rawLength = results.reduce(
    (acc, node) =>
      acc +
      (node.name?.length || 0) +
      (node.filePath?.length || 0) +
      (node.summary?.length || 0),
    0,
  );
  const contextLength =
    typeof context === "string"
      ? context.length
      : JSON.stringify(context).length;
  return Math.max(0, rawLength - contextLength) * 4;
}

function getIntentDetectorConfigFromEnv() {
  return {
    enabled: process.env.CODE_ATLAS_INTENT_LLM_ENABLED === "true",
    model: process.env.CODE_ATLAS_INTENT_LLM_MODEL || "gpt-4.1-mini",
    apiKey: process.env.CODE_ATLAS_INTENT_LLM_API_KEY,
    baseURL: process.env.CODE_ATLAS_INTENT_LLM_BASE_URL,
  };
}
