import { KuzuDBStorage } from "../../graph/storage/KuzuDBStorage.js";
import { escapeCypherString } from "../../utils/cypher-utils.js";

export class CentralityCalculator {
  private storage: KuzuDBStorage;

  constructor(storage: KuzuDBStorage) {
    this.storage = storage;
  }

  async computeDegreeCentrality(nodeId: string): Promise<number> {
    const safeNodeId = escapeCypherString(nodeId);

    try {
      const outgoing = await this.storage.query(`
        MATCH (s:Symbol {id: '${safeNodeId}'})-[r]->(t:Symbol)
        RETURN count(r) as degree
      `);

      const incoming = await this.storage.query(`
        MATCH (s:Symbol)-[r]->(t:Symbol {id: '${safeNodeId}'})
        RETURN count(r) as degree
      `);

      const outgoingCount = Number(outgoing.rows?.[0]?.degree || 0);
      const incomingCount = Number(incoming.rows?.[0]?.degree || 0);
      const degree = outgoingCount + incomingCount;

      return Number(Math.min(degree / 20, 1).toFixed(4));
    } catch {
      return 0;
    }
  }
}
