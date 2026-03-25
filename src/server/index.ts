import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { reposRouter } from "./routes/repos.js";
import { graphRouter } from "./routes/graph.js";
import { queryRouter } from "./routes/query.js";
import { analyticsRouter } from "./routes/analytics.js";
import { analyticsConfigRouter } from "./routes/analytics-config.js";
import { repoPortfolioRouter } from "./routes/repo-portfolio.js";
import { realtimeLogsRouter } from "./routes/realtime-logs.js";
import { initRealtimeLogsWebSocket } from "./ws/realtime-logs-ws.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Global storage manager to allow cleanup on shutdown
let storageManagerInstance: any = null;

export async function createApp(
  options: { serveStatic?: boolean; webDistPath?: string } = {},
) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Initialize storage manager globally for cleanup
  if (!storageManagerInstance) {
    const { StorageManager } =
      await import("../graph/storage/StorageManager.js");
    storageManagerInstance = new StorageManager("~/.code-atlas/registry.json");
  }

  app.locals.storageManager = storageManagerInstance;

  app.use("/api/repos", reposRouter);
  app.use("/api/graph", graphRouter);
  app.use("/api/query", queryRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/analytics-config", analyticsConfigRouter);
  app.use("/api/repo-portfolio", repoPortfolioRouter);
  app.use("/api/realtime-logs", realtimeLogsRouter);

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  if (options.serveStatic && options.webDistPath) {
    const staticPath = options.webDistPath;
    app.use(express.static(staticPath));
    app.get("/{*path}", (req, res) => {
      res.sendFile(path.join(staticPath, "index.html"));
    });
  }

  return app;
}

// Graceful shutdown handler
async function handleShutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);

  if (storageManagerInstance) {
    try {
      await storageManagerInstance.closeAll();
      console.log("Closed storage manager connections");
    } catch (error) {
      console.error("Error closing storage manager:", error);
    }
  }

  process.exit(0);
}

process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("SIGINT", () => handleShutdown("SIGINT"));

async function startServer() {
  try {
    const PORT = process.env.PORT || 3000;
    const rootDir = path.resolve(__dirname, "../..");
    const webDistPath = path.join(rootDir, "web/dist");
    const app = await createApp({
      serveStatic: process.env.SERVE_STATIC === "true",
      webDistPath: webDistPath,
    });

    const server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    initRealtimeLogsWebSocket(server);

    server.on("error", (err) => {
      console.error("Server error:", err);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer();
}
