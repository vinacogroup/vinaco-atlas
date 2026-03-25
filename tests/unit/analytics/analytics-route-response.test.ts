import { describe, expect, it } from "vitest";
import { buildAnalyticsResponse } from "../../../src/server/routes/analytics.js";
import {
  CommercialAnalyticsSummary,
  LegacyAnalyticsSummary,
  ToolPerformanceSummary,
} from "../../../src/analytics/types.js";

describe("buildAnalyticsResponse", () => {
  const legacy: LegacyAnalyticsSummary = {
    totalQueries: 12,
    totalTokensSaved: 2400,
    daily: [
      {
        date: "2026-03-25",
        queries: 12,
        tokensSaved: 2400,
      },
    ],
    byIntent: {
      DEBUG: 7,
      EXPLORATION: 5,
    },
  };

  const commercial: CommercialAnalyticsSummary = {
    executive: {
      compositeLeverageScore: 63.2,
      engineeringHoursSaved: 6.1,
      tokenEfficiencyGain: 56.4,
      tasksAccelerated: 41.7,
      debugMttrImprovement: 28.3,
    },
    trend: {
      leverage: [
        {
          date: "2026-03-25",
          compositeLeverageScore: 63.2,
          engineeringHoursSaved: 6.1,
          tokenEfficiencyGain: 56.4,
          debugMttrImprovement: 28.3,
        },
      ],
    },
    breakdown: {
      byWorkType: [
        {
          workType: "debug",
          queries: 7,
          tokensSaved: 1600,
          engineeringHoursSaved: 4.2,
          tokenEfficiencyGain: 61.1,
          tasksAccelerated: 57.1,
          debugMttrImprovement: 35.2,
        },
      ],
    },
    insights: [
      {
        id: "headline-value",
        title: "Composite leverage score at 63.2",
        detail: "6.1 engineering hours saved with 56.4% token efficiency gain.",
        ctaLabel: "Inspect workflow breakdown",
        ctaTarget: "workflow-breakdown",
        severity: "success",
      },
    ],
    meta: {
      confidence: "high",
      confidenceScore: 78.2,
      baseline: "hybrid-self-plus-target",
      sampleSize: 12,
      targetAttainment: "on-track",
    },
  };

  const performance: ToolPerformanceSummary[] = [
    {
      tool: "query",
      totalCalls: 12,
      successRate: 0.91,
      errorRate: 0.09,
      p50LatencyMs: 180,
      p95LatencyMs: 420,
      avgTokensSaved: 120,
      totalTokensSaved: 1440,
      resolvedRate: 0.75,
    },
  ];

  it("keeps legacy top-level fields while adding transition envelope fields", () => {
    const response = buildAnalyticsResponse({
      period: "week",
      legacy,
      commercial,
      performance,
      generatedAt: "2026-03-25T10:20:30.000Z",
    });

    expect(response.period).toBe("week");
    expect(response.totalQueries).toBe(12);
    expect(response.totalTokensSaved).toBe(2400);
    expect(response.daily).toEqual(legacy.daily);
    expect(response.byIntent).toEqual(legacy.byIntent);

    expect(response.legacy).toEqual(legacy);
    expect(response.commercial).toEqual(commercial);
    expect(response.performance).toEqual(performance);

    expect(response.meta).toEqual({
      schemaVersion: "v2-transition",
      generatedAt: "2026-03-25T10:20:30.000Z",
    });
  });

  it("uses deterministic schema version and auto generated timestamp fallback", () => {
    const response = buildAnalyticsResponse({
      period: "day",
      legacy,
      commercial,
      performance: [],
    });

    expect(response.meta.schemaVersion).toBe("v2-transition");
    expect(typeof response.meta.generatedAt).toBe("string");
    expect(Number.isNaN(Date.parse(response.meta.generatedAt))).toBe(false);
    expect(response.performance).toEqual([]);
  });
});
