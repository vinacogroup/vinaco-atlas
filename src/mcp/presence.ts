import * as fs from "fs/promises";
import * as os from "os";
import * as path from "path";

export interface MCPClientHeartbeatRecord {
  clientId: string;
  lastSeenAt: string;
}

const MCP_PRESENCE_FILE_NAME = "mcp-presence.json";
const MCP_PRESENCE_TTL_MS = 45_000;

function getPresenceFilePath(): string {
  return path.join(os.homedir(), ".code-atlas", MCP_PRESENCE_FILE_NAME);
}

async function ensurePresenceFile(filePath: string) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, "[]", "utf8");
  }
}

async function readPresenceRecords(
  filePath: string,
): Promise<MCPClientHeartbeatRecord[]> {
  try {
    const content = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(content) as MCPClientHeartbeatRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writePresenceRecords(
  filePath: string,
  records: MCPClientHeartbeatRecord[],
) {
  await fs.writeFile(filePath, JSON.stringify(records, null, 2), "utf8");
}

function pruneExpired(
  records: MCPClientHeartbeatRecord[],
  nowMs: number,
): MCPClientHeartbeatRecord[] {
  return records.filter((record) => {
    const seenMs = Date.parse(record.lastSeenAt);
    if (Number.isNaN(seenMs)) {
      return false;
    }
    return nowMs - seenMs <= MCP_PRESENCE_TTL_MS;
  });
}

export async function markMCPClientSeen(clientId: string): Promise<void> {
  if (!clientId || !clientId.trim()) {
    return;
  }

  const filePath = getPresenceFilePath();
  await ensurePresenceFile(filePath);

  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);

  const records = await readPresenceRecords(filePath);
  const active = pruneExpired(records, nowMs);

  const next = active.filter((record) => record.clientId !== clientId.trim());
  next.push({ clientId: clientId.trim(), lastSeenAt: nowIso });

  await writePresenceRecords(filePath, next);
}

export async function getActiveMCPClients(): Promise<
  MCPClientHeartbeatRecord[]
> {
  const filePath = getPresenceFilePath();
  await ensurePresenceFile(filePath);

  const nowMs = Date.now();
  const records = await readPresenceRecords(filePath);
  const active = pruneExpired(records, nowMs);

  if (active.length !== records.length) {
    await writePresenceRecords(filePath, active);
  }

  return active;
}

export async function getActiveMCPClientCount(): Promise<number> {
  const active = await getActiveMCPClients();
  return active.length;
}
