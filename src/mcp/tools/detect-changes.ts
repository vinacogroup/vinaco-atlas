import { StorageManager } from "../../graph/storage/StorageManager.js";
import { execSync } from "child_process";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function detectChangesTool(params: {
  scope?: string;
  repo?: string;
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
      intent: "DEBUG",
      repoId: params.repo,
      tokensSaved: affectedSymbols.length * 20,
      success: true,
      durationMs: duration,
    });

    return {
      changedFiles,
      affectedSymbols,
      count: affectedSymbols.length,
    };
  } catch (error) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "detect_changes",
      repoId: params.repo,
      success: false,
      durationMs: duration,
    });
    return {
      error: "Not a git repository or no changes detected",
      changedFiles: [],
      affectedSymbols: [],
      count: 0,
    };
  }
}
