import { describe, expect, it } from "vitest";
import { CommercialMetricsService } from "../../../src/analytics/CommercialMetricsService.js";
import {
  AnalyticsEvent,
  LegacyAnalyticsSummary,
} from "../../../src/analytics/types.js";

describe("CommercialMetricsService", () => {
  const service = new CommercialMetricsService();

  it("builds commercial analytics summary with executive metrics, trend, and insights", () => {
    const events: AnalyticsEvent[] = [
      {
        timestamp: "2026-03-24T10:00:00.000Z",
        tool: "impact",
        intent: "DEBUG",
        repoId: "repo-a",
        tokensSaved: 420,
        success: true,
        durationMs: 1200,
      },
      {
        timestamp: "2026-03-24T11:00:00.000Z",
        tool: "query",
        intent: "EXPLORATION",
        repoId: "repo-a",
        tokensSaved: 180,
        success: true,
        durationMs: 2200,
      },
      {
        timestamp: "2026-03-25T09:30:00.000Z",
        tool: "rename",
        intent: "REFACTOR",
        repoId: "repo-a",
        tokensSaved: 90,
        success: false,
        durationMs: 4100,
      },
    ];

    const legacy: LegacyAnalyticsSummary = {
      totalQueries: 3,
      totalTokensSaved: 690,
      daily: [
        { date: "2026-03-24", queries: 2, tokensSaved: 600 },
        { date: "2026-03-25", queries: 1, tokensSaved: 90 },
      ],
      byIntent: {
        DEBUG: 1,
        EXPLORATION: 1,
        REFACTOR: 1,
      },
    };

    const result = service.aggregate({ period: "week", events, legacy });

    expect(result.legacy).toEqual(legacy);
    expect(result.commercial.executive.compositeLeverageScore).toBeGreaterThan(
      0,
    );
    expect(result.commercial.executive.engineeringHoursSaved).toBeGreaterThan(
      0,
    );
    expect(result.commercial.trend.leverage).toHaveLength(2);
    expect(result.commercial.breakdown.byWorkType).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ workType: "debug", queries: 1 }),
        expect.objectContaining({ workType: "exploration", queries: 1 }),
        expect.objectContaining({ workType: "refactor", queries: 1 }),
      ]),
    );
    expect(result.commercial.insights.length).toBeGreaterThan(0);
  });

  it("returns low confidence for empty analytics windows", () => {
    const legacy: LegacyAnalyticsSummary = {
      totalQueries: 0,
      totalTokensSaved: 0,
      daily: [],
      byIntent: {},
    };

    const result = service.aggregate({ period: "week", events: [], legacy });

    expect(result.commercial.executive.compositeLeverageScore).toBe(0);
    expect(result.commercial.meta.confidence).toBe("low");
    expect(
      result.commercial.breakdown.byWorkType.every(
        (item) => item.queries === 0,
      ),
    ).toBe(true);
  });
});
