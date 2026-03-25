import { useCallback, useMemo, useState } from "react";
import { AnalyticsConfigPanel } from "./components/AnalyticsConfig/AnalyticsConfig";
import { AnalyticsDashboard } from "./components/AnalyticsDashboard/AnalyticsDashboard";
import { AppDrawer } from "./components/layout/AppDrawer";
import { NodeDetailPanel } from "./components/NodeDetailPanel/NodeDetailPanel";
import { RepoPortfolio } from "./components/RepoPortfolio/RepoPortfolio";
import { RepoSelector } from "./components/RepoSelector/RepoSelector";
import { GraphWorkspaceScreen } from "./components/screens/GraphWorkspaceScreen";
import { RealtimeLogsPanel } from "./components/AnalyticsDashboard/RealtimeLogsPanel";
import { useForceGraph } from "./components/ForceGraph/useForceGraph";
import { GraphNode, QueryResult, RepoScopeOption } from "./types/graph";

type AppView = "graph" | "dashboard" | "portfolio" | "config" | "logs";

const titleByView: Record<AppView, string> = {
  graph: "Graph Workspace",
  dashboard: "Commercial Dashboard",
  portfolio: "Repo Portfolio",
  config: "Analytics Config",
  logs: "Realtime Logs",
};

export default function App() {
  const [repo, setRepo] = useState<RepoScopeOption | null>(null);
  const [view, setView] = useState<AppView>("dashboard");
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [searchResults, setSearchResults] = useState<QueryResult[]>([]);
  const [filters, setFilters] = useState<string[]>([
    "File",
    "Function",
    "Class",
    "Interface",
  ]);
  const { nodes, edges, loading, loadGraph } = useForceGraph();

  const handleRepoSelect = useCallback(
    (selectedRepo: RepoScopeOption | null) => {
      setRepo(selectedRepo);
      setSelectedNode(null);
      loadGraph(selectedRepo?.id, filters);
    },
    [filters, loadGraph],
  );

  const handleFilterChange = useCallback(
    (nextFilters: string[]) => {
      setFilters(nextFilters);
      loadGraph(repo?.id, nextFilters);
    },
    [repo, loadGraph],
  );

  const headerTitle = useMemo(() => titleByView[view], [view]);

  return (
    <div className="flex h-screen bg-neon-bg neon-grid-bg text-slate-200">
      <AppDrawer activeView={view} onChange={setView} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="relative z-10 flex items-center gap-4 border-b border-cyan-500/25 bg-neon-surface/95 px-4 py-3 shadow-[0_0_32px_rgba(34,211,238,0.06)] backdrop-blur-sm">
          <h2 className="font-display text-lg font-semibold tracking-wide text-cyan-300">
            {headerTitle}
          </h2>
          <RepoSelector onSelect={handleRepoSelect} />
          {loading && (
            <div className="ml-auto flex items-center gap-2 text-sm text-cyan-200/80">
              <svg
                className="h-4 w-4 animate-spin text-cyan-400"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span>Loading graph…</span>
            </div>
          )}
        </header>

        <main className="flex-1 overflow-hidden">
          {view === "dashboard" && (
            <div className="h-full overflow-y-auto p-4">
              <AnalyticsDashboard repoId={repo?.id} />
            </div>
          )}

          {view === "graph" && (
            <GraphWorkspaceScreen
              repoId={repo?.id || ""}
              nodes={nodes}
              edges={edges}
              searchResults={searchResults}
              onFilterChange={handleFilterChange}
              onResults={setSearchResults}
              onNodeClick={setSelectedNode}
              onClearResults={() => setSearchResults([])}
            />
          )}

          {view === "portfolio" && (
            <div className="h-full overflow-y-auto p-4">
              <RepoPortfolio period="week" repoId={repo?.id} />
            </div>
          )}

          {view === "config" && (
            <div className="h-full overflow-y-auto p-4">
              <AnalyticsConfigPanel />
            </div>
          )}

          {view === "logs" && (
            <div className="h-full overflow-y-auto p-4">
              <RealtimeLogsPanel />
            </div>
          )}
        </main>
      </div>

      <NodeDetailPanel
        node={selectedNode}
        onClose={() => setSelectedNode(null)}
      />
    </div>
  );
}
