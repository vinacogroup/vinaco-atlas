import { useEffect, useMemo, useRef, useState } from "react";
import { apiService } from "../../services/api";
import {
  MCPRequestLifecycleStatus,
  MCPRequestLogEntry,
} from "../../types/graph";

interface WebSocketPayload {
  type: "snapshot" | "log";
  logs?: MCPRequestLogEntry[];
  entry?: MCPRequestLogEntry;
}

function statusTone(status: MCPRequestLifecycleStatus): string {
  if (status === "success") return "text-green-300";
  if (status === "error") return "text-rose-300";
  return "text-cyan-300";
}

function timeDisplay(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleTimeString();
}

function durationDisplay(durationMs?: number): string {
  if (durationMs === undefined) return "-";
  return `${Math.round(durationMs)}ms`;
}

function normalizedLine(entry: MCPRequestLogEntry): string {
  const level =
    entry.status === "error" ? "ERR" : entry.status === "success" ? "OK" : "IN";
  const parts = [
    `[${timeDisplay(entry.timestamp)}]`,
    `[${level}]`,
    entry.tool,
    `session=${entry.sessionId || "-"}`,
    `repo=${entry.repoId || "-"}`,
    `duration=${durationDisplay(entry.durationMs)}`,
  ];

  if (entry.errorMessage) {
    parts.push(`error=${entry.errorMessage}`);
  }

  return parts.join(" ");
}

export function RealtimeLogsPanel() {
  const [logs, setLogs] = useState<MCPRequestLogEntry[]>([]);
  const [streamStatus, setStreamStatus] = useState<
    "connecting" | "live" | "offline"
  >("connecting");
  const [toolFilter, setToolFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    MCPRequestLifecycleStatus | "all"
  >("all");
  const [sessionFilter, setSessionFilter] = useState("");
  const [repoFilter, setRepoFilter] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const [paused, setPaused] = useState(false);
  const [buffered, setBuffered] = useState<MCPRequestLogEntry[]>([]);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !autoScroll) {
      return;
    }

    viewport.scrollTop = viewport.scrollHeight;
  }, [logs, autoScroll]);

  useEffect(() => {
    if (paused || buffered.length === 0) {
      return;
    }

    setLogs((current) => [...buffered, ...current].slice(0, 500));
    setBuffered([]);
  }, [paused, buffered]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let disposed = false;

    const params = {
      tool: toolFilter.trim() || undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
      sessionId: sessionFilter.trim() || undefined,
      repoId: repoFilter.trim() || undefined,
    };

    setStreamStatus("connecting");

    try {
      socket = new WebSocket(apiService.createRealtimeLogsWebSocketUrl(params));

      socket.onopen = () => {
        if (!disposed) {
          setStreamStatus("live");
        }
      };

      socket.onmessage = (event) => {
        if (disposed) {
          return;
        }

        try {
          const payload = JSON.parse(event.data) as WebSocketPayload;
          if (payload.type === "snapshot" && payload.logs) {
            setLogs(payload.logs.slice(0, 500));
            setBuffered([]);
            return;
          }

          if (payload.type === "log" && payload.entry) {
            if (paused) {
              setBuffered((current) =>
                [payload.entry!, ...current].slice(0, 500),
              );
            } else {
              setLogs((current) => [payload.entry!, ...current].slice(0, 500));
            }
          }
        } catch {
          return;
        }
      };

      socket.onerror = () => {
        if (!disposed) {
          setStreamStatus("offline");
        }
      };

      socket.onclose = () => {
        if (!disposed) {
          setStreamStatus("offline");
        }
      };
    } catch {
      setStreamStatus("offline");
    }

    return () => {
      disposed = true;
      socket?.close();
    };
  }, [toolFilter, statusFilter, sessionFilter, repoFilter, paused]);

  const terminalLines = useMemo(
    () => logs.slice(0, 300).map(normalizedLine),
    [logs],
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-slate-300">
          Realtime MCP Trace
        </h3>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPaused((state) => !state)}
            className="rounded border border-cyan-500/35 bg-neon-elevated px-2 py-1 text-slate-200"
          >
            {paused ? `Resume (${buffered.length})` : "Pause"}
          </button>
          <button
            type="button"
            onClick={() => {
              setLogs([]);
              setBuffered([]);
            }}
            className="rounded border border-cyan-500/35 bg-neon-elevated px-2 py-1 text-slate-200"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setAutoScroll((state) => !state)}
            className="rounded border border-cyan-500/35 bg-neon-elevated px-2 py-1 text-slate-200"
          >
            {autoScroll ? "Auto-scroll on" : "Auto-scroll off"}
          </button>
          <span
            className={`uppercase ${
              streamStatus === "live"
                ? "text-green-300"
                : streamStatus === "connecting"
                  ? "text-cyan-300"
                  : "text-rose-300"
            }`}
          >
            {streamStatus}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <input
          value={toolFilter}
          onChange={(event) => setToolFilter(event.target.value)}
          placeholder="Filter tool"
          className="rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-xs text-slate-100 focus:outline-none"
        />
        <select
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(
              event.target.value as MCPRequestLifecycleStatus | "all",
            )
          }
          className="rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-xs text-slate-100 focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="received">Received</option>
          <option value="success">Success</option>
          <option value="error">Error</option>
        </select>
        <input
          value={sessionFilter}
          onChange={(event) => setSessionFilter(event.target.value)}
          placeholder="Filter sessionId"
          className="rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-xs text-slate-100 focus:outline-none"
        />
        <input
          value={repoFilter}
          onChange={(event) => setRepoFilter(event.target.value)}
          placeholder="Filter repoId"
          className="rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-xs text-slate-100 focus:outline-none"
        />
      </div>

      <div
        ref={viewportRef}
        className="h-[520px] overflow-y-auto rounded-lg border border-cyan-500/25 bg-[#0b1020] px-3 py-3 font-mono text-xs"
      >
        {terminalLines.length === 0 ? (
          <div className="text-slate-500">No trace entries yet.</div>
        ) : (
          <div className="space-y-1">
            {logs.slice(0, 300).map((entry) => (
              <div
                key={`${entry.requestId}-${entry.status}-${entry.timestamp}`}
                className={`${statusTone(entry.status)} whitespace-pre-wrap break-words`}
              >
                {normalizedLine(entry)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
