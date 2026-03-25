import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import {
  AnalyticsEvent,
  AnalyticsPeriod,
  LegacyAnalyticsSummary,
} from "./types.js";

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

    const logEntry: AnalyticsEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };

    try {
      await fs.appendFile(this.logPath, JSON.stringify(logEntry) + "\n");
    } catch (error) {
      console.error("Failed to log analytics event:", error);
    }
  }

  async aggregate(period: AnalyticsPeriod = "week"): Promise<AggregateResult> {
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
        return eventDate >= cutoffDate;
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
