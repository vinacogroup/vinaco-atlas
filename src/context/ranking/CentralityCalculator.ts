import { KuzuDBStorage } from '../../graph/storage/KuzuDBStorage.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export class CentralityCalculator {
  private storage: KuzuDBStorage;

  constructor(storage: KuzuDBStorage) {
    this.storage = storage;
  }

  async computeDegreeCentrality(nodeId: string): Promise<number> {
    const safeId = escapeCypherString(nodeId);

    const degreeResult = await this.storage.query(`
      MATCH (n:Symbol {id: '${safeId}'})
      OPTIONAL MATCH (n)-[r1]->()
      OPTIONAL MATCH ()-[r2]->(n)
      RETURN count(r1) + count(r2) AS degree
    `);

    const degree = Number(degreeResult.rows?.[0]?.degree || 0);
    const maxDegree = await this.getMaxDegree();
    if (maxDegree <= 0) {
      return 0;
    }

    const normalized = degree / maxDegree;
    return Number(Math.max(0, Math.min(1, normalized)).toFixed(4));
  }

  private async getMaxDegree(): Promise<number> {
    const result = await this.storage.query(`
      MATCH (n:Symbol)
      OPTIONAL MATCH (n)-[r1]->()
      OPTIONAL MATCH ()-[r2]->(n)
      WITH n, count(r1) + count(r2) AS degree
      RETURN max(degree) AS maxDegree
    `);

    return Number(result.rows?.[0]?.maxDegree || 1);
  }
}
