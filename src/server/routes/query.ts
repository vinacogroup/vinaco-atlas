import { Router } from "express";
import { getAppStorageManager } from "../storage-manager-access.js";
import { escapeCypherString } from "../../utils/cypher-utils.js";

export const queryRouter = Router();

queryRouter.post("/", async (req, res) => {
  try {
    const { query, repoId, limit = 10 } = req.body;

    if (!query) {
      return res.status(400).json({ error: "Query is required" });
    }

    const storageManager = getAppStorageManager(req);
    const repos = await storageManager.listRepos();
    const targetRepos = repoId
      ? repos.filter((repo) => repo.id === repoId)
      : repos;

    if (targetRepos.length === 0) {
      if (repoId) {
        return res
          .status(404)
          .json({ error: `Repository not found: ${repoId}` });
      }
      return res.json({ results: [] });
    }

    const safeQuery = escapeCypherString(query);
    const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const perRepoLimit = Math.max(
      5,
      Math.ceil(safeLimit / Math.max(1, targetRepos.length)),
    );
    const merged: any[] = [];

    for (const repo of targetRepos) {
      const storage = await storageManager.getStorage(repo.path);
      const result = await storage.query(`
        MATCH (s:Symbol)
        WHERE s.name CONTAINS '${safeQuery}' OR s.signature CONTAINS '${safeQuery}'
        RETURN s
        LIMIT ${perRepoLimit}
      `);

      merged.push(...(result.rows || []));
    }

    const dedupedById = new Map<string, any>();
    merged.forEach((row: any) => {
      const s = row.s || row;
      const id = String(
        s.id ||
          s._id ||
          `${s.filePath || ""}:${s.name || ""}:${s.lineStart || ""}`,
      );
      dedupedById.set(id, s);
    });

    const results = Array.from(dedupedById.values())
      .map((s: any) => ({
        id: s.id || s._id,
        name: s.name,
        type: s.type,
        filePath: s.filePath,
        lineStart: s.lineStart,
        lineEnd: s.lineEnd,
        score: s.name.toLowerCase() === query.toLowerCase() ? 1 : 0.8,
      }))
      .slice(0, safeLimit);

    res.json({ results });
  } catch (error) {
    console.error("Error searching:", error);
    res.status(500).json({ error: "Failed to search" });
  }
});
