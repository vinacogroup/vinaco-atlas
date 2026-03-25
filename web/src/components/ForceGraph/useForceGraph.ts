import { useState, useCallback } from "react";
import { apiService, GraphResponse } from "../../services/api";
import { GraphNode, GraphEdge } from "../../types/graph";

export function useForceGraph() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = useCallback(
    async (repoId?: string, nodeTypes?: string[]) => {
      setLoading(true);
      setError(null);
      try {
        const data: GraphResponse = await apiService.getGraph(
          repoId,
          nodeTypes,
        );
        setNodes(data.nodes || []);
        setEdges(data.edges || []);
      } catch (e: unknown) {
        const err = e as Error;
        setError(err.message);
        setNodes([]);
        setEdges([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { nodes, edges, loading, error, loadGraph };
}
