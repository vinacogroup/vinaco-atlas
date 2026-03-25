import axios from "axios";
import {
  Repo,
  GraphNode,
  GraphEdge,
  QueryResult,
  Analytics,
  AnalyticsConfig,
  RepoPortfolioItem,
  MCPRequestLogEntry,
  RealtimeLogMetrics,
} from "../types/graph";

const api = axios.create({
  baseURL: "/api",
});

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const apiService = {
  getRepos: async (): Promise<{ repos: Repo[] }> => {
    const response = await api.get("/repos");
    return response.data;
  },

  getGraph: async (
    repoId?: string,
    nodeTypes?: string[],
    limit = 1000,
  ): Promise<GraphResponse> => {
    const response = repoId
      ? await api.get(`/graph/${repoId}`, {
          params: { nodeTypes: nodeTypes?.join(","), limit },
        })
      : await api.get(`/graph`, {
          params: { nodeTypes: nodeTypes?.join(","), limit },
        });
    return response.data;
  },

  search: async (
    query: string,
    repoId?: string,
    limit = 10,
  ): Promise<{ results: QueryResult[] }> => {
    const response = await api.post("/query", { query, repoId, limit });
    return response.data;
  },

  getAnalytics: async (
    period = "week",
    repoId?: string,
  ): Promise<Analytics> => {
    const response = await api.get("/analytics", {
      params: { period, ...(repoId ? { repoId } : {}) },
    });
    return response.data;
  },

  getQueryHistory: async () => {
    const response = await api.get("/query-history");
    return response.data;
  },

  getAnalyticsConfig: async (): Promise<AnalyticsConfig> => {
    const response = await api.get("/analytics-config");
    return response.data;
  },

  updateAnalyticsConfig: async (
    payload: Partial<AnalyticsConfig>,
  ): Promise<AnalyticsConfig> => {
    const response = await api.put("/analytics-config", payload);
    return response.data;
  },

  getRepoPortfolio: async (
    period = "week",
    repoId?: string,
  ): Promise<{ period: string; repos: RepoPortfolioItem[] }> => {
    const response = await api.get("/repo-portfolio", {
      params: { period, ...(repoId ? { repoId } : {}) },
    });
    return response.data;
  },

  getRealtimeLogs: async (
    limit = 50,
    params?: {
      tool?: string;
      status?: "received" | "success" | "error";
      sessionId?: string;
      repoId?: string;
    },
  ): Promise<{ logs: MCPRequestLogEntry[] }> => {
    const response = await api.get("/realtime-logs", {
      params: {
        limit,
        ...(params?.tool ? { tool: params.tool } : {}),
        ...(params?.status ? { status: params.status } : {}),
        ...(params?.sessionId ? { sessionId: params.sessionId } : {}),
        ...(params?.repoId ? { repoId: params.repoId } : {}),
      },
    });
    return response.data;
  },

  getRealtimeLogMetrics: async (): Promise<RealtimeLogMetrics> => {
    const response = await api.get("/realtime-logs/metrics");
    return response.data;
  },

  createRealtimeLogsWebSocketUrl: (params?: {
    tool?: string;
    status?: "received" | "success" | "error";
    sessionId?: string;
    repoId?: string;
  }) => {
    const search = new URLSearchParams();
    if (params?.tool) search.set("tool", params.tool);
    if (params?.status) search.set("status", params.status);
    if (params?.sessionId) search.set("sessionId", params.sessionId);
    if (params?.repoId) search.set("repoId", params.repoId);

    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const suffix = search.toString();
    return suffix
      ? `${protocol}://${window.location.host}/ws/realtime-logs?${suffix}`
      : `${protocol}://${window.location.host}/ws/realtime-logs`;
  },
};
