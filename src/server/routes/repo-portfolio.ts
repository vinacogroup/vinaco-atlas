import { Router } from "express";
import { EventLogger } from "../../analytics/EventLogger.js";
import { CommercialMetricsService } from "../../analytics/CommercialMetricsService.js";
import {
  AnalyticsEvent,
  AnalyticsPeriod,
  RepoPortfolioItem,
} from "../../analytics/types.js";
import { getAppStorageManager } from "../storage-manager-access.js";

export const repoPortfolioRouter = Router();
const eventLogger = new EventLogger();
const commercialMetricsService = new CommercialMetricsService();

repoPortfolioRouter.get("/", async (req, res) => {
  try {
    const period = (req.query.period as string) || "week";
    const validPeriods: AnalyticsPeriod[] = ["day", "week", "month"];
    const normalizedPeriod: AnalyticsPeriod = validPeriods.includes(
      period as AnalyticsPeriod,
    )
      ? (period as AnalyticsPeriod)
      : "week";

    const repoIdFilter =
      typeof req.query.repoId === "string" && req.query.repoId.trim().length > 0
        ? req.query.repoId.trim()
        : undefined;

    const { events } = await eventLogger.aggregate(
      normalizedPeriod,
      repoIdFilter,
    );
    const storageManager = getAppStorageManager(req);
    const repos = await storageManager.listRepos();

    const byRepo = new Map<string, AnalyticsEvent[]>();
    events.forEach((event) => {
      const repoId = event.repoId || "unknown";
      if (!byRepo.has(repoId)) byRepo.set(repoId, []);
      byRepo.get(repoId)!.push(event);
    });

    const result: RepoPortfolioItem[] = Array.from(byRepo.entries()).map(
      ([repoId, repoEvents]) => {
        const totalTokensSaved = repoEvents.reduce(
          (sum, event) => sum + (event.tokensSaved ?? 0),
          0,
        );
        const byIntent: Record<string, number> = {};
        repoEvents.forEach((event) => {
          if (!event.intent) return;
          byIntent[event.intent] = (byIntent[event.intent] || 0) + 1;
        });

        const analytics = commercialMetricsService.aggregate({
          period: normalizedPeriod,
          events: repoEvents,
          legacy: {
            totalQueries: repoEvents.length,
            totalTokensSaved,
            daily: [],
            byIntent,
          },
        });

        const repo = repos.find((item) => item.id === repoId);

        return {
          repoId,
          repoName: repo?.name || repoId,
          queryCount: repoEvents.length,
          tokensSaved: totalTokensSaved,
          compositeLeverageScore:
            analytics.commercial.executive.compositeLeverageScore,
          engineeringHoursSaved:
            analytics.commercial.executive.engineeringHoursSaved,
          confidence: analytics.commercial.meta.confidence,
          targetAttainment: analytics.commercial.meta.targetAttainment,
        };
      },
    );

    result.sort((a, b) => b.compositeLeverageScore - a.compositeLeverageScore);

    res.json({
      period: normalizedPeriod,
      repos: result,
    });
  } catch (error) {
    console.error("Error fetching repo portfolio:", error);
    res.status(500).json({ error: "Failed to fetch repo portfolio" });
  }
});
