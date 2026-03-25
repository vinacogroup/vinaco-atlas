import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export interface SessionState {
  sessionId: string;
  lastQueries: string[];
  focusedNodeIds: string[];
  lastAccessByNodeId: Record<string, number>;
  fingerprintHistory: string[];
  updatedAt: number;
}

export class SessionMemory {
  private sessions = new Map<string, SessionState>();
  private maxQueries = 50;
  private maxFocusedNodes = 200;
  private maxFingerprints = 60;
  private storePath: string;
  private loaded = false;
  private persistenceEnabled = process.env.NODE_ENV !== "test";

  constructor(storeFileName = "session-memory.json") {
    this.storePath = path.join(os.homedir(), ".code-atlas", storeFileName);
  }

  private ensureLoaded() {
    if (this.loaded) return;

    if (!this.persistenceEnabled) {
      this.loaded = true;
      return;
    }

    try {
      const content = fs.readFileSync(this.storePath, "utf8");
      const parsed = JSON.parse(content) as Record<string, SessionState>;
      Object.values(parsed).forEach((session) => {
        this.sessions.set(session.sessionId, session);
      });
    } catch {}

    this.loaded = true;
  }

  private persist() {
    if (!this.persistenceEnabled) return;

    try {
      fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
      const payload: Record<string, SessionState> = {};
      this.sessions.forEach((session, key) => {
        payload[key] = session;
      });
      fs.writeFileSync(this.storePath, JSON.stringify(payload, null, 2));
    } catch {}
  }

  getOrCreate(sessionId: string): SessionState {
    this.ensureLoaded();

    const existing = this.sessions.get(sessionId);
    if (existing) return existing;

    const created: SessionState = {
      sessionId,
      lastQueries: [],
      focusedNodeIds: [],
      lastAccessByNodeId: {},
      fingerprintHistory: [],
      updatedAt: Date.now(),
    };
    this.sessions.set(sessionId, created);
    this.persist();
    return created;
  }

  addQuery(sessionId: string, query: string): void {
    const state = this.getOrCreate(sessionId);
    state.lastQueries.push(query);
    if (state.lastQueries.length > this.maxQueries) {
      state.lastQueries = state.lastQueries.slice(-this.maxQueries);
    }
    state.updatedAt = Date.now();
    this.persist();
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
    this.persist();
  }

  addFingerprint(sessionId: string, fingerprint: string): number {
    const state = this.getOrCreate(sessionId);
    state.fingerprintHistory.push(fingerprint);
    if (state.fingerprintHistory.length > this.maxFingerprints) {
      state.fingerprintHistory = state.fingerprintHistory.slice(
        -this.maxFingerprints,
      );
    }
    state.updatedAt = Date.now();
    this.persist();

    return state.fingerprintHistory.filter((entry) => entry === fingerprint)
      .length;
  }

  shouldBlockFingerprint(
    sessionId: string,
    fingerprint: string,
    threshold = 3,
  ): boolean {
    const occurrences = this.addFingerprint(sessionId, fingerprint);
    return occurrences >= threshold;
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
