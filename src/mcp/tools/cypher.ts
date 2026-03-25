import { StorageManager } from "../../graph/storage/StorageManager.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function cypherTool(params: { query: string; repo?: string }) {
  const startTime = Date.now();

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );

    const result = await storage.query(params.query);

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "cypher",
      repoId: params.repo,
      tokensSaved: (result.rows?.length || 0) * 5,
      success: true,
      durationMs: duration,
    });

    return {
      status: "success",
      rows: result.rows || [],
      count: result.rows?.length || 0,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "cypher",
      repoId: params.repo,
      success: false,
      durationMs: duration,
    });
    return {
      status: "error",
      error: error.message,
      rows: [],
      count: 0,
    };
  }
}
