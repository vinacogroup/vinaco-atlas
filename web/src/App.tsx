import { useState, useCallback } from "react";
import { ForceGraph } from "./components/ForceGraph/ForceGraph";
import { NodeFilter } from "./components/NodeFilter/NodeFilter";
import { SearchBar } from "./components/SearchBar/SearchBar";
import { NodeDetailPanel } from "./components/NodeDetailPanel/NodeDetailPanel";
import { RepoSelector } from "./components/RepoSelector/RepoSelector";
import { AnalyticsDashboard } from "./components/AnalyticsDashboard/AnalyticsDashboard";
import { useForceGraph } from "./components/ForceGraph/useForceGraph";
import { GraphNode, Repo, QueryResult } from "./types/graph";

export default function App() {
  const [repo, setRepo] = useState<Repo | null>(null);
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
    (selectedRepo: Repo) => {
      setRepo(selectedRepo);
      setSelectedNode(null);
      loadGraph(selectedRepo.id, filters);
    },
    [filters, loadGraph],
  );

  const handleFilterChange = useCallback(
    (newFilters: string[]) => {
      setFilters(newFilters);
      if (repo) loadGraph(repo.id, newFilters);
    },
    [repo, loadGraph],
  );

  const handleSearchResults = useCallback((results: QueryResult[]) => {
    setSearchResults(results);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-neon-bg neon-grid-bg text-slate-200">
      <header className="relative z-10 flex items-center gap-4 border-b border-cyan-500/25 bg-neon-surface/95 px-4 py-3 shadow-[0_0_32px_rgba(34,211,238,0.06)] backdrop-blur-sm">
        <h1 className="font-display text-lg font-semibold tracking-wide text-cyan-300 text-glow-cyan">
          CodeAtlas
        </h1>
        <span className="hidden text-xs uppercase tracking-[0.2em] text-slate-500 sm:inline">
          Dashboard
        </span>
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

      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <NodeFilter onChange={handleFilterChange} />
            </div>
            <div className="flex-1">
              <SearchBar
                repoId={repo?.id || ""}
                onResults={handleSearchResults}
              />
            </div>
          </div>

          <div className="neon-panel flex-1 overflow-hidden">
            <ForceGraph
              nodes={nodes}
              edges={edges}
              onNodeClick={setSelectedNode}
            />
          </div>

          {searchResults.length > 0 && (
            <div className="neon-panel p-3">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium text-cyan-200/90">
                  Search results ({searchResults.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSearchResults([])}
                  className="cursor-pointer text-xs text-fuchsia-300/90 transition-colors hover:text-fuchsia-200 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchResults.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => {
                      const node = nodes.find((n) => n.id === result.id);
                      if (node) setSelectedNode(node);
                    }}
                    className="cursor-pointer rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-100 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/20 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                  >
                    {result.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <aside className="w-80 overflow-y-auto border-l border-cyan-500/20 bg-neon-surface/90 p-4 shadow-[-8px_0_32px_rgba(34,211,238,0.04)] backdrop-blur-sm">
          <AnalyticsDashboard />
        </aside>
      </div>

      <NodeDetailPanel
        node={selectedNode}
        onClose={() => setSelectedNode(null)}
      />
    </div>
  );
}
