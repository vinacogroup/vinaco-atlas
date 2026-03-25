import { useState, useEffect, useRef } from "react";
import { apiService } from "../../services/api";
import { Repo, RepoScopeOption } from "../../types/graph";

interface RepoSelectorProps {
  onSelect: (repo: RepoScopeOption | null) => void;
}

const selectClassName =
  "cursor-pointer rounded-md border border-cyan-500/35 bg-[var(--color-neon-elevated)] px-3 py-2 text-sm text-slate-100 shadow-[0_0_16px_rgba(34,211,238,0.08)] transition-colors hover:border-cyan-400/50 hover:bg-[var(--color-neon-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-neon-bg)] disabled:cursor-not-allowed disabled:opacity-60";

export function RepoSelector({ onSelect }: RepoSelectorProps) {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    apiService
      .getRepos()
      .then((data) => {
        if (cancelled) return;
        setRepos(data.repos || []);
        setSelected("__all__");
        onSelectRef.current(null);
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    setSelected(value);

    if (value === "__all__") {
      onSelect(null);
      return;
    }

    const repo = repos.find((r) => r.id === value);
    if (repo) onSelect(repo);
  };

  if (loading) {
    return (
      <select className={selectClassName} disabled aria-busy="true">
        <option>Loading repositories…</option>
      </select>
    );
  }

  if (repos.length === 0) {
    return (
      <select className={selectClassName} disabled>
        <option>No repositories</option>
      </select>
    );
  }

  return (
    <select
      id="repo-select"
      value={selected}
      onChange={handleChange}
      className={selectClassName}
      aria-label="Select repository"
    >
      <option value="__all__">All repositories</option>
      {repos.map((repo) => (
        <option key={repo.id} value={repo.id}>
          {repo.name} ({repo.symbolCount} symbols)
        </option>
      ))}
    </select>
  );
}
