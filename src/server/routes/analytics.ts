import { Router } from "express";
import { EventLogger } from "../../analytics/EventLogger.js";

export const analyticsRouter = Router();
const eventLogger = new EventLogger();

analyticsRouter.get("/", async (req, res) => {
  try {
    const period = (req.query.period as string) || "week";
    const validPeriods = ["day", "week", "month"];
    const normalizedPeriod = validPeriods.includes(period) ? period : "week";

    const analytics = await eventLogger.aggregate(
      normalizedPeriod as "day" | "week" | "month",
    );

    res.json({
      period: normalizedPeriod,
      ...analytics,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});
