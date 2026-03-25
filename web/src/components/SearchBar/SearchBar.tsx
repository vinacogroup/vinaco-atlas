import { useState, useCallback } from "react";
import { apiService } from "../../services/api";
import { QueryResult } from "../../types/graph";

interface SearchBarProps {
  repoId: string;
  onResults: (results: QueryResult[]) => void;
}

const inputClassName =
  "flex-1 rounded-md border border-cyan-500/25 bg-[var(--color-neon-elevated)] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-neon-bg)] disabled:opacity-50";

export function SearchBar({ repoId, onResults }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim() || !repoId) return;
    setLoading(true);
    try {
      const data = await apiService.search(query, repoId, 10);
      onResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }, [query, repoId, onResults]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className="neon-panel flex gap-2 p-3">
      <label htmlFor="symbol-search" className="sr-only">
        Search symbols
      </label>
      <input
        id="symbol-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search symbols…"
        className={inputClassName}
        disabled={!repoId}
        autoComplete="off"
      />
      <button
        type="button"
        onClick={handleSearch}
        disabled={loading || !query.trim() || !repoId}
        className="cursor-pointer rounded-md border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 text-sm font-medium text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.12)] transition-colors hover:border-cyan-300/60 hover:bg-cyan-500/25 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
      >
        {loading ? "Searching…" : "Search"}
      </button>
    </div>
  );
}
