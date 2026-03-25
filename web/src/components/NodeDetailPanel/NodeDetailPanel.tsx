import { GraphNode } from "../../types/graph";

interface NodeDetailPanelProps {
  node: GraphNode | null;
  onClose: () => void;
}

export function NodeDetailPanel({ node, onClose }: NodeDetailPanelProps) {
  if (!node) return null;

  const colorMap: Record<string, string> = {
    File: "border-sky-400/40 bg-sky-500/15 text-sky-200",
    Function: "border-green-400/40 bg-green-500/15 text-green-200",
    Class: "border-amber-400/40 bg-amber-500/15 text-amber-200",
    Interface: "border-pink-400/40 bg-pink-500/15 text-pink-200",
  };

  return (
    <div
      className="fixed right-0 top-0 z-50 flex h-full w-80 flex-col border-l border-cyan-500/35 bg-neon-surface shadow-[-12px_0_48px_rgba(34,211,238,0.08)] backdrop-blur-md"
      role="dialog"
      aria-labelledby="node-detail-title"
      aria-modal="true"
    >
      <div className="flex items-center justify-between border-b border-cyan-500/20 p-4">
        <h2
          id="node-detail-title"
          className="font-display text-lg font-semibold text-cyan-200"
        >
          Node details
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-md p-1.5 text-slate-400 transition-colors hover:bg-cyan-500/10 hover:text-cyan-200 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          aria-label="Close panel"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div>
          <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Name
          </label>
          <p className="mt-1 break-all font-mono text-sm text-slate-100">
            {node.name}
          </p>
        </div>

        <div>
          <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Type
          </label>
          <p
            className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-sm font-medium ${colorMap[node.type] || "border-slate-500/40 bg-slate-500/15 text-slate-200"}`}
          >
            {node.type}
          </p>
        </div>

        {node.filePath && (
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
              File path
            </label>
            <p className="mt-1 break-all font-mono text-xs text-slate-300">
              {node.filePath}
            </p>
          </div>
        )}

        {(node.lineStart || node.lineEnd) && (
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Location
            </label>
            <p className="mt-1 text-sm text-slate-300">
              Line {node.lineStart}
              {node.lineEnd &&
                node.lineEnd !== node.lineStart &&
                ` – ${node.lineEnd}`}
            </p>
          </div>
        )}

        <div>
          <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
            ID
          </label>
          <p className="mt-1 break-all font-mono text-xs text-slate-500">
            {node.id}
          </p>
        </div>
      </div>

      <div className="border-t border-cyan-500/20 p-4">
        <button
          type="button"
          onClick={() => {
            if (node.filePath) {
              window.open(
                `vscode://file/${node.filePath}:${node.lineStart || 1}`,
                "_blank",
              );
            }
          }}
          disabled={!node.filePath}
          className="w-full cursor-pointer rounded-md border border-cyan-400/45 bg-cyan-500/20 px-4 py-2 text-sm font-medium text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.15)] transition-colors hover:border-cyan-300/60 hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          Open in editor
        </button>
      </div>
    </div>
  );
}
