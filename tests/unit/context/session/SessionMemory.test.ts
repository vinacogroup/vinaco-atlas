import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  SessionMemory,
  sessionMemory,
} from "../../../../src/context/session/SessionMemory";

describe("SessionMemory", () => {
  let memory: SessionMemory;

  beforeEach(() => {
    // Clear the singleton instance for each test
    // @ts-ignore - accessing private property for testing
    (sessionMemory as any).sessions.clear();
    memory = sessionMemory;
  });

  describe("getOrCreate", () => {
    it("should create new session state for new sessionId", () => {
      const state = memory.getOrCreate("session1");
      expect(state.sessionId).toBe("session1");
      expect(state.lastQueries).toEqual([]);
      expect(state.focusedNodeIds).toEqual([]);
      expect(state.lastAccessByNodeId).toEqual({});
    });

    it("should return existing session state for existing sessionId", () => {
      const state1 = memory.getOrCreate("session1");
      const state2 = memory.getOrCreate("session1");
      expect(state1).toBe(state2);
    });
  });

  describe("addQuery", () => {
    it("should add query to session history", () => {
      memory.addQuery("session1", "test query");
      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.lastQueries).toEqual(["test query"]);
    });

    it("should respect maxQueries limit", () => {
      // Add more queries than the limit
      for (let i = 0; i < 60; i++) {
        memory.addQuery("session1", `query ${i}`);
      }

      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.lastQueries.length).toBe(50); // Should be limited to 50

      // Should contain the most recent queries
      expect(state.lastQueries[0]).toBe("query 10"); // Oldest kept
      expect(state.lastQueries[49]).toBe("query 59"); // Most recent
    });

    it("should update updatedAt timestamp", () => {
      const oldTime = Date.now() - 10000;
      vi.spyOn(Date, "now").mockReturnValue(oldTime);

      memory.addQuery("session1", "test query");

      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.updatedAt).toBe(oldTime);

      vi.spyOn(Date, "now").mockReturnValue(Date.now());
    });
  });

  describe("addQueriedNode", () => {
    it("should add node to focused nodes and update access time", () => {
      memory.addQueriedNode("session1", "node1");
      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.focusedNodeIds).toContain("node1");
      expect(state.lastAccessByNodeId["node1"]).toBeDefined();
    });

    it("should respect maxFocusedNodes limit", () => {
      // Add more nodes than the limit
      for (let i = 0; i < 210; i++) {
        memory.addQueriedNode("session1", `node${i}`);
      }

      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.focusedNodeIds.length).toBe(200); // Should be limited to 200

      // Should contain the most recently added nodes
      expect(state.focusedNodeIds[0]).toBe("node10"); // Oldest kept
      expect(state.focusedNodeIds[199]).toBe("node209"); // Most recent
    });

    it("should update updatedAt timestamp", () => {
      const oldTime = Date.now() - 10000;
      vi.spyOn(Date, "now").mockReturnValue(oldTime);

      memory.addQueriedNode("session1", "node1");

      // @ts-ignore - accessing private property for testing
      const state = memory.sessions.get("session1")!;
      expect(state.updatedAt).toBe(oldTime);

      vi.spyOn(Date, "now").mockReturnValue(Date.now());
    });
  });

  describe("getRecencyScore", () => {
    it("should return score between 0 and 1 based on recency", () => {
      // Add a node access
      memory.addQueriedNode("session1", "node1");

      // Get the score immediately after access (should be high)
      const score1 = memory.getRecencyScore("session1", "node1");
      expect(score1).toBeCloseTo(1, 4);

      // Test with a node that was never accessed
      const score2 = memory.getRecencyScore("session1", "node2");
      expect(score2).toBe(0);
    });

    it("should return 0 for non-existent session", () => {
      const score = memory.getRecencyScore("nonexistent", "node1");
      expect(score).toBe(0);
    });
  });

  describe("getRelevanceScore", () => {
    it("should return score based on position in focused nodes", () => {
      memory.addQueriedNode("session1", "node1");
      memory.addQueriedNode("session1", "node2");
      memory.addQueriedNode("session1", "node3");

      const score1 = memory.getRelevanceScore("session1", "node1");
      const score2 = memory.getRelevanceScore("session1", "node2");
      const score3 = memory.getRelevanceScore("session1", "node3");

      expect(score3).toBeGreaterThan(score2);
      expect(score2).toBeGreaterThan(score1);
      expect(score3).toBeCloseTo(1, 4);
      expect(score1).toBeCloseTo(0.99, 2);
    });

    it("should return 0 for node not in focused nodes", () => {
      memory.addQueriedNode("session1", "node1");
      const score = memory.getRelevanceScore("session1", "node2");
      expect(score).toBe(0);
    });

    it("should return 0 for empty focused nodes", () => {
      const score = memory.getRelevanceScore("session1", "node1");
      expect(score).toBe(0);
    });
  });

  describe("fingerprint loop guard", () => {
    it("should block repeated fingerprints at threshold", () => {
      expect(memory.shouldBlockFingerprint("session-loop", "fp", 3)).toBe(
        false,
      );
      expect(memory.shouldBlockFingerprint("session-loop", "fp", 3)).toBe(
        false,
      );
      expect(memory.shouldBlockFingerprint("session-loop", "fp", 3)).toBe(true);
    });
  });
});
