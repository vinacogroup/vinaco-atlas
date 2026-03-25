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

function pickScalar(row: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null) return String(v);
  }
  return "";
}

/**
 * Build nodes + edges from the same traversal so endpoint ids always exist in `nodes`.
 * Two independent LIMIT queries (nodes vs edges) often disjoint sets → frontend drops all links.
 */
type GraphNodeDto = NonNullable<ReturnType<typeof mapGraphNodeRow>>;

function graphFromSubgraphRows(rows: Record<string, unknown>[]): {
  nodes: GraphNodeDto[];
  edges: { source: string; target: string; type: string }[];
} {
  const nodeMap = new Map<string, GraphNodeDto>();
  const edges: { source: string; target: string; type: string }[] = [];

  for (const r of rows) {
    const rawA = r.a ?? r.A;
    const rawB = r.b ?? r.B;
    if (!rawA || !rawB || typeof rawA !== "object" || typeof rawB !== "object")
      continue;
    const nA = mapGraphNodeRow({ n: rawA as Record<string, unknown> });
    const nB = mapGraphNodeRow({ n: rawB as Record<string, unknown> });
    const relType = pickScalar(r, "relType", "RELTYPE", "type", "TYPE");
    if (!nA || !nB) continue;
    nodeMap.set(nA.id, nA);
    nodeMap.set(nB.id, nB);
    edges.push({ source: nA.id, target: nB.id, type: relType || "REL" });
  }

  return { nodes: Array.from(nodeMap.values()), edges };
}

function applyNodeTypeFilter(
  nodes: GraphNodeDto[],
  edges: { source: string; target: string; type: string }[],
  nodeTypesParam: unknown,
): {
  nodes: GraphNodeDto[];
  edges: { source: string; target: string; type: string }[];
} {
  const raw =
    typeof nodeTypesParam === "string"
      ? nodeTypesParam.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
  if (raw.length === 0) return { nodes, edges };
  const allowed = new Set(raw);
  const nextNodes = nodes.filter((n) => allowed.has(n.type));
  const ids = new Set(nextNodes.map((n) => n.id));
  const nextEdges = edges.filter(
    (e) => ids.has(e.source) && ids.has(e.target),
  );
  return { nodes: nextNodes, edges: nextEdges };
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
    const edgeCap = Math.min(Math.max(maxNodes * 2, 500), 15000);

    let storage;
    try {
      storage = await storageManager.getStorage(repo.path);

      let nodes: GraphNodeDto[] = [];
      let edges: { source: string; target: string; type: string }[] = [];

      try {
        // Kuzu does not support Neo4j-style `n:Label` in WHERE; use LABEL() if filtering.
        // Schema is only File + Symbol — unrestricted MATCH crosses those rel tables.
        const subgraphResult = await storage.query(
          `MATCH (a)-[r]->(b) RETURN a, b, LABEL(r) AS relType LIMIT ${edgeCap}`,
        );
        const built = graphFromSubgraphRows(
          (subgraphResult?.rows || []) as Record<string, unknown>[],
        );
        nodes = built.nodes;
        edges = built.edges;
      } catch (subErr: any) {
        console.warn("Subgraph graph query failed:", subErr.message);
      }

      if (edges.length === 0) {
        let nodesResult;
        try {
          nodesResult = await storage.query(
            `MATCH (n) RETURN n LIMIT ${maxNodes}`,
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
        nodes = (nodesResult?.rows || [])
          .map((row: Record<string, unknown>) => mapGraphNodeRow(row))
          .filter((n): n is NonNullable<typeof n> => n !== null);
        try {
          const edgesResult = await storage.query(
            `MATCH (a)-[r]->(b) RETURN a.id AS source, b.id AS target, LABEL(r) AS type LIMIT ${edgeCap}`,
          );
          edges = (edgesResult?.rows || [])
            .map((row: Record<string, unknown>) => mapEdgeRow(row))
            .filter(
              (e): e is { source: string; target: string; type?: string } =>
                Boolean(e.source && e.target),
            ) as { source: string; target: string; type: string }[];
          edges = edges.map((e) => ({
            source: e.source,
            target: e.target,
            type: e.type ?? "",
          }));
        } catch (e: any) {
          console.warn("Failed to query edges:", e.message);
        }
      }

      const filtered = applyNodeTypeFilter(nodes, edges, nodeTypes);
      return res.json({ nodes: filtered.nodes, edges: filtered.edges });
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
