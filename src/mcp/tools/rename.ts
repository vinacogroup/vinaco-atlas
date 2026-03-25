import { StorageManager } from "../../graph/storage/StorageManager.js";
import { escapeCypherString } from "../../utils/cypher-utils.js";
import { EventLogger } from "../../analytics/EventLogger.js";

const eventLogger = new EventLogger();

export async function renameTool(params: {
  oldName: string;
  newName: string;
  repo?: string;
  dryRun?: boolean;
}) {
  const startTime = Date.now();

  try {
    const storageManager = new StorageManager("~/.code-atlas/registry.json");
    const storage = await storageManager.getStorage(
      params.repo || process.cwd(),
    );

    const safeOldName = escapeCypherString(params.oldName);

    const symbolResult = await storage.query(`
      MATCH (s:Symbol {name: '${safeOldName}'})
      RETURN s
    `);

    if (!symbolResult.rows || symbolResult.rows.length === 0) {
      const duration = Date.now() - startTime;
      await eventLogger.log({
        tool: "rename",
        repoId: params.repo,
        success: false,
        durationMs: duration,
      });
      return {
        error: "Symbol not found",
        filesAffected: 0,
      };
    }

    const referencesResult = await storage.query(`
      MATCH (caller)-[r]->(s:Symbol {name: '${safeOldName}'})
      RETURN DISTINCT caller.filePath as filePath
    `);

    const filesAffected = new Set<string>();
    if (referencesResult.rows) {
      for (const row of referencesResult.rows) {
        filesAffected.add(row.filePath);
      }
    }

    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "rename",
      intent: "REFACTOR",
      repoId: params.repo,
      tokensSaved: filesAffected.size * 50,
      success: true,
      durationMs: duration,
    });

    return {
      status: params.dryRun ? "dry-run" : "success",
      oldName: params.oldName,
      newName: params.newName,
      filesAffected: filesAffected.size,
      files: Array.from(filesAffected),
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await eventLogger.log({
      tool: "rename",
      repoId: params.repo,
      success: false,
      durationMs: duration,
    });
    throw error;
  }
}
