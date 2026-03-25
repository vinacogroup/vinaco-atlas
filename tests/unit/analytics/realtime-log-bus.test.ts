import { beforeEach, describe, expect, it } from "vitest";
import { realtimeLogBus } from "../../../src/analytics/RealtimeLogBus.js";

describe("RealtimeLogBus", () => {
  beforeEach(() => {
    realtimeLogBus.clear();
  });

  it("stores latest logs first and respects requested limits", () => {
    realtimeLogBus.publish({
      timestamp: "2026-03-25T00:00:00.000Z",
      requestId: "r1",
      tool: "query",
      status: "received",
    });

    realtimeLogBus.publish({
      timestamp: "2026-03-25T00:00:01.000Z",
      requestId: "r2",
      tool: "impact",
      status: "success",
      durationMs: 120,
    });

    const recent = realtimeLogBus.getRecent(2);
    expect(recent[0].requestId).toBe("r2");
    expect(recent[1].requestId).toBe("r1");
    expect(recent).toHaveLength(2);
  });

  it("notifies subscribers on publish", () => {
    const received: string[] = [];
    const unsubscribe = realtimeLogBus.subscribe((entry) => {
      received.push(entry.requestId);
    });

    realtimeLogBus.publish({
      timestamp: "2026-03-25T00:00:02.000Z",
      requestId: "r3",
      tool: "auto_context",
      status: "error",
      errorMessage: "boom",
    });

    unsubscribe();
    expect(received).toContain("r3");
  });

  it("hydrates only once and keeps latest timestamps first", () => {
    realtimeLogBus.hydrate([
      {
        timestamp: "2026-03-25T00:00:00.000Z",
        requestId: "h1",
        tool: "query",
        status: "success",
      },
      {
        timestamp: "2026-03-25T00:00:01.000Z",
        requestId: "h2",
        tool: "impact",
        status: "error",
      },
    ]);

    expect(realtimeLogBus.isHydrated()).toBe(true);
    const firstHydrate = realtimeLogBus.getRecent(2);
    expect(firstHydrate[0].requestId).toBe("h2");
    expect(firstHydrate[1].requestId).toBe("h1");

    realtimeLogBus.hydrate([
      {
        timestamp: "2026-03-25T00:00:02.000Z",
        requestId: "h3",
        tool: "context",
        status: "success",
      },
    ]);

    const secondHydrate = realtimeLogBus.getRecent(3);
    expect(secondHydrate.some((entry) => entry.requestId === "h3")).toBe(false);
  });
});
