interface AppDrawerProps {
  activeView: "graph" | "dashboard" | "portfolio" | "config" | "logs";
  onChange: (
    view: "graph" | "dashboard" | "portfolio" | "config" | "logs",
  ) => void;
}

const items: Array<{
  key: AppDrawerProps["activeView"];
  label: string;
  description: string;
}> = [
  { key: "dashboard", label: "Dashboard", description: "Value cockpit" },
  { key: "graph", label: "Graph", description: "Code workspace" },
  { key: "portfolio", label: "Repos", description: "Portfolio view" },
  { key: "config", label: "Config", description: "Metric controls" },
  { key: "logs", label: "Logs", description: "Realtime MCP logs" },
];

export function AppDrawer({ activeView, onChange }: AppDrawerProps) {
  return (
    <aside className="flex w-60 flex-col border-r border-cyan-500/20 bg-neon-surface/90 p-4 backdrop-blur-sm">
      <div className="mb-6">
        <h1 className="font-display text-lg font-semibold tracking-wide text-cyan-300 text-glow-cyan">
          CodeAtlas
        </h1>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-slate-500">
          Commercial Console
        </p>
      </div>

      <nav className="space-y-2">
        {items.map((item) => {
          const active = item.key === activeView;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange(item.key)}
              className={`w-full rounded-lg border px-3 py-3 text-left transition-colors ${
                active
                  ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-100"
                  : "border-transparent bg-neon-elevated text-slate-300 hover:border-cyan-500/20 hover:bg-neon-elevated/80"
              }`}
            >
              <div className="text-sm font-medium">{item.label}</div>
              <div className="mt-1 text-xs text-slate-400">
                {item.description}
              </div>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
