export interface SessionState {
  sessionId: string;
  lastQueries: string[];
  focusedNodeIds: string[];
  lastAccessByNodeId: Record<string, number>;
  updatedAt: number;
}

export class SessionMemory {
  private sessions = new Map<string, SessionState>();
  private maxQueries = 50;
  private maxFocusedNodes = 200;

  getOrCreate(sessionId: string): SessionState {
    const existing = this.sessions.get(sessionId);
    if (existing) return existing;

    const created: SessionState = {
      sessionId,
      lastQueries: [],
      focusedNodeIds: [],
      lastAccessByNodeId: {},
      updatedAt: Date.now(),
    };
    this.sessions.set(sessionId, created);
    return created;
  }

  addQuery(sessionId: string, query: string): void {
    const state = this.getOrCreate(sessionId);
    state.lastQueries.push(query);
    if (state.lastQueries.length > this.maxQueries) {
      state.lastQueries = state.lastQueries.slice(-this.maxQueries);
    }
    state.updatedAt = Date.now();
  }

  addQueriedNode(sessionId: string, nodeId: string): void {
    const state = this.getOrCreate(sessionId);
    state.lastAccessByNodeId[nodeId] = Date.now();

    if (!state.focusedNodeIds.includes(nodeId)) {
      state.focusedNodeIds.push(nodeId);
      if (state.focusedNodeIds.length > this.maxFocusedNodes) {
        state.focusedNodeIds = state.focusedNodeIds.slice(
          -this.maxFocusedNodes,
        );
      }
    }

    state.updatedAt = Date.now();
  }

  getRecencyScore(sessionId: string, nodeId: string): number {
    const state = this.getOrCreate(sessionId);
    const ts = state.lastAccessByNodeId[nodeId];
    if (!ts) return 0;

    const ageMs = Date.now() - ts;
    const oneHour = 60 * 60 * 1000;
    const score = Math.max(0, 1 - ageMs / oneHour);
    return Number(score.toFixed(4));
  }

  getRelevanceScore(sessionId: string, nodeId: string): number {
    const state = this.getOrCreate(sessionId);
    if (!state.focusedNodeIds.length) return 0;

    const idx = state.focusedNodeIds.lastIndexOf(nodeId);
    if (idx < 0) return 0;

    const distanceFromEnd = state.focusedNodeIds.length - 1 - idx;
    const score = Math.max(0, 1 - distanceFromEnd / this.maxFocusedNodes);
    return Number(score.toFixed(4));
  }
}

export const sessionMemory = new SessionMemory();
