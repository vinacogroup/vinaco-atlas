import { StorageManager } from "../../graph/storage/StorageManager.js";
import { escapeCypherString } from "../../utils/cypher-utils.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function contextTool(params: {
  name: string;
  repo?: string;
  intent?: string;
  sessionId?: string;
  taskId?: string;
  endState?: "resolved" | "unresolved";
}) {
  const startTime = Date.now();

  if (!params.name || typeof params.name !== "string") {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "context",
      intent: params.intent,
      success: false,
      phase: "error",
      durationMs: duration,
      repoId: params.repo,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
    });
    return {
      error: "Name parameter is required and must be a string",
    };
  }

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );

    const safeName = escapeCypherString(params.name);

    const symbolResult = await storage.query(`
      MATCH (s:Symbol {name: '${safeName}'})
      RETURN s
    `);

    if (!symbolResult.rows || symbolResult.rows.length === 0) {
      const duration = Date.now() - startTime;
      await eventLogger.log({
        tool: "context",
        intent: params.intent,
        success: false,
        phase: "error",
        durationMs: duration,
        repoId: params.repo,
        sessionId: params.sessionId,
        taskId: params.taskId,
        endState: params.endState,
        source: "mcp",
        errorType: "symbol_not_found",
        errorMessage: "Symbol not found",
      });
      return {
        error: "Symbol not found",
      };
    }

    const symbol = symbolResult.rows[0];

    const incomingResult = await storage.query(`
      MATCH (caller)-[r]->(s:Symbol {name: '${safeName}'})
      RETURN caller, type(r) as relType
    `);

    const outgoingResult = await storage.query(`
      MATCH (s:Symbol {name: '${safeName}'})-[r]->(target)
      RETURN target, type(r) as relType
    `);

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "context",
      intent: params.intent,
      repoId: params.repo,
      tokensSaved: calculateTokensSaved(
        symbol,
        incomingResult.rows,
        outgoingResult.rows,
      ),
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      resultCount:
        (incomingResult.rows?.length || 0) + (outgoingResult.rows?.length || 0),
      expansionDepth: 1,
    });

    return {
      symbol: symbol,
      incoming: incomingResult.rows || [],
      outgoing: outgoingResult.rows || [],
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "context",
      intent: params.intent,
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      errorType: "context_query_error",
      errorMessage: error.message,
    });
    return {
      error: `Query failed: ${error.message}`,
    };
  }
}

function calculateTokensSaved(
  symbol: any,
  incoming: any[],
  outgoing: any[],
): number {
  const symbolLength = JSON.stringify(symbol).length;
  const relationsLength = (incoming?.length || 0) + (outgoing?.length || 0);
  return Math.max(0, symbolLength + relationsLength) * 4;
}
