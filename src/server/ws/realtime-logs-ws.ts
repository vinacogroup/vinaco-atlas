import { IncomingMessage } from "http";
import { EventLogger } from "../../analytics/EventLogger.js";
import { MCPRequestLogEntry } from "../../analytics/types.js";
import { WebSocket, WebSocketServer } from "ws";

interface WSClientContext {
  ws: WebSocket;
  filters: {
    tool?: string;
    status?: MCPRequestLogEntry["status"];
    sessionId?: string;
    repoId?: string;
    includeHistory?: boolean;
  };
}

const clients = new Set<WSClientContext>();
const eventLogger = new EventLogger();
let wss: WebSocketServer | null = null;
let heartbeatTimer: NodeJS.Timeout | null = null;
let syncTimer: NodeJS.Timeout | null = null;
let syncInFlight = false;
const syncedKeys = new Set<string>();
const syncedQueue: string[] = [];

function parseFilters(req: IncomingMessage): WSClientContext["filters"] {
  const host = req.headers.host || "localhost";
  const url = new URL(req.url || "/", `http://${host}`);
  const tool = url.searchParams.get("tool") || undefined;
  const statusParam = url.searchParams.get("status");
  const status =
    statusParam === "received" ||
    statusParam === "success" ||
    statusParam === "error"
      ? statusParam
      : undefined;
  const sessionId = url.searchParams.get("sessionId") || undefined;
  const repoId = url.searchParams.get("repoId") || undefined;
  const includeHistory = url.searchParams.get("includeHistory") === "true";

  return {
    tool: tool?.trim().toLowerCase() || undefined,
    status,
    sessionId: sessionId?.trim() || undefined,
    repoId: repoId?.trim() || undefined,
    includeHistory,
  };
}

function matchesFilters(
  entry: MCPRequestLogEntry,
  filters: WSClientContext["filters"],
): boolean {
  if (filters.tool && entry.tool.toLowerCase() !== filters.tool) return false;
  if (filters.status && entry.status !== filters.status) return false;
  if (filters.sessionId && entry.sessionId !== filters.sessionId) return false;
  if (filters.repoId && entry.repoId !== filters.repoId) return false;
  return true;
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState !== WebSocket.OPEN) {
    return;
  }

  try {
    ws.send(JSON.stringify(payload));
  } catch {
    return;
  }
}

function toEntryKey(entry: MCPRequestLogEntry): string {
  return `${entry.requestId}-${entry.status}-${entry.timestamp}`;
}

function trackSyncedKey(key: string) {
  if (syncedKeys.has(key)) {
    return;
  }

  syncedKeys.add(key);
  syncedQueue.push(key);

  while (syncedQueue.length > 5000) {
    const oldest = syncedQueue.shift();
    if (oldest) {
      syncedKeys.delete(oldest);
    }
  }
}

async function syncAndBroadcastFromPersistence() {
  if (syncInFlight) {
    return;
  }

  syncInFlight = true;
  try {
    const recentEvents = await eventLogger.readRecentEvents(200);
    const mapped = recentEvents
      .filter(
        (event) => typeof event.tool === "string" && event.tool.length > 0,
      )
      .map((event, index): MCPRequestLogEntry => {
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
          status,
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
      });

    mapped.forEach((entry) => {
      const key = toEntryKey(entry);
      if (syncedKeys.has(key)) {
        return;
      }

      trackSyncedKey(key);
      broadcastRealtimeLogEntry(entry);
    });
  } finally {
    syncInFlight = false;
  }
}

function startSyncLoopIfNeeded() {
  if (syncTimer) {
    return;
  }

  syncTimer = setInterval(() => {
    void syncAndBroadcastFromPersistence();
  }, 1200);
}

function stopSyncLoopIfIdle() {
  if (clients.size > 0 || !syncTimer) {
    return;
  }

  clearInterval(syncTimer);
  syncTimer = null;
}

function removeClient(client: WSClientContext) {
  clients.delete(client);
  stopSyncLoopIfIdle();
}

function startHeartbeat() {
  if (heartbeatTimer) {
    return;
  }

  heartbeatTimer = setInterval(() => {
    clients.forEach((client) => {
      if (client.ws.readyState !== WebSocket.OPEN) {
        return;
      }

      try {
        client.ws.ping();
      } catch {
        removeClient(client);
      }
    });
  }, 30000);
}

export function initRealtimeLogsWebSocket(server: import("http").Server) {
  if (wss) {
    return wss;
  }

  wss = new WebSocketServer({ server, path: "/ws/realtime-logs" });
  startHeartbeat();

  wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
    const context: WSClientContext = { ws, filters: parseFilters(req) };
    clients.add(context);
    startSyncLoopIfNeeded();

    const snapshot = context.filters.includeHistory
      ? (await eventLogger.readRecentEvents(200))
          .filter(
            (event) => typeof event.tool === "string" && event.tool.length > 0,
          )
          .map((event, index): MCPRequestLogEntry => {
            const status: MCPRequestLogEntry["status"] =
              event.success === false ? "error" : "success";
            const entry: MCPRequestLogEntry = {
              timestamp: event.timestamp,
              requestId:
                event.taskId ||
                event.sessionId ||
                `${event.tool}-${event.timestamp}-${index}`,
              tool: event.tool,
              status,
              durationMs: event.durationMs,
              sessionId: event.sessionId || "system",
              taskId: event.taskId,
              repoId: event.repoId || "global",
              intent: event.intent,
              endState: event.endState,
              errorMessage: event.errorMessage,
            };
            trackSyncedKey(toEntryKey(entry));
            return entry;
          })
          .filter((entry) => matchesFilters(entry, context.filters))
          .slice(-100)
          .reverse()
      : [];

    sendJson(ws, { type: "snapshot", logs: snapshot });

    ws.on("close", () => {
      removeClient(context);
    });

    ws.on("error", () => {
      removeClient(context);
    });
  });

  return wss;
}

export function broadcastRealtimeLogEntry(entry: MCPRequestLogEntry) {
  clients.forEach((client) => {
    if (!matchesFilters(entry, client.filters)) {
      return;
    }

    sendJson(client.ws, { type: "log", entry });
  });
}

export function getRealtimeWSMetrics() {
  return {
    activeConnections: Array.from(clients).filter(
      (client) => client.ws.readyState === WebSocket.OPEN,
    ).length,
  };
}
