import axios from "axios";
import {
  Repo,
  GraphNode,
  GraphEdge,
  QueryResult,
  Analytics,
  AnalyticsConfig,
  RepoPortfolioItem,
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
    repoId: string,
    nodeTypes?: string[],
    limit = 1000,
  ): Promise<GraphResponse> => {
    const response = await api.get(`/graph/${repoId}`, {
      params: { nodeTypes: nodeTypes?.join(","), limit },
    });
    return response.data;
  },

  search: async (
    query: string,
    repoId: string,
    limit = 10,
  ): Promise<{ results: QueryResult[] }> => {
    const response = await api.post("/query", { query, repoId, limit });
    return response.data;
  },

  getAnalytics: async (period = "week"): Promise<Analytics> => {
    const response = await api.get("/analytics", { params: { period } });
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
  ): Promise<{ period: string; repos: RepoPortfolioItem[] }> => {
    const response = await api.get("/repo-portfolio", { params: { period } });
    return response.data;
  },
};
