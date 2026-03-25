import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import {
  AnalyticsEvent,
  AnalyticsPeriod,
  LegacyAnalyticsSummary,
  ToolPerformanceSummary,
} from "./types.js";
import { markMCPClientSeen } from "../mcp/presence.js";

interface AggregateResult {
  legacy: LegacyAnalyticsSummary;
  events: AnalyticsEvent[];
}

export class EventLogger {
  private logPath: string;
  private initialized = false;

  constructor(logFileName: string = "analytics.log") {
    const homeDir = os.homedir();
    this.logPath = path.join(homeDir, ".code-atlas", logFileName);
  }

  async initialize() {
    if (this.initialized) return;

    try {
      await fs.mkdir(path.dirname(this.logPath), { recursive: true });

      try {
        await fs.access(this.logPath);
      } catch {
        await fs.writeFile(this.logPath, "");
      }

      this.initialized = true;
    } catch (error) {
      console.error("Failed to initialize EventLogger:", error);
      throw error;
    }
  }

  async log(event: Omit<AnalyticsEvent, "timestamp">) {
    if (!this.initialized) {
      await this.initialize();
    }

    const normalizedSessionId =
      typeof event.sessionId === "string" && event.sessionId.trim().length > 0
        ? event.sessionId.trim()
        : "system";
    const normalizedRepoId =
      typeof event.repoId === "string" && event.repoId.trim().length > 0
        ? event.repoId.trim()
        : "global";

    const logEntry: AnalyticsEvent = {
      ...event,
      sessionId: normalizedSessionId,
      repoId: normalizedRepoId,
      requestId:
        event.requestId ||
        event.taskId ||
        `${event.tool}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      phase: event.phase ?? (event.success ? "success" : "error"),
      source: event.source ?? "mcp",
      runtime: event.runtime ?? {
        pid: process.pid,
        host: os.hostname(),
      },
      timestamp: new Date().toISOString(),
    };

    try {
      await fs.appendFile(this.logPath, JSON.stringify(logEntry) + "\n");
      const presenceClientId = logEntry.sessionId || logEntry.taskId;
      if (presenceClientId) {
        await markMCPClientSeen(presenceClientId);
      }
    } catch (error) {
      console.error("Failed to log analytics event:", error);
    }
  }

  async aggregate(
    period: AnalyticsPeriod = "week",
    repoId?: string,
  ): Promise<AggregateResult> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const content = await fs.readFile(this.logPath, "utf-8");
      const lines = content
        .trim()
        .split("\n")
        .filter((line) => line.trim() !== "");

      if (lines.length === 0) {
        return {
          legacy: {
            totalQueries: 0,
            totalTokensSaved: 0,
            daily: [],
            byIntent: {},
          },
          events: [],
        };
      }

      const events: AnalyticsEvent[] = lines
        .map((line) => {
          try {
            return JSON.parse(line) as AnalyticsEvent;
          } catch {
            return null;
          }
        })
        .filter((event): event is AnalyticsEvent => event !== null);

      const cutoffDate = new Date();
      switch (period) {
        case "day":
          cutoffDate.setDate(cutoffDate.getDate() - 1);
          break;
        case "week":
          cutoffDate.setDate(cutoffDate.getDate() - 7);
          break;
        case "month":
          cutoffDate.setDate(cutoffDate.getDate() - 30);
          break;
      }

      const filteredEvents = events.filter((event) => {
        const eventDate = new Date(event.timestamp);
        if (eventDate < cutoffDate) {
          return false;
        }

        if (!repoId) {
          return true;
        }

        return event.repoId === repoId;
      });

      const totalQueries = filteredEvents.length;
      const totalTokensSaved = filteredEvents
        .filter((event) => event.tokensSaved !== undefined)
        .reduce((sum, event) => sum + (event.tokensSaved || 0), 0);

      const dailyMap = new Map<
        string,
        { queries: number; tokensSaved: number }
      >();

      filteredEvents.forEach((event) => {
        const dateStr = new Date(event.timestamp).toISOString().split("T")[0];

        if (!dailyMap.has(dateStr)) {
          dailyMap.set(dateStr, { queries: 0, tokensSaved: 0 });
        }

        const daily = dailyMap.get(dateStr)!;
        daily.queries += 1;
        daily.tokensSaved += event.tokensSaved || 0;
      });

      const daily = Array.from(dailyMap.entries())
        .map(([date, data]) => ({
          date,
          queries: data.queries,
          tokensSaved: data.tokensSaved,
        }))
        .sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
        );

      const byIntent: Record<string, number> = {};
      filteredEvents.forEach((event) => {
        if (event.intent) {
          byIntent[event.intent] = (byIntent[event.intent] || 0) + 1;
        }
      });

      return {
        legacy: {
          totalQueries,
          totalTokensSaved,
          daily,
          byIntent,
        },
        events: filteredEvents,
      };
    } catch (error) {
      console.error("Failed to aggregate analytics:", error);
      return {
        legacy: {
          totalQueries: 0,
          totalTokensSaved: 0,
          daily: [],
          byIntent: {},
        },
        events: [],
      };
    }
  }

  async aggregatePerformance(
    period: AnalyticsPeriod = "week",
    repoId?: string,
  ): Promise<ToolPerformanceSummary[]> {
    const aggregated = await this.aggregate(period, repoId);
    const byTool = new Map<string, AnalyticsEvent[]>();

    for (const event of aggregated.events) {
      const bucket = byTool.get(event.tool) || [];
      bucket.push(event);
      byTool.set(event.tool, bucket);
    }

    return Array.from(byTool.entries())
      .map(([tool, events]) => {
        const totalCalls = events.length;
        const successCount = events.filter((event) => event.success).length;
        const resolvedCount = events.filter(
          (event) => event.endState === "resolved",
        ).length;
        const durations = events
          .map((event) => Number(event.durationMs || 0))
          .filter((value) => value > 0)
          .sort((a, b) => a - b);
        const totalTokensSaved = events.reduce(
          (sum, event) => sum + (event.tokensSaved || 0),
          0,
        );

        return {
          tool,
          totalCalls,
          successRate:
            totalCalls > 0 ? Number((successCount / totalCalls).toFixed(4)) : 0,
          errorRate:
            totalCalls > 0
              ? Number(((totalCalls - successCount) / totalCalls).toFixed(4))
              : 0,
          p50LatencyMs: percentile(durations, 0.5),
          p95LatencyMs: percentile(durations, 0.95),
          avgTokensSaved:
            totalCalls > 0
              ? Number((totalTokensSaved / totalCalls).toFixed(2))
              : 0,
          totalTokensSaved,
          resolvedRate:
            totalCalls > 0
              ? Number((resolvedCount / totalCalls).toFixed(4))
              : 0,
        } satisfies ToolPerformanceSummary;
      })
      .sort((a, b) => b.totalCalls - a.totalCalls);
  }

  async readRecentEvents(limit = 200): Promise<AnalyticsEvent[]> {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const content = await fs.readFile(this.logPath, "utf-8");
      const lines = content
        .trim()
        .split("\n")
        .filter((line) => line.trim() !== "");

      if (lines.length === 0) {
        return [];
      }

      const events: AnalyticsEvent[] = lines
        .map((line) => {
          try {
            return JSON.parse(line) as AnalyticsEvent;
          } catch {
            return null;
          }
        })
        .filter((event): event is AnalyticsEvent => event !== null);

      const safeLimit = Math.max(1, Math.min(limit, 1000));
      return events.slice(-safeLimit);
    } catch (error) {
      console.error("Failed to read recent analytics events:", error);
      return [];
    }
  }

  async clearOldLogs(daysToKeep: number = 30) {
    if (!this.initialized) {
      await this.initialize();
    }

    try {
      const content = await fs.readFile(this.logPath, "utf-8");
      const lines = content
        .trim()
        .split("\n")
        .filter((line) => line.trim() !== "");

      if (lines.length === 0) return;

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const events: AnalyticsEvent[] = lines
        .map((line) => {
          try {
            return JSON.parse(line) as AnalyticsEvent;
          } catch {
            return null;
          }
        })
        .filter((event): event is AnalyticsEvent => event !== null);

      const recentEvents = events.filter((event) => {
        const eventDate = new Date(event.timestamp);
        return eventDate >= cutoffDate;
      });

      const recentLines = recentEvents.map((event) => JSON.stringify(event));
      await fs.writeFile(
        this.logPath,
        recentLines.join("\n") + (recentEvents.length > 0 ? "\n" : ""),
      );
    } catch (error) {
      console.error("Failed to clear old logs:", error);
    }
  }
}

function percentile(values: number[], ratio: number): number {
  if (values.length === 0) return 0;
  const index = Math.min(
    values.length - 1,
    Math.max(0, Math.floor(ratio * (values.length - 1))),
  );
  return values[index];
}
