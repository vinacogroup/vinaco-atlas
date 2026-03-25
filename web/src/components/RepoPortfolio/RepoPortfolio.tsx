import { useEffect, useState } from "react";
import { apiService } from "../../services/api";
import { RepoPortfolioItem } from "../../types/graph";

interface RepoPortfolioProps {
  period: string;
  repoId?: string;
}

export function RepoPortfolio({ period, repoId }: RepoPortfolioProps) {
  const [data, setData] = useState<RepoPortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiService
      .getRepoPortfolio(period, repoId)
      .then((response) => setData(response.repos || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [period, repoId]);

  if (loading) {
    return (
      <div className="neon-panel p-4 text-sm text-slate-300">
        Loading repo portfolio…
      </div>
    );
  }

  return (
    <div className="neon-panel p-4">
      <h3 className="mb-3 text-sm font-semibold text-cyan-200">
        Repo Portfolio
      </h3>
      {data.length === 0 ? (
        <p className="text-xs text-slate-400">
          No repository leverage data yet.
        </p>
      ) : (
        <div className="space-y-2">
          {data.map((repo) => (
            <div
              key={repo.repoId}
              className="rounded-md border border-cyan-500/20 bg-neon-elevated/40 px-3 py-2"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-cyan-100">
                  {repo.repoName}
                </span>
                <span className="text-xs text-slate-300">
                  Score {repo.compositeLeverageScore}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-300">
                {repo.queryCount} queries · {repo.tokensSaved.toLocaleString()}{" "}
                tokens saved · {repo.engineeringHoursSaved}h saved
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
