import { useEffect, useState } from "react";
import { apiService } from "../../services/api";
import { AnalyticsConfig } from "../../types/graph";

const defaultConfig: AnalyticsConfig = {
  baseline: "hybrid-self-plus-target",
  weights: {
    timeLeverage: 0.4,
    tokenLeverage: 0.3,
    taskAcceleration: 0.2,
    reliabilityConfidence: 0.1,
  },
  targets: {
    compositeLeverageScore: 65,
    tokenEfficiencyGain: 55,
    tasksAccelerated: 50,
    debugMttrImprovement: 25,
  },
};

export function AnalyticsConfigPanel() {
  const [config, setConfig] = useState<AnalyticsConfig>(defaultConfig);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"form" | "json">("form");
  const [jsonDraft, setJsonDraft] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    apiService
      .getAnalyticsConfig()
      .then((nextConfig) => {
        setConfig(nextConfig);
        setJsonDraft(JSON.stringify(nextConfig, null, 2));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const updateWeight = (
    key: keyof AnalyticsConfig["weights"],
    value: number,
  ) => {
    setConfig((current) => ({
      ...current,
      weights: {
        ...current.weights,
        [key]: value,
      },
    }));
  };

  const updateTarget = (
    key: keyof AnalyticsConfig["targets"],
    value: number,
  ) => {
    setConfig((current) => ({
      ...current,
      targets: {
        ...current.targets,
        [key]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setJsonError(null);
    try {
      const payload =
        mode === "json"
          ? (JSON.parse(jsonDraft) as Partial<AnalyticsConfig>)
          : config;
      const saved = await apiService.updateAnalyticsConfig(payload);
      setConfig(saved);
      setJsonDraft(JSON.stringify(saved, null, 2));
    } catch (error) {
      if (mode === "json") {
        setJsonError(
          error instanceof Error ? error.message : "Invalid JSON payload",
        );
      }
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="neon-panel p-4 text-sm text-slate-300">
        Loading config…
      </div>
    );
  }

  return (
    <div className="neon-panel p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-cyan-200">
            Analytics Config
          </h3>
          <p className="text-xs text-slate-400">
            Tune weights and KPI targets for leverage scoring.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode("form");
              setJsonError(null);
            }}
            className={`rounded border px-2 py-1 text-xs ${
              mode === "form"
                ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-100"
                : "border-cyan-500/25 bg-neon-elevated text-slate-300"
            }`}
          >
            Form
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("json");
              setJsonDraft(JSON.stringify(config, null, 2));
              setJsonError(null);
            }}
            className={`rounded border px-2 py-1 text-xs ${
              mode === "json"
                ? "border-cyan-500/60 bg-cyan-500/10 text-cyan-100"
                : "border-cyan-500/25 bg-neon-elevated text-slate-300"
            }`}
          >
            JSON
          </button>
        </div>
      </div>

      {mode === "form" ? (
        <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
          {Object.entries(config.weights).map(([key, value]) => (
            <label key={key} className="space-y-1">
              <span className="block capitalize">{key}</span>
              <input
                type="number"
                min="0"
                max="1"
                step="0.05"
                value={value}
                onChange={(event) =>
                  updateWeight(
                    key as keyof AnalyticsConfig["weights"],
                    Number(event.target.value),
                  )
                }
                className="w-full rounded border border-cyan-500/20 bg-neon-elevated px-2 py-1 text-slate-100"
              />
            </label>
          ))}
          {Object.entries(config.targets).map(([key, value]) => (
            <label key={key} className="space-y-1">
              <span className="block capitalize">{key}</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={value}
                onChange={(event) =>
                  updateTarget(
                    key as keyof AnalyticsConfig["targets"],
                    Number(event.target.value),
                  )
                }
                className="w-full rounded border border-cyan-500/20 bg-neon-elevated px-2 py-1 text-slate-100"
              />
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <textarea
            value={jsonDraft}
            onChange={(event) => setJsonDraft(event.target.value)}
            className="h-72 w-full rounded border border-cyan-500/20 bg-[#0b1020] px-3 py-2 font-mono text-xs text-cyan-100"
          />
          {jsonError && <p className="text-xs text-rose-300">{jsonError}</p>}
        </div>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="rounded border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-sm text-cyan-100"
      >
        {saving ? "Saving…" : "Save config"}
      </button>
    </div>
  );
}
