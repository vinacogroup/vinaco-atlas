import { GraphNode, QueryResult } from "../../types/graph";
import { ForceGraph } from "../ForceGraph/ForceGraph";
import { NodeFilter } from "../NodeFilter/NodeFilter";
import { SearchBar } from "../SearchBar/SearchBar";

interface GraphWorkspaceScreenProps {
  repoId?: string;
  nodes: GraphNode[];
  edges: Array<{
    source: string | GraphNode;
    target: string | GraphNode;
    type: string;
  }>;
  searchResults: QueryResult[];
  onFilterChange: (filters: string[]) => void;
  onResults: (results: QueryResult[]) => void;
  onNodeClick: (node: GraphNode) => void;
  onClearResults: () => void;
}

export function GraphWorkspaceScreen({
  repoId,
  nodes,
  edges,
  searchResults,
  onFilterChange,
  onResults,
  onNodeClick,
  onClearResults,
}: GraphWorkspaceScreenProps) {
  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden p-4">
      <div className="flex gap-4">
        <div className="flex-1">
          <NodeFilter onChange={onFilterChange} />
        </div>
        <div className="flex-1">
          <SearchBar repoId={repoId} onResults={onResults} />
        </div>
      </div>

      <div className="neon-panel flex-1 overflow-hidden">
        <ForceGraph nodes={nodes} edges={edges} onNodeClick={onNodeClick} />
      </div>

      {searchResults.length > 0 && (
        <div className="neon-panel p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-cyan-200/90">
              Search results ({searchResults.length})
            </h3>
            <button
              type="button"
              onClick={onClearResults}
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
                  const node = nodes.find((item) => item.id === result.id);
                  if (node) onNodeClick(node);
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
  );
}
