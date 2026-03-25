import { EventEmitter } from "events";
import { MCPRequestLogEntry } from "./types.js";

const MAX_LOG_BUFFER_SIZE = 200;

class RealtimeLogBus {
  private emitter = new EventEmitter();
  private logs: MCPRequestLogEntry[] = [];
  private hydrated = false;

  constructor() {
    this.emitter.setMaxListeners(100);
  }

  publish(entry: MCPRequestLogEntry) {
    this.logs.unshift(entry);
    if (this.logs.length > MAX_LOG_BUFFER_SIZE) {
      this.logs = this.logs.slice(0, MAX_LOG_BUFFER_SIZE);
    }

    this.emitter.emit("log", entry);
  }

  subscribe(listener: (entry: MCPRequestLogEntry) => void): () => void {
    this.emitter.on("log", listener);
    return () => {
      this.emitter.off("log", listener);
    };
  }

  getRecent(limit = 50): MCPRequestLogEntry[] {
    const safeLimit = Math.min(Math.max(limit, 1), MAX_LOG_BUFFER_SIZE);
    return this.logs.slice(0, safeLimit);
  }

  setHydrated() {
    this.hydrated = true;
  }

  isHydrated(): boolean {
    return this.hydrated;
  }

  hydrate(entries: MCPRequestLogEntry[]) {
    if (this.hydrated || entries.length === 0) {
      this.hydrated = true;
      return;
    }

    const deduped = new Map<string, MCPRequestLogEntry>();
    entries.forEach((entry) => {
      const key = `${entry.requestId}-${entry.status}-${entry.timestamp}`;
      deduped.set(key, entry);
    });

    const ordered = Array.from(deduped.values()).sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    this.logs = ordered.slice(0, MAX_LOG_BUFFER_SIZE);
    this.hydrated = true;
  }

  clear() {
    this.logs = [];
    this.hydrated = false;
  }
}

export const realtimeLogBus = new RealtimeLogBus();
