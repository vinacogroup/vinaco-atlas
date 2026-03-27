import { StorageManager } from "../../graph/storage/StorageManager.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function listReposTool(
  params: {
    repo?: string;
    intent?: string;
    sessionId?: string;
    taskId?: string;
    endState?: "resolved" | "unresolved";
  } = {},
) {
  const startTime = Date.now();

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const repos = await storageManager.listRepos();

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "list_repos",
      intent: params.intent,
      repoId: params.repo,
      success: true,
      phase: "success",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      resultCount: repos.length,
    });

    return {
      repos,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "list_repos",
      intent: params.intent,
      repoId: params.repo,
      success: false,
      phase: "error",
      durationMs: duration,
      sessionId: params.sessionId,
      taskId: params.taskId,
      endState: params.endState,
      source: "mcp",
      errorType: "list_repos_error",
      errorMessage: error.message,
    });
    throw error;
  }
}
