export type AnalyticsPeriod = "day" | "week" | "month";

export type QueryOrigin =
  | "mcp_direct"
  | "mcp_policy"
  | "web_api"
  | "test"
  | "unknown";

export interface AnalyticsEvent {
  timestamp: string;
  tool: string;
  intent?: string;
  repoId?: string;
  tokensSaved?: number;
  success: boolean;
  durationMs?: number;
  sessionId?: string;
  taskId?: string;
  endState?: "resolved" | "unresolved";
  resultCount?: number;
  expansionDepth?: number;
  cacheHit?: boolean;
  errorType?: string;
  errorMessage?: string;
  requestId?: string;
  phase?: "received" | "success" | "error";
  source?: "mcp" | "api" | "cli" | "ws-sync";
  origin?: QueryOrigin;
  runtime?: {
    pid: number;
    host: string;
  };
}

export type MCPRequestLifecycleStatus = "received" | "success" | "error";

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
  source?: "mcp" | "api" | "cli" | "ws-sync";
  origin?: QueryOrigin;
}

export interface LegacyAnalyticsSummary {
  totalQueries: number;
  totalTokensSaved: number;
  daily: Array<{ date: string; queries: number; tokensSaved: number }>;
  byIntent: Record<string, number>;
}

export type AnalyticsConfidenceLevel = "low" | "medium" | "high";

export interface ExecutiveMetrics {
  compositeLeverageScore: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  tasksAccelerated: number;
  debugMttrImprovement: number;
}

export interface LeverageTrendPoint {
  date: string;
  compositeLeverageScore: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  debugMttrImprovement: number;
}

export interface WorkTypeBreakdown {
  workType: "debug" | "refactor" | "exploration" | "feature" | "unknown";
  queries: number;
  tokensSaved: number;
  engineeringHoursSaved: number;
  tokenEfficiencyGain: number;
  tasksAccelerated: number;
  debugMttrImprovement: number;
}

export interface CommercialInsight {
  id: string;
  title: string;
  detail: string;
  ctaLabel: string;
  ctaTarget: "repo-portfolio" | "config" | "workflow-breakdown";
  severity: "info" | "warning" | "success";
}

export interface CommercialAnalyticsSummary {
  executive: ExecutiveMetrics;
  trend: {
    leverage: LeverageTrendPoint[];
  };
  breakdown: {
    byWorkType: WorkTypeBreakdown[];
  };
  insights: CommercialInsight[];
  meta: {
    confidence: AnalyticsConfidenceLevel;
    confidenceScore: number;
    baseline: "hybrid-self-plus-target";
    sampleSize: number;
    targetAttainment: "behind" | "on-track" | "ahead";
  };
}

export interface AnalyticsResponse extends LegacyAnalyticsSummary {
  period: AnalyticsPeriod;
  legacy: LegacyAnalyticsSummary;
  commercial: CommercialAnalyticsSummary;
  performance?: ToolPerformanceSummary[];
  meta: {
    schemaVersion: "v2-transition";
    generatedAt: string;
  };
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
