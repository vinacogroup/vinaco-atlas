import { Router } from "express";
import { EventLogger } from "../../analytics/EventLogger.js";
import { CommercialMetricsService } from "../../analytics/CommercialMetricsService.js";
import { AnalyticsPeriod } from "../../analytics/types.js";

export const analyticsRouter = Router();
const eventLogger = new EventLogger();
const commercialMetricsService = new CommercialMetricsService();

analyticsRouter.get("/", async (req, res) => {
  try {
    const period = (req.query.period as string) || "week";
    const validPeriods: AnalyticsPeriod[] = ["day", "week", "month"];
    const normalizedPeriod: AnalyticsPeriod = validPeriods.includes(
      period as AnalyticsPeriod,
    )
      ? (period as AnalyticsPeriod)
      : "week";

    const aggregated = await eventLogger.aggregate(normalizedPeriod);
    const performance =
      await eventLogger.aggregatePerformance(normalizedPeriod);
    const analytics = commercialMetricsService.aggregate({
      period: normalizedPeriod,
      events: aggregated.events,
      legacy: aggregated.legacy,
    });

    res.json({
      period: normalizedPeriod,
      ...analytics.legacy,
      commercial: analytics.commercial,
      performance,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});
