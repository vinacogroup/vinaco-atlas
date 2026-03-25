import { describe, expect, it, vi } from "vitest";
import { CentralityCalculator } from "../../../../src/context/ranking/CentralityCalculator.js";

describe("CentralityCalculator", () => {
  it("computes normalized degree centrality from incoming and outgoing counts", async () => {
    const storage = {
      query: vi
        .fn()
        .mockResolvedValueOnce({ rows: [{ degree: 8 }] })
        .mockResolvedValueOnce({ rows: [{ degree: 4 }] }),
    };

    const calculator = new CentralityCalculator(storage as any);
    const score = await calculator.computeDegreeCentrality("node-1");

    expect(score).toBe(0.6);
    expect(storage.query).toHaveBeenCalledTimes(2);
  });

  it("returns 0 when storage query fails", async () => {
    const storage = {
      query: vi.fn().mockRejectedValue(new Error("db fail")),
    };

    const calculator = new CentralityCalculator(storage as any);
    const score = await calculator.computeDegreeCentrality("node-2");

    expect(score).toBe(0);
  });
});
