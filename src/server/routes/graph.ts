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
      ? nodeTypesParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  if (raw.length === 0) return { nodes, edges };
  const allowed = new Set(raw);
  const nextNodes = nodes.filter((n) => allowed.has(n.type));
  const ids = new Set(nextNodes.map((n) => n.id));
  const nextEdges = edges.filter((e) => ids.has(e.source) && ids.has(e.target));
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

async function loadGraphForRepoPath(
  storageManager: ReturnType<typeof getAppStorageManager>,
  repoPath: string,
  maxNodes: number,
  edgeCap: number,
): Promise<{
  nodes: GraphNodeDto[];
  edges: { source: string; target: string; type: string }[];
}> {
  const storage = await storageManager.getStorage(repoPath);

  let nodes: GraphNodeDto[] = [];
  let edges: { source: string; target: string; type: string }[] = [];

  try {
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
      nodesResult = await storage.query(`MATCH (n) RETURN n LIMIT ${maxNodes}`);
    } catch (nodesError: any) {
      console.error("Error querying nodes:", nodesError.message);
      nodesResult = await storage.query(
        `MATCH (s:Symbol) RETURN s LIMIT ${maxNodes}`,
      );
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
        .filter((e): e is { source: string; target: string; type?: string } =>
          Boolean(e.source && e.target),
        )
        .map((e) => ({
          source: e.source,
          target: e.target,
          type: e.type ?? "",
        }));
    } catch (edgeError: any) {
      console.warn("Failed to query edges:", edgeError.message);
    }
  }

  return { nodes, edges };
}

function mergeGraphParts(
  parts: Array<{
    nodes: GraphNodeDto[];
    edges: { source: string; target: string; type: string }[];
  }>,
): {
  nodes: GraphNodeDto[];
  edges: { source: string; target: string; type: string }[];
} {
  const nodeMap = new Map<string, GraphNodeDto>();
  const edgeMap = new Map<
    string,
    { source: string; target: string; type: string }
  >();

  parts.forEach((part) => {
    part.nodes.forEach((node) => {
      nodeMap.set(node.id, node);
    });
    part.edges.forEach((edge) => {
      edgeMap.set(`${edge.source}-${edge.target}-${edge.type}`, edge);
    });
  });

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
  };
}

async function handleGraphRequest(
  req: import("express").Request,
  res: import("express").Response,
  repoIdFromParam?: string,
) {
  try {
    const requestedRepoId =
      repoIdFromParam || (req.query.repoId as string | undefined);
    const { nodeTypes, limit } = req.query;
    const storageManager = getAppStorageManager(req);

    const repos = await storageManager.listRepos();
    const targetRepos = requestedRepoId
      ? repos.filter((repo) => repo.id === requestedRepoId)
      : repos;

    if (targetRepos.length === 0) {
      if (requestedRepoId) {
        return res
          .status(404)
          .json({ error: `Repository not found: ${requestedRepoId}` });
      }
      return res.json({ nodes: [], edges: [] });
    }

    const maxNodes = Math.min(limit ? parseInt(limit as string) : 1000, 10000);
    const edgeCap = Math.min(Math.max(maxNodes * 2, 500), 15000);

    const parts: Array<{
      nodes: GraphNodeDto[];
      edges: { source: string; target: string; type: string }[];
    }> = [];
    for (const repo of targetRepos) {
      try {
        const part = await loadGraphForRepoPath(
          storageManager,
          repo.path,
          maxNodes,
          edgeCap,
        );
        parts.push(part);
      } catch (storageError: any) {
        console.error(
          "Storage error loading repo graph:",
          repo.id,
          storageError.message,
        );
      }
    }

    const merged = mergeGraphParts(parts);
    const filtered = applyNodeTypeFilter(merged.nodes, merged.edges, nodeTypes);
    return res.json({ nodes: filtered.nodes, edges: filtered.edges });
  } catch (error: any) {
    console.error("Error fetching graph:", error.message);
    return res
      .status(500)
      .json({ error: `Failed to fetch graph data: ${error.message}` });
  }
}

graphRouter.get("/", async (req, res) => {
  return handleGraphRequest(req, res);
});

graphRouter.get("/:repoId", async (req, res) => {
  return handleGraphRequest(req, res, req.params.repoId);
});
