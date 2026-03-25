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

  useEffect(() => {
    apiService
      .getAnalyticsConfig()
      .then(setConfig)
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
    try {
      const saved = await apiService.updateAnalyticsConfig(config);
      setConfig(saved);
    } catch (error) {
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
      <div>
        <h3 className="text-sm font-semibold text-cyan-200">
          Analytics Config
        </h3>
        <p className="text-xs text-slate-400">
          Tune weights and KPI targets for leverage scoring.
        </p>
      </div>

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
