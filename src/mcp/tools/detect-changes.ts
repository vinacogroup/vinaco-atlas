import { StorageManager } from "../../graph/storage/StorageManager.js";
import { execSync } from "child_process";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function detectChangesTool(params: {
  scope?: string;
  repo?: string;
  intent?: string;
  sessionId?: string;
  taskId?: string;
  endState?: "resolved" | "unresolved";
}) {
  const startTime = Date.now();

  try {
    const repoPath = params.repo || process.cwd();

    const output = execSync("git diff --name-only HEAD", {
      cwd: repoPath,
      encoding: "utf-8",
    });

    const changedFiles = output.split("\n").filter(Boolean);

    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(repoPath);

    const affectedSymbols = [];
    for (const file of changedFiles) {
      const result = await storage.query(`
        MATCH (f:File {path: '${file}'})-[:CONTAINS]->(s:Symbol)
        RETURN s
      `);

      if (result.rows) {
        affectedSymbols.push(...result.rows);
      }
    }

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "detect_changes",
      intent: params.intent,
      repoId: params.repo,
      tokensSaved: affectedSymbols.length * 20,
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      resultCount: affectedSymbols.length,
      expansionDepth: 1,
    });

    return {
      changedFiles,
      affectedSymbols,
      count: affectedSymbols.length,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    const message = error instanceof Error ? error.message : String(error);
    await eventLogger.log({
      tool: "detect_changes",
      intent: params.intent,
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      errorType: "detect_changes_error",
      errorMessage: message,
    });
    return {
      error: "Not a git repository or no changes detected",
      changedFiles: [],
      affectedSymbols: [],
      count: 0,
    };
  }
}
