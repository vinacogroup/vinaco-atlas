import { StorageManager } from "../../graph/storage/StorageManager.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function listReposTool() {
  const startTime = Date.now();

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const repos = await storageManager.listRepos();

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "list_repos",
      success: true,
      durationMs: duration,
    });

    return {
      repos,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "list_repos",
      success: false,
      durationMs: duration,
    });
    throw error;
  }
}
