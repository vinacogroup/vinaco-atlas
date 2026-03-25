import { ToolPerformanceSummary } from "../../types/graph";

interface PerformancePanelProps {
  performance: ToolPerformanceSummary[];
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function ms(value: number): string {
  return `${Math.round(value)}ms`;
}

export function PerformancePanel({ performance }: PerformancePanelProps) {
  if (!performance || performance.length === 0) {
    return (
      <div className="rounded-md border border-cyan-500/20 bg-neon-elevated/40 p-3">
        <h3 className="mb-2 text-sm font-medium text-slate-300">
          MCP Performance
        </h3>
        <p className="text-xs text-slate-400">
          No performance telemetry collected yet.
        </p>
      </div>
    );
  }

  const topByLatency = [...performance]
    .sort((a, b) => b.p95LatencyMs - a.p95LatencyMs)
    .slice(0, 6);

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-slate-300">MCP Performance</h3>
      <div className="space-y-2">
        {topByLatency.map((item) => (
          <div
            key={item.tool}
            className="rounded-md border border-cyan-500/20 bg-neon-elevated/40 px-3 py-2"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-cyan-100">
                {item.tool}
              </span>
              <span className="text-xs text-slate-300">
                calls {item.totalCalls}
              </span>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-2 text-xs text-slate-300 lg:grid-cols-4">
              <span>p50 {ms(item.p50LatencyMs)}</span>
              <span>p95 {ms(item.p95LatencyMs)}</span>
              <span>error {percent(item.errorRate)}</span>
              <span>resolved {percent(item.resolvedRate)}</span>
              <span>success {percent(item.successRate)}</span>
              <span>avg tokens {item.avgTokensSaved.toFixed(1)}</span>
              <span className="col-span-2">
                total tokens {item.totalTokensSaved.toLocaleString()}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
