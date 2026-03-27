import { Router } from "express";
import { EventLogger } from "../../analytics/EventLogger.js";
import { MCPRequestLogEntry, QueryOrigin } from "../../analytics/types.js";
import { getActiveMCPClients } from "../../mcp/presence.js";
import { getRealtimeWSMetrics } from "../ws/realtime-logs-ws.js";

export const realtimeLogsRouter = Router();

const eventLogger = new EventLogger();

interface RealtimeLogFilters {
  tool?: string;
  status?: MCPRequestLogEntry["status"];
  sessionId?: string;
  repoId?: string;
}

type PersistedAnalyticsLogEvent = {
  timestamp: string;
  tool: string;
  durationMs?: number;
  sessionId?: string;
  taskId?: string;
  repoId?: string;
  intent?: string;
  endState?: "resolved" | "unresolved";
  success?: boolean;
  errorMessage?: string;
  requestId?: string;
  phase?: "received" | "success" | "error";
  source?: "mcp" | "api" | "cli" | "ws-sync";
  origin?: QueryOrigin;
};

function normalizeFilters(query: Record<string, unknown>): RealtimeLogFilters {
  const tool =
    typeof query.tool === "string" && query.tool.trim().length > 0
      ? query.tool.trim().toLowerCase()
      : undefined;
  const status =
    query.status === "received" ||
    query.status === "success" ||
    query.status === "error"
      ? query.status
      : undefined;
  const sessionId =
    typeof query.sessionId === "string" && query.sessionId.trim().length > 0
      ? query.sessionId.trim()
      : undefined;
  const repoId =
    typeof query.repoId === "string" && query.repoId.trim().length > 0
      ? query.repoId.trim()
      : undefined;

  return { tool, status, sessionId, repoId };
}

function mapAnalyticsEventToRealtimeLog(
  event: PersistedAnalyticsLogEvent,
  index: number,
): MCPRequestLogEntry {
  const status: MCPRequestLogEntry["status"] =
    event.success === false ? "error" : "success";

  return {
    timestamp: event.timestamp,
    requestId:
      event.requestId ||
      event.taskId ||
      event.sessionId ||
      `${event.tool}-${event.timestamp}-${index}`,
    tool: event.tool,
    status: event.phase === "received" ? "received" : status,
    durationMs: event.durationMs,
    sessionId: event.sessionId || "system",
    taskId: event.taskId,
    repoId: event.repoId || "global",
    intent: event.intent,
    endState: event.endState,
    errorMessage: event.errorMessage,
    source: event.source,
    origin: event.origin,
  };
}

function applyFilters(
  logs: MCPRequestLogEntry[],
  filters: RealtimeLogFilters,
): MCPRequestLogEntry[] {
  return logs.filter((entry) => {
    if (filters.tool && entry.tool.toLowerCase() !== filters.tool) return false;
    if (filters.status && entry.status !== filters.status) return false;
    if (filters.sessionId && entry.sessionId !== filters.sessionId)
      return false;
    if (filters.repoId && entry.repoId !== filters.repoId) return false;
    return true;
  });
}

realtimeLogsRouter.get("/", async (req, res) => {
  const includeHistory = req.query.includeHistory === "true";
  if (!includeHistory) {
    return res.json({ logs: [] });
  }

  const limitParam = Number(req.query.limit || 50);
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 500)
    : 50;
  const filters = normalizeFilters(req.query as Record<string, unknown>);

  const recentEvents = await eventLogger.readRecentEvents(500);
  const logs = applyFilters(
    recentEvents
      .filter(
        (event) => typeof event.tool === "string" && event.tool.length > 0,
      )
      .map((event, index) => mapAnalyticsEventToRealtimeLog(event, index))
      .sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      ),
    filters,
  ).slice(0, limit);

  res.json({ logs });
});

realtimeLogsRouter.get("/metrics", async (_req, res) => {
  const activeMCPClients = await getActiveMCPClients();
  const wsMetrics = getRealtimeWSMetrics();

  res.json({
    websocket: wsMetrics,
    mcp: {
      connectedClients: activeMCPClients.length,
      activeClients: activeMCPClients,
    },
  });
});
