import { useState } from "react";

const NODE_TYPES = ["File", "Function", "Class", "Interface"] as const;

interface NodeFilterProps {
  onChange: (types: string[]) => void;
}

export function NodeFilter({ onChange }: NodeFilterProps) {
  const [selected, setSelected] = useState<string[]>([...NODE_TYPES]);

  const toggle = (type: string) => {
    const next = selected.includes(type)
      ? selected.filter((t) => t !== type)
      : [...selected, type];
    setSelected(next);
    onChange(next);
  };

  const selectAll = () => {
    setSelected([...NODE_TYPES]);
    onChange([...NODE_TYPES]);
  };

  const clearAll = () => {
    setSelected([]);
    onChange([]);
  };

  const colorMap: Record<string, string> = {
    File: "bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.65)]",
    Function: "bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.55)]",
    Class: "bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.55)]",
    Interface: "bg-pink-400 shadow-[0_0_10px_rgba(244,114,182,0.55)]",
  };

  return (
    <div className="neon-panel flex flex-wrap items-center gap-3 p-3">
      <span className="text-sm font-medium text-cyan-200/90">Filter</span>
      {NODE_TYPES.map((type) => (
        <label
          key={type}
          className="flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 transition-colors hover:bg-cyan-500/10"
        >
          <input
            type="checkbox"
            checked={selected.includes(type)}
            onChange={() => toggle(type)}
            className="sr-only"
          />
          <span
            className={`h-3 w-3 rounded-full ${colorMap[type]} ${
              selected.includes(type)
                ? "ring-2 ring-cyan-400/80 ring-offset-2 ring-offset-neon-surface"
                : "opacity-40"
            }`}
            aria-hidden
          />
          <span
            className={`text-sm ${selected.includes(type) ? "text-slate-100" : "text-slate-500"}`}
          >
            {type}
          </span>
        </label>
      ))}
      <div className="ml-auto flex gap-2">
        <button
          type="button"
          onClick={selectAll}
          className="cursor-pointer text-xs text-cyan-300 transition-colors hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          Select all
        </button>
        <span className="text-slate-600" aria-hidden>
          |
        </span>
        <button
          type="button"
          onClick={clearAll}
          className="cursor-pointer text-xs text-fuchsia-300/90 transition-colors hover:text-fuchsia-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400"
        >
          Clear all
        </button>
      </div>
    </div>
  );
}
