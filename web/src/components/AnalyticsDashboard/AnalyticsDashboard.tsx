import { useState, useEffect } from "react";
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
} from "recharts";
import { apiService } from "../../services/api";
import { Analytics } from "../../types/graph";

const chartGrid = "#1e293b";
const chartAxis = "#64748b";
const chartTooltip = {
  backgroundColor: "#0f172a",
  border: "1px solid rgba(34, 211, 238, 0.35)",
  borderRadius: 8,
  fontSize: 12,
  color: "#e2e8f0",
};

export function AnalyticsDashboard() {
  const [period, setPeriod] = useState("week");
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiService
      .getAnalytics(period)
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [period]);

  if (loading) {
    return (
      <div className="neon-panel p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-1/3 rounded bg-cyan-500/15" />
          <div className="grid grid-cols-3 gap-3">
            <div className="h-16 rounded bg-cyan-500/10" />
            <div className="h-16 rounded bg-fuchsia-500/10" />
            <div className="h-16 rounded bg-green-500/10" />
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

  return (
    <div className="neon-panel p-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-cyan-200">
          Analytics
        </h2>
        <label htmlFor="analytics-period" className="sr-only">
          Time period
        </label>
        <select
          id="analytics-period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="cursor-pointer rounded-md border border-cyan-500/35 bg-neon-elevated px-2 py-1.5 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-neon-surface"
        >
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </select>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-3 shadow-[0_0_16px_rgba(34,211,238,0.08)]">
          <div className="text-xl font-bold text-cyan-200">
            {data.totalQueries}
          </div>
          <div className="text-xs text-cyan-300/80">Total queries</div>
        </div>
        <div className="rounded-lg border border-green-500/25 bg-green-500/10 p-3 shadow-[0_0_16px_rgba(74,222,128,0.08)]">
          <div className="text-xl font-bold text-green-200">
            {data.totalTokensSaved.toLocaleString()}
          </div>
          <div className="text-xs text-green-300/80">Tokens saved</div>
        </div>
        <div className="rounded-lg border border-fuchsia-500/25 bg-fuchsia-500/10 p-3 shadow-[0_0_16px_rgba(232,121,249,0.08)]">
          <div className="text-xl font-bold text-fuchsia-200">
            {data.totalQueries > 0
              ? Math.round(data.totalTokensSaved / data.totalQueries)
              : 0}
          </div>
          <div className="text-xs text-fuchsia-300/80">Avg / query</div>
        </div>
      </div>

      <div className="mb-4">
        <h3 className="mb-2 text-sm font-medium text-slate-300">
          Tokens saved over time
        </h3>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={data.daily || []}>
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
            <Tooltip
              contentStyle={chartTooltip}
              labelStyle={{ color: "#94a3b8" }}
            />
            <Line
              type="monotone"
              dataKey="tokensSaved"
              stroke="#4ade80"
              strokeWidth={2}
              dot={{ fill: "#4ade80", strokeWidth: 0, r: 3 }}
              activeDot={{ r: 5, fill: "#86efac", stroke: "#22c55e" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {data.byIntent && Object.keys(data.byIntent).length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-medium text-slate-300">
            Queries by intent
          </h3>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart
              data={Object.entries(data.byIntent).map(([name, value]) => ({
                name,
                value,
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: chartAxis }}
                stroke={chartAxis}
              />
              <YAxis
                tick={{ fontSize: 10, fill: chartAxis }}
                stroke={chartAxis}
              />
              <Tooltip contentStyle={chartTooltip} />
              <Bar dataKey="value" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
