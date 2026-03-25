import { Router } from "express";
import { getAppStorageManager } from "../storage-manager-access.js";

export const graphRouter = Router();

/** Kuzu returns RETURN s as { s: { id, name, ... } }; flatten for the dashboard. */
function mapGraphNodeRow(row: Record<string, unknown>): {
  id: string;
  name: string;
  type: string;
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
} | null {
  const raw =
    (row?.s as Record<string, unknown> | undefined) ??
    (row?.n as Record<string, unknown> | undefined) ??
    (typeof row?.id !== "undefined" || typeof row?.name !== "undefined"
      ? (row as Record<string, unknown>)
      : null);
  if (!raw || typeof raw !== "object") return null;
  const id = raw.id ?? raw._id;
  if (id === undefined || id === null) return null;
  const label = String(raw._label ?? "");
  // File table uses `path`; Symbol uses `filePath` + `name` + semantic `type` (Function, Class, …).
  const isFileNode = label === "File";
  const pathProp = raw.path ?? raw.filePath;
  const baseName =
    pathProp !== undefined && String(pathProp).length > 0
      ? String(pathProp).split(/[/\\]/).pop() || String(pathProp)
      : "";
  const name = isFileNode
    ? baseName || String(id)
    : String(raw.name ?? baseName ?? "");
  const type = (isFileNode ? "File" : String(raw.type ?? "Symbol")) as string;
  return {
    id: String(id),
    name,
    type,
    filePath:
      raw.filePath !== undefined
        ? String(raw.filePath)
        : raw.path !== undefined
          ? String(raw.path)
          : undefined,
    lineStart:
      typeof raw.lineStart === "number"
        ? raw.lineStart
        : Number(raw.lineStart) || undefined,
    lineEnd:
      typeof raw.lineEnd === "number"
        ? raw.lineEnd
        : Number(raw.lineEnd) || undefined,
  };
}

function mapEdgeRow(row: Record<string, unknown>): {
  source?: string;
  target?: string;
  type?: string;
} {
  const pick = (...keys: string[]) => {
    for (const k of keys) {
      const v = row[k];
      if (v !== undefined && v !== null) return String(v);
    }
    return undefined;
  };
  return {
    source: pick("source", "SOURCE"),
    target: pick("target", "TARGET"),
    type: pick("type", "TYPE"),
  };
}

// Health check endpoint
graphRouter.get("/health", async (req, res) => {
  try {
    res.json({ status: "ok", timestamp: Date.now() });
  } catch (error: any) {
    res.status(500).json({ status: "error", message: error.message });
  }
});

graphRouter.get("/:repoId", async (req, res) => {
  try {
    const { repoId } = req.params;
    const { nodeTypes, limit } = req.query;

    const storageManager = getAppStorageManager(req);

    const repos = await storageManager.listRepos();
    const repo = repos.find((r) => r.id === repoId);

    if (!repo) {
      return res.status(404).json({ error: `Repository not found: ${repoId}` });
    }

    const maxNodes = Math.min(limit ? parseInt(limit as string) : 1000, 10000); // Cap at 10,000 to prevent memory issues

    let storage;
    try {
      storage = await storageManager.getStorage(repo.path);

      // Files + symbols — edges (e.g. CONTAINS_REL) reference File ids; symbols-only would break d3.forceLink.
      let nodesResult;
      try {
        nodesResult = await storage.query(
          `MATCH (n) WHERE n:File OR n:Symbol RETURN n LIMIT ${maxNodes}`,
        );
      } catch (nodesError: any) {
        console.error("Error querying nodes:", nodesError.message);
        try {
          nodesResult = await storage.query(
            `MATCH (s:Symbol) RETURN s LIMIT ${maxNodes}`,
          );
        } catch (fallbackError: any) {
          console.error("Fallback query also failed:", fallbackError.message);
          throw new Error(`Failed to query nodes: ${fallbackError.message}`);
        }
      }

      const nodes = (nodesResult?.rows || [])
        .map((row: Record<string, unknown>) => mapGraphNodeRow(row))
        .filter((n): n is NonNullable<typeof n> => n !== null);

      let edges: any[] = [];
      try {
        // Kuzu uses LABEL(rel), not Neo4j's type(rel). See https://docs.kuzudb.com/cypher/expressions/node-rel-functions
        const edgesResult = await storage.query(
          `MATCH (a)-[r]->(b) RETURN a.id AS source, b.id AS target, LABEL(r) AS type LIMIT ${maxNodes}`,
        );
        edges = (edgesResult?.rows || [])
          .map((row: Record<string, unknown>) => mapEdgeRow(row))
          .filter((e) => e.source && e.target);
      } catch (e: any) {
        console.warn("Failed to query edges:", e.message);
      }

      return res.json({ nodes, edges });
    } catch (storageError: any) {
      console.error(
        "Storage error - returning mock data:",
        storageError.message,
      );
      // Send a more appropriate status code and message for memory issues
      if (
        storageError.message.includes("Buffer manager exception") ||
        storageError.message.includes("Mmap")
      ) {
        return res.status(507).json({
          error: "Insufficient storage space or memory limitation reached",
          nodes: [],
          edges: [],
        });
      }

      return res.json({ nodes: [], edges: [] });
    }
  } catch (error: any) {
    console.error("Error fetching graph:", error.message);
    res
      .status(500)
      .json({ error: `Failed to fetch graph data: ${error.message}` });
  }
});
