import { Router } from "express";
import { AnalyticsConfigStore } from "../../analytics/AnalyticsConfigStore.js";

export const analyticsConfigRouter = Router();
const configStore = new AnalyticsConfigStore();

analyticsConfigRouter.get("/", async (_req, res) => {
  try {
    const config = await configStore.getConfig();
    res.json(config);
  } catch (error) {
    console.error("Error fetching analytics config:", error);
    res.status(500).json({ error: "Failed to fetch analytics config" });
  }
});

analyticsConfigRouter.put("/", async (req, res) => {
  try {
    const config = await configStore.updateConfig(req.body ?? {});
    res.json(config);
  } catch (error: any) {
    console.error("Error updating analytics config:", error);
    res
      .status(400)
      .json({ error: error.message || "Failed to update analytics config" });
  }
});
