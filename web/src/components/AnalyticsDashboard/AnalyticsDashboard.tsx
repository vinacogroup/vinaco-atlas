import { useState, useEffect, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { apiService } from "../../services/api";
import { Analytics, AnalyticsWorkTypeBreakdown } from "../../types/graph";
import { PerformancePanel } from "./PerformancePanel";

const chartGrid = "#1e293b";
const chartAxis = "#64748b";
const chartTooltip = {
  backgroundColor: "#0f172a",
  border: "1px solid rgba(34, 211, 238, 0.35)",
  borderRadius: 8,
  fontSize: 12,
  color: "#e2e8f0",
};

function metricCard(
  label: string,
  value: string | number,
  tone: "cyan" | "green" | "fuchsia" | "amber" | "indigo",
) {
  const toneStyles = {
    cyan: {
      card: "border-cyan-500/25 bg-cyan-500/10",
      value: "text-cyan-200",
      label: "text-cyan-300/80",
    },
    green: {
      card: "border-green-500/25 bg-green-500/10",
      value: "text-green-200",
      label: "text-green-300/80",
    },
    fuchsia: {
      card: "border-fuchsia-500/25 bg-fuchsia-500/10",
      value: "text-fuchsia-200",
      label: "text-fuchsia-300/80",
    },
    amber: {
      card: "border-amber-500/25 bg-amber-500/10",
      value: "text-amber-200",
      label: "text-amber-300/80",
    },
    indigo: {
      card: "border-indigo-500/25 bg-indigo-500/10",
      value: "text-indigo-200",
      label: "text-indigo-300/80",
    },
  } as const;

  const palette = toneStyles[tone];

  return (
    <div className={`rounded-lg border p-3 ${palette.card}`}>
      <div className={`text-xl font-bold ${palette.value}`}>{value}</div>
      <div className={`text-xs ${palette.label}`}>{label}</div>
    </div>
  );
}

function normalizeLegacyWorkType(
  data: Analytics,
): AnalyticsWorkTypeBreakdown[] {
  const entries = Object.entries(data.byIntent || {});
  return entries.map(([name, value]) => ({
    workType: name.toLowerCase().includes("debug")
      ? "debug"
      : name.toLowerCase().includes("refactor")
        ? "refactor"
        : name.toLowerCase().includes("feature")
          ? "feature"
          : "exploration",
    queries: value,
    tokensSaved: 0,
    engineeringHoursSaved: 0,
    tokenEfficiencyGain: 0,
    tasksAccelerated: 0,
    debugMttrImprovement: 0,
  }));
}

interface AnalyticsDashboardProps {
  repoId?: string;
}

export function AnalyticsDashboard({ repoId }: AnalyticsDashboardProps) {
  const [period, setPeriod] = useState("week");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [mcpConnectedClients, setMcpConnectedClients] = useState(0);
  const [activeMcpClients, setActiveMcpClients] = useState<
    Array<{ clientId: string; lastSeenAt: string }>
  >([]);

  useEffect(() => {
    setLoading(true);
    apiService
      .getAnalytics(period, repoId)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [period, repoId]);

  useEffect(() => {
    let disposed = false;

    const loadMetrics = async () => {
      try {
        const metrics = await apiService.getRealtimeLogMetrics();
        if (!disposed) {
          setMcpConnectedClients(metrics.mcp.connectedClients);
          setActiveMcpClients(metrics.mcp.activeClients || []);
        }
      } catch {
        if (!disposed) {
          setMcpConnectedClients(0);
        }
      }
    };

    void loadMetrics();
    const timer = setInterval(() => {
      void loadMetrics();
    }, 5000);

    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, []);

  const executive = data?.commercial?.executive;
  const leverageTrend = data?.commercial?.trend.leverage || [];
  const trendData = useMemo(() => {
    if (!data) return [];
    if (leverageTrend.length > 0) return leverageTrend;

    return data.daily.map((point) => ({
      date: point.date,
      compositeLeverageScore: 0,
      engineeringHoursSaved: Number((point.tokensSaved / 8000).toFixed(1)),
      tokenEfficiencyGain:
        point.queries > 0
          ? Number(
              ((point.tokensSaved / (point.queries * 180)) * 100).toFixed(1),
            )
          : 0,
      debugMttrImprovement: 0,
    }));
  }, [data, leverageTrend]);

  const workTypeData = useMemo(() => {
    if (!data) return [];
    return (
      data.commercial?.breakdown.byWorkType || normalizeLegacyWorkType(data)
    );
  }, [data]);

  if (loading) {
    return (
      <div className="neon-panel p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-1/3 rounded bg-cyan-500/15" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-16 rounded bg-cyan-500/10" />
            <div className="h-16 rounded bg-fuchsia-500/10" />
            <div className="h-16 rounded bg-green-500/10" />
            <div className="h-16 rounded bg-indigo-500/10" />
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="neon-panel p-4">
        <p className="text-sm text-slate-400" role="status">
          No analytics data available.
        </p>
      </div>
    );
  }

  const confidence = data.commercial?.meta.confidence || "low";

  return (
    <div className="neon-panel p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-cyan-200">
          Value Cockpit
        </h2>
        <label htmlFor="analytics-period" className="sr-only">
          Time period
        </label>
        <select
          id="analytics-period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="cursor-pointer rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-sm text-slate-100 focus:outline-none"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
      </div>

      <div className="rounded-md border border-cyan-500/20 bg-neon-elevated/50 px-3 py-2 text-xs text-cyan-100/90">
        Confidence:{" "}
        <span className="font-semibold uppercase">{confidence}</span> ·
        Baseline: hybrid-self-plus-target
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {metricCard(
          "Leverage score",
          executive?.compositeLeverageScore ?? 0,
          "cyan",
        )}
        {metricCard(
          "Hours saved",
          executive?.engineeringHoursSaved ?? 0,
          "green",
        )}
        {metricCard(
          "Token efficiency %",
          executive?.tokenEfficiencyGain ?? 0,
          "fuchsia",
        )}
        {metricCard("Task accel %", executive?.tasksAccelerated ?? 0, "amber")}
        {metricCard(
          "Debug MTTR %",
          executive?.debugMttrImprovement ?? 0,
          "indigo",
        )}
        {metricCard("MCP clients connected", mcpConnectedClients, "cyan")}
      </div>

      <div className="neon-panel p-4">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-cyan-200">
          Active MCP clients
        </h4>
        {activeMcpClients.length === 0 ? (
          <p className="text-xs text-slate-400">No active clients detected.</p>
        ) : (
          <div className="space-y-2">
            {activeMcpClients.map((client) => (
              <div
                key={`${client.clientId}-${client.lastSeenAt}`}
                className="rounded-md border border-cyan-500/20 bg-neon-elevated/40 px-3 py-2"
              >
                <div className="text-xs text-cyan-100">{client.clientId}</div>
                <div className="text-[11px] text-slate-300">
                  lastSeen{" "}
                  {new Date(client.lastSeenAt).toLocaleTimeString("en-GB", {
                    hour12: false,
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-300">
          Leverage trend
        </h3>
        <ResponsiveContainer width="100%" height={170}>
          <LineChart data={trendData}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: chartAxis }}
              stroke={chartAxis}
            />
            <YAxis
              tick={{ fontSize: 10, fill: chartAxis }}
              stroke={chartAxis}
            />
            <Tooltip contentStyle={chartTooltip} />
            {leverageTrend.length > 0 ? (
              <>
                <Line
                  type="monotone"
                  dataKey="compositeLeverageScore"
                  name="Composite"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="engineeringHoursSaved"
                  name="Hours"
                  stroke="#4ade80"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="tokenEfficiencyGain"
                  name="Token %"
                  stroke="#e879f9"
                  strokeWidth={2}
                  dot={false}
                />
              </>
            ) : (
              <Line
                type="monotone"
                dataKey="tokensSaved"
                name="Tokens saved"
                stroke="#4ade80"
                strokeWidth={2}
                dot={false}
              />
            )}
            <Legend />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-medium text-slate-300">
          Work-type breakdown
        </h3>
        <ResponsiveContainer width="100%" height={170}>
          <BarChart data={workTypeData}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
            <XAxis
              dataKey="workType"
              tick={{ fontSize: 10, fill: chartAxis }}
              stroke={chartAxis}
            />
            <YAxis
              tick={{ fontSize: 10, fill: chartAxis }}
              stroke={chartAxis}
            />
            <Tooltip contentStyle={chartTooltip} />
            <Legend />
            <Bar dataKey="engineeringHoursSaved" name="Hours" fill="#22d3ee" />
            <Bar dataKey="tokenEfficiencyGain" name="Token %" fill="#e879f9" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <PerformancePanel performance={data.performance || []} />

      {data.commercial?.insights && data.commercial.insights.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-slate-300">Insights</h3>
          {data.commercial.insights.map((insight) => (
            <div
              key={insight.id}
              className="rounded-md border border-cyan-500/20 bg-neon-elevated/40 px-3 py-2"
            >
              <p className="text-sm font-medium text-cyan-100">
                {insight.title}
              </p>
              <p className="text-xs text-slate-300">{insight.detail}</p>
              <p className="mt-1 text-xs text-fuchsia-300">
                {insight.ctaLabel}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
