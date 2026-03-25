import { Router } from "express";
import { EventLogger } from "../../analytics/EventLogger.js";
import { CommercialMetricsService } from "../../analytics/CommercialMetricsService.js";
import {
  AnalyticsPeriod,
  AnalyticsResponse,
  CommercialAnalyticsSummary,
  LegacyAnalyticsSummary,
  ToolPerformanceSummary,
} from "../../analytics/types.js";

export const analyticsRouter = Router();
const eventLogger = new EventLogger();
const commercialMetricsService = new CommercialMetricsService();

interface BuildAnalyticsResponseInput {
  period: AnalyticsPeriod;
  legacy: LegacyAnalyticsSummary;
  commercial: CommercialAnalyticsSummary;
  performance: ToolPerformanceSummary[];
  generatedAt?: string;
}

export function buildAnalyticsResponse({
  period,
  legacy,
  commercial,
  performance,
  generatedAt = new Date().toISOString(),
}: BuildAnalyticsResponseInput): AnalyticsResponse {
  return {
    period,
    ...legacy,
    legacy,
    commercial,
    performance,
    meta: {
      schemaVersion: "v2-transition",
      generatedAt,
    },
  };
}

analyticsRouter.get("/", async (req, res) => {
  try {
    const period = (req.query.period as string) || "week";
    const validPeriods: AnalyticsPeriod[] = ["day", "week", "month"];
    const normalizedPeriod: AnalyticsPeriod = validPeriods.includes(
      period as AnalyticsPeriod,
    )
      ? (period as AnalyticsPeriod)
      : "week";

    const repoId =
      typeof req.query.repoId === "string" && req.query.repoId.trim().length > 0
        ? req.query.repoId.trim()
        : undefined;

    const aggregated = await eventLogger.aggregate(normalizedPeriod, repoId);
    const performance = await eventLogger.aggregatePerformance(
      normalizedPeriod,
      repoId,
    );
    const analytics = commercialMetricsService.aggregate({
      period: normalizedPeriod,
      events: aggregated.events,
      legacy: aggregated.legacy,
    });

    res.json(
      buildAnalyticsResponse({
        period: normalizedPeriod,
        legacy: analytics.legacy,
        commercial: analytics.commercial,
        performance,
      }),
    );
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});
