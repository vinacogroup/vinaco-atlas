export interface GraphNode {
  id: string;
  name: string;
  type: "File" | "Function" | "Class" | "Interface";
  filePath?: string;
  lineStart?: number;
  lineEnd?: number;
  x?: number;
  y?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
  type: string;
}

export interface Repo {
  id: string;
  name: string;
  path: string;
  indexedAt: number;
  symbolCount: number;
  fileCount: number;
}

export interface RepoScopeOption {
  id: string;
  name: string;
}

export interface QueryResult {
  id: string;
  name: string;
  type: string;
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  score: number;
}

export type AnalyticsConfidenceLevel = "low" | "medium" | "high";

export interface LegacyAnalyticsDailyPoint {
  date: string;
  queries: number;
  tokensSaved: number;
}

export interface AnalyticsExecutiveMetrics {
  compositeLeverageScore: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  tasksAccelerated: number;
  debugMttrImprovement: number;
}

export interface AnalyticsLeverageTrendPoint {
  date: string;
  compositeLeverageScore: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  debugMttrImprovement: number;
}

export interface AnalyticsWorkTypeBreakdown {
  workType: "debug" | "refactor" | "exploration" | "feature" | "unknown";
  queries: number;
  tokensSaved: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  tasksAccelerated: number;
  debugMttrImprovement: number;
}

export interface AnalyticsInsight {
  id: string;
  title: string;
  detail: string;
  ctaLabel: string;
  ctaTarget: "repo-portfolio" | "config" | "workflow-breakdown";
  severity: "info" | "warning" | "success";
}

export interface AnalyticsConfig {
  baseline: "hybrid-self-plus-target";
  weights: {
    timeLeverage: number;
    tokenLeverage: number;
    taskAcceleration: number;
    reliabilityConfidence: number;
  };
  targets: {
    compositeLeverageScore: number;
    tokenEfficiencyGain: number;
    tasksAccelerated: number;
    debugMttrImprovement: number;
  };
}

export interface RepoPortfolioItem {
  repoId: string;
  repoName: string;
  queryCount: number;
  tokensSaved: number;
  compositeLeverageScore: number;
  engineeringHoursSaved: number;
  confidence: AnalyticsConfidenceLevel;
  targetAttainment: "behind" | "on-track" | "ahead";
}

export interface ToolPerformanceSummary {
  tool: string;
  totalCalls: number;
  successRate: number;
  errorRate: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  avgTokensSaved: number;
  totalTokensSaved: number;
  resolvedRate: number;
}

export type MCPRequestLifecycleStatus = "received" | "success" | "error";

export type QueryOrigin =
  | "mcp_direct"
  | "mcp_policy"
  | "web_api"
  | "test"
  | "unknown";

export interface MCPRequestLogEntry {
  timestamp: string;
  requestId: string;
  tool: string;
  status: MCPRequestLifecycleStatus;
  durationMs?: number;
  sessionId?: string;
  taskId?: string;
  repoId?: string;
  intent?: string;
  endState?: "resolved" | "unresolved";
  errorMessage?: string;
  phase?: "received" | "success" | "error";
  source?: "mcp" | "api" | "cli" | "ws-sync";
  origin?: QueryOrigin;
}

export interface RealtimeLogMetrics {
  legacySse?: {
    activeConnections: number;
    maxConnections: number;
    totalAcceptedConnections: number;
    totalRejectedConnections: number;
    totalClosedConnections: number;
  };
  websocket: {
    activeConnections: number;
  };
  mcp: {
    connectedClients: number;
    activeClients: Array<{
      clientId: string;
      lastSeenAt: string;
    }>;
  };
}

export interface Analytics {
  period: string;
  totalQueries: number;
  totalTokensSaved: number;
  daily: LegacyAnalyticsDailyPoint[];
  byIntent: Record<string, number>;
  performance?: ToolPerformanceSummary[];
  commercial?: {
    executive: AnalyticsExecutiveMetrics;
    trend: {
      leverage: AnalyticsLeverageTrendPoint[];
    };
    breakdown: {
      byWorkType: AnalyticsWorkTypeBreakdown[];
    };
    insights: AnalyticsInsight[];
    meta: {
      confidence: AnalyticsConfidenceLevel;
      confidenceScore: number;
      baseline: "hybrid-self-plus-target";
      sampleSize: number;
      targetAttainment: "behind" | "on-track" | "ahead";
    };
  };
}
