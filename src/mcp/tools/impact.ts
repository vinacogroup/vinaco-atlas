import { StorageManager } from "../../graph/storage/StorageManager.js";
import { escapeCypherString } from "../../utils/cypher-utils.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function impactTool(params: {
  target: string;
  direction?: string;
  minConfidence?: number;
  repo?: string;
  intent?: string;
  sessionId?: string;
  taskId?: string;
  endState?: "resolved" | "unresolved";
}) {
  const startTime = Date.now();

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );

    const direction = params.direction || "upstream";
    const minConfidence = Math.max(0, Math.min(1, params.minConfidence || 0.5));
    const safeTarget = escapeCypherString(params.target);

    let query = "";
    if (direction === "upstream") {
      query = `
        MATCH path = (caller)-[r*1..3]->(s:Symbol {name: '${safeTarget}'})
        WHERE all(rel in relationships(path) WHERE rel.confidence >= ${minConfidence})
        RETURN caller, length(path) as depth, r
      `;
    } else {
      query = `
        MATCH path = (s:Symbol {name: '${safeTarget}'})-[r*1..3]->(target)
        WHERE all(rel in relationships(path) WHERE rel.confidence >= ${minConfidence})
        RETURN target, length(path) as depth, r
      `;
    }

    const result = await storage.query(query);

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "impact",
      intent: params.intent,
      repoId: params.repo,
      tokensSaved: (result.rows?.length || 0) * 100,
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      resultCount: result.rows?.length || 0,
      expansionDepth: 3,
    });

    return {
      target: params.target,
      direction,
      affected: result.rows || [],
      count: result.rows?.length || 0,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "impact",
      intent: params.intent,
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      errorType: "impact_query_error",
      errorMessage: error.message,
    });
    throw error;
  }
}
