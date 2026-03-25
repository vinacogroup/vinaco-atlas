import {
  AnalyticsEvent,
  AnalyticsConfidenceLevel,
  AnalyticsPeriod,
  CommercialAnalyticsSummary,
  CommercialInsight,
  LeverageTrendPoint,
  LegacyAnalyticsSummary,
  WorkTypeBreakdown,
} from "./types.js";

const WORK_TYPE_ORDER = [
  "debug",
  "refactor",
  "exploration",
  "feature",
  "unknown",
] as const;

type WorkType = (typeof WORK_TYPE_ORDER)[number];

const PERIOD_DAY_COUNT: Record<AnalyticsPeriod, number> = {
  day: 1,
  week: 7,
  month: 30,
};

interface AggregateInput {
  period: AnalyticsPeriod;
  events: AnalyticsEvent[];
  legacy: LegacyAnalyticsSummary;
}

interface AggregateOutput {
  legacy: LegacyAnalyticsSummary;
  commercial: CommercialAnalyticsSummary;
}

export class CommercialMetricsService {
  aggregate({ period, events, legacy }: AggregateInput): AggregateOutput {
    const workTypeBuckets = WORK_TYPE_ORDER.map((workType) =>
      this.buildWorkTypeBreakdown(workType, events),
    );
    const leverageTrend = legacy.daily.map((day) =>
      this.buildTrendPoint(day.date, day.queries, day.tokensSaved),
    );

    const totalQueries = legacy.totalQueries;
    const totalTokensSaved = legacy.totalTokensSaved;
    const successfulEvents = events.filter((event) => event.success);
    const debugEvents = events.filter(
      (event) => this.getWorkType(event) === "debug",
    );
    const periodDays = PERIOD_DAY_COUNT[period];
    const engineeringHoursSaved = this.round(
      totalTokensSaved / 8000 + successfulEvents.length * 0.12,
      1,
    );
    const tokenEfficiencyGain = this.computeTokenEfficiencyGain(
      totalTokensSaved,
      totalQueries,
    );
    const tasksAccelerated = this.computeTasksAccelerated(
      successfulEvents,
      totalQueries,
    );
    const debugMttrImprovement = this.computeDebugMttrImprovement(debugEvents);
    const confidenceScore = this.computeConfidenceScore(
      totalQueries,
      totalTokensSaved,
    );
    const confidence = this.getConfidenceLevel(confidenceScore);
    const compositeLeverageScore = this.computeCompositeLeverageScore({
      engineeringHoursSaved,
      tokenEfficiencyGain,
      tasksAccelerated,
      debugMttrImprovement,
      confidenceScore,
      periodDays,
    });

    const commercial: CommercialAnalyticsSummary = {
      executive: {
        compositeLeverageScore,
        engineeringHoursSaved,
        tokenEfficiencyGain,
        tasksAccelerated,
        debugMttrImprovement,
      },
      trend: {
        leverage: leverageTrend,
      },
      breakdown: {
        byWorkType: workTypeBuckets,
      },
      insights: this.buildInsights({
        compositeLeverageScore,
        engineeringHoursSaved,
        tokenEfficiencyGain,
        tasksAccelerated,
        debugMttrImprovement,
        workTypeBuckets,
        confidence,
      }),
      meta: {
        confidence,
        confidenceScore,
        baseline: "hybrid-self-plus-target",
        sampleSize: totalQueries,
        targetAttainment: this.getTargetAttainment(compositeLeverageScore),
      },
    };

    return {
      legacy,
      commercial,
    };
  }

  private buildTrendPoint(
    date: string,
    queries: number,
    tokensSaved: number,
  ): LeverageTrendPoint {
    const engineeringHoursSaved = this.round(
      tokensSaved / 8000 + queries * 0.12,
      1,
    );
    const tokenEfficiencyGain = this.computeTokenEfficiencyGain(
      tokensSaved,
      queries,
    );
    const debugMttrImprovement = this.round(
      Math.min(queries * 3.2 + tokensSaved / 250, 55),
      1,
    );
    const confidenceScore = this.computeConfidenceScore(queries, tokensSaved);
    const compositeLeverageScore = this.computeCompositeLeverageScore({
      engineeringHoursSaved,
      tokenEfficiencyGain,
      tasksAccelerated: this.round(Math.min(queries * 5.5, 100), 1),
      debugMttrImprovement,
      confidenceScore,
      periodDays: 1,
    });

    return {
      date,
      compositeLeverageScore,
      engineeringHoursSaved,
      tokenEfficiencyGain,
      debugMttrImprovement,
    };
  }

  private buildWorkTypeBreakdown(
    workType: WorkType,
    events: AnalyticsEvent[],
  ): WorkTypeBreakdown {
    const bucket = events.filter(
      (event) => this.getWorkType(event) === workType,
    );
    const queries = bucket.length;
    const tokensSaved = bucket.reduce(
      (sum, event) => sum + (event.tokensSaved ?? 0),
      0,
    );
    const successfulCount = bucket.filter((event) => event.success).length;

    return {
      workType,
      queries,
      tokensSaved,
      engineeringHoursSaved: this.round(
        tokensSaved / 8000 + successfulCount * 0.12,
        1,
      ),
      tokenEfficiencyGain: this.computeTokenEfficiencyGain(
        tokensSaved,
        queries,
      ),
      tasksAccelerated: this.computeTasksAccelerated(
        bucket.filter((event) => event.success),
        queries,
      ),
      debugMttrImprovement:
        workType === "debug"
          ? this.computeDebugMttrImprovement(bucket)
          : this.round(Math.min(tokensSaved / 100, 30), 1),
    };
  }

  private buildInsights(params: {
    compositeLeverageScore: number;
    engineeringHoursSaved: number;
    tokenEfficiencyGain: number;
    tasksAccelerated: number;
    debugMttrImprovement: number;
    workTypeBuckets: WorkTypeBreakdown[];
    confidence: AnalyticsConfidenceLevel;
  }): CommercialInsight[] {
    const dominantBucket = [...params.workTypeBuckets].sort(
      (a, b) => b.engineeringHoursSaved - a.engineeringHoursSaved,
    )[0];
    const weakestBucket = [...params.workTypeBuckets]
      .filter((bucket) => bucket.queries > 0)
      .sort((a, b) => a.tokenEfficiencyGain - b.tokenEfficiencyGain)[0];

    const insights: CommercialInsight[] = [
      {
        id: "headline-value",
        title: `Composite leverage score at ${params.compositeLeverageScore}`,
        detail: `${params.engineeringHoursSaved} engineering hours saved with ${params.tokenEfficiencyGain}% token efficiency gain in the selected period.`,
        ctaLabel: "Inspect workflow breakdown",
        ctaTarget: "workflow-breakdown",
        severity: params.compositeLeverageScore >= 60 ? "success" : "info",
      },
    ];

    if (dominantBucket && dominantBucket.queries > 0) {
      insights.push({
        id: "dominant-workflow",
        title: `${capitalize(dominantBucket.workType)} is driving the most leverage`,
        detail: `${capitalize(dominantBucket.workType)} contributes ${dominantBucket.engineeringHoursSaved} saved hours across ${dominantBucket.queries} runs.`,
        ctaLabel: "Open workflow breakdown",
        ctaTarget: "workflow-breakdown",
        severity: dominantBucket.workType === "debug" ? "success" : "info",
      });
    }

    if (weakestBucket && weakestBucket.tokenEfficiencyGain < 40) {
      insights.push({
        id: "weakest-workflow",
        title: `${capitalize(weakestBucket.workType)} is below token target`,
        detail: `${capitalize(weakestBucket.workType)} token efficiency is ${weakestBucket.tokenEfficiencyGain}%, leaving room for prompt/config tuning.`,
        ctaLabel: "Tune config",
        ctaTarget: "config",
        severity: "warning",
      });
    }

    if (params.confidence === "low") {
      insights.push({
        id: "confidence-low",
        title: "Confidence is low due to limited analytics volume",
        detail:
          "Instrument more sessions or wait for more runs before treating the score as stable.",
        ctaLabel: "Open repo portfolio",
        ctaTarget: "repo-portfolio",
        severity: "warning",
      });
    } else if (params.debugMttrImprovement > 25) {
      insights.push({
        id: "debug-hero",
        title: "Debug workflow shows strong ROI",
        detail: `Estimated debug MTTR improvement is ${params.debugMttrImprovement}%, reinforcing debug as the hero workflow.`,
        ctaLabel: "Open repo portfolio",
        ctaTarget: "repo-portfolio",
        severity: "success",
      });
    }

    return insights.slice(0, 4);
  }

  private computeCompositeLeverageScore(params: {
    engineeringHoursSaved: number;
    tokenEfficiencyGain: number;
    tasksAccelerated: number;
    debugMttrImprovement: number;
    confidenceScore: number;
    periodDays: number;
  }): number {
    const normalizedTimeLeverage = Math.min(
      (params.engineeringHoursSaved / Math.max(params.periodDays, 1)) * 12,
      100,
    );
    const reliabilityConfidence = Math.min(
      params.confidenceScore + params.debugMttrImprovement * 0.35,
      100,
    );

    return this.round(
      normalizedTimeLeverage * 0.4 +
        params.tokenEfficiencyGain * 0.3 +
        params.tasksAccelerated * 0.2 +
        reliabilityConfidence * 0.1,
      1,
    );
  }

  private computeTokenEfficiencyGain(
    tokensSaved: number,
    totalQueries: number,
  ): number {
    if (tokensSaved <= 0 || totalQueries <= 0) return 0;

    const baselineTokens = totalQueries * 180;
    return this.round(Math.min((tokensSaved / baselineTokens) * 100, 100), 1);
  }

  private computeTasksAccelerated(
    successfulEvents: AnalyticsEvent[],
    totalQueries: number,
  ): number {
    if (totalQueries <= 0) return 0;

    const acceleratedCount = successfulEvents.filter(
      (event) => (event.durationMs ?? 0) > 0 && (event.durationMs ?? 0) < 2500,
    ).length;
    return this.round(
      Math.min((acceleratedCount / totalQueries) * 100, 100),
      1,
    );
  }

  private computeDebugMttrImprovement(events: AnalyticsEvent[]): number {
    if (events.length === 0) return 0;

    const avgDurationMs =
      events.reduce((sum, event) => sum + (event.durationMs ?? 0), 0) /
      events.length;
    const normalizedDuration =
      avgDurationMs > 0 ? Math.min(3500 / avgDurationMs, 1.4) : 0.8;
    const tokenBoost = Math.min(
      events.reduce((sum, event) => sum + (event.tokensSaved ?? 0), 0) / 500,
      20,
    );

    return this.round(Math.min(normalizedDuration * 30 + tokenBoost, 60), 1);
  }

  private computeConfidenceScore(
    totalQueries: number,
    totalTokensSaved: number,
  ): number {
    const queryScore = Math.min(totalQueries * 8, 70);
    const tokenScore = Math.min(totalTokensSaved / 150, 30);
    return this.round(Math.min(queryScore + tokenScore, 100), 1);
  }

  private getConfidenceLevel(score: number): AnalyticsConfidenceLevel {
    if (score >= 70) return "high";
    if (score >= 40) return "medium";
    return "low";
  }

  private getTargetAttainment(score: number): "behind" | "on-track" | "ahead" {
    if (score >= 70) return "ahead";
    if (score >= 45) return "on-track";
    return "behind";
  }

  private getWorkType(event: AnalyticsEvent): WorkType {
    const tool = event.tool.toLowerCase();
    const intent = event.intent?.toUpperCase();

    if (intent?.includes("DEBUG") || tool === "impact") return "debug";
    if (intent?.includes("REFACTOR") || tool === "rename") return "refactor";
    if (
      intent?.includes("FEATURE") ||
      tool === "detect_changes" ||
      tool === "cypher"
    ) {
      return "feature";
    }
    if (
      intent?.includes("EXPLORATION") ||
      tool === "query" ||
      tool === "context" ||
      tool === "auto_context" ||
      tool === "list_repos"
    ) {
      return "exploration";
    }

    return "unknown";
  }

  private round(value: number, precision = 1): number {
    const factor = 10 ** precision;
    return Math.round(value * factor) / factor;
  }
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
