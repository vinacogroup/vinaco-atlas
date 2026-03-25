import { Graph, Node, Edge, EdgeType } from '../schema.js';

export class KuzuDBStorage {
  private dbPath: string;
  private db: any;
  private conn: any;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  async initialize() {
    try {
      const kuzuModule = await import('kuzu');
      const kuzu: any = kuzuModule.default || kuzuModule;

      const dbFile = this.dbPath + '.db';
      // Initialize database with memory constraints to prevent mmap errors
      this.db = new (kuzu.Database)(dbFile, {
        buffer_pool_size: 2 * 1024 * 1024 * 1024, // 2GB buffer pool instead of default
      });
      this.conn = new (kuzu.Connection)(this.db);

      await this.createSchema();
    } catch (error: any) {
      console.error(`Failed to initialize KuzuDB: ${error.message}`);
      // Attempt to create with smaller buffer size if the initial attempt fails
      try {
        const kuzuModule = await import('kuzu');
        const kuzu: any = kuzuModule.default || kuzuModule;

        const dbFile = this.dbPath + '.db';
        this.db = new (kuzu.Database)(dbFile, {
          buffer_pool_size: 512 * 1024 * 1024, // 512MB buffer pool as fallback
        });
        this.conn = new (kuzu.Connection)(this.db);

        await this.createSchema();
      } catch (fallbackError: any) {
        throw new Error(`Failed to initialize KuzuDB with fallback settings: ${fallbackError.message}`);
      }
    }
  }

  private async createSchema() {
    const nodeTables = [
      `CREATE NODE TABLE File(id STRING, path STRING, createdAt INT64, updatedAt INT64, PRIMARY KEY(id))`,
      `CREATE NODE TABLE Symbol(id STRING, type STRING, name STRING, filePath STRING, lineStart INT64, lineEnd INT64, signature STRING, createdAt INT64, updatedAt INT64, PRIMARY KEY(id))`,
    ];

    const relTables = [
      `CREATE REL TABLE IMPORTS(FROM Symbol TO Symbol, confidence DOUBLE, line INT64, createdAt INT64)`,
      `CREATE REL TABLE CALLS(FROM Symbol TO Symbol, confidence DOUBLE, line INT64, createdAt INT64)`,
      `CREATE REL TABLE EXTENDS(FROM Symbol TO Symbol, confidence DOUBLE, createdAt INT64)`,
      `CREATE REL TABLE IMPLEMENTS(FROM Symbol TO Symbol, confidence DOUBLE, createdAt INT64)`,
      `CREATE REL TABLE CONTAINS_REL(FROM File TO Symbol, confidence DOUBLE, createdAt INT64)`,
    ];

    for (const ddl of [...nodeTables, ...relTables]) {
      try {
        await this.conn.query(ddl);
      } catch (error: any) {
        if (!error.message.includes('already exists')) {
          console.warn(`Schema warning: ${error.message}`);
        }
      }
    }
  }

  async saveGraph(graph: Graph) {
    try {
      for (const [id, node] of graph.nodes) {
        await this.insertNode(node);
      }

      for (const edge of graph.edges) {
        await this.insertEdge(edge);
      }
    } catch (error: any) {
      throw new Error(`Failed to save graph: ${error.message}`);
    }
  }

  async insertNode(node: Node) {
    try {
      if (node.type === "File") {
        const safeId = this.escapeString(node.id);
        const safePath = this.escapeString(node.filePath || '');

        try {
          await this.conn.query(`
            CREATE (f:File {
              id: '${safeId}',
              path: '${safePath}',
              createdAt: ${node.createdAt},
              updatedAt: ${node.updatedAt}
            })
          `);
        } catch (error: any) {
          if (!String(error.message || '').toLowerCase().includes('duplicated primary key')) {
            throw error;
          }

          await this.conn.query(`
            MATCH (f:File {id: '${safeId}'})
            SET f.path = '${safePath}',
                f.updatedAt = ${node.updatedAt}
          `);
        }
      } else {
        const safeId = this.escapeString(node.id);
        const safeType = this.escapeString(node.type);
        const safeName = this.escapeString(node.name);
        const safeFilePath = this.escapeString(node.filePath || '');
        const safeSignature = this.escapeString(node.signature || '');

        try {
          await this.conn.query(`
            CREATE (s:Symbol {
              id: '${safeId}',
              type: '${safeType}',
              name: '${safeName}',
              filePath: '${safeFilePath}',
              lineStart: ${node.lineStart || 0},
              lineEnd: ${node.lineEnd || 0},
              signature: '${safeSignature}',
              createdAt: ${node.createdAt},
              updatedAt: ${node.updatedAt}
            })
          `);
        } catch (error: any) {
          if (!String(error.message || '').toLowerCase().includes('duplicated primary key')) {
            throw error;
          }

          await this.conn.query(`
            MATCH (s:Symbol {id: '${safeId}'})
            SET s.type = '${safeType}',
                s.name = '${safeName}',
                s.filePath = '${safeFilePath}',
                s.lineStart = ${node.lineStart || 0},
                s.lineEnd = ${node.lineEnd || 0},
                s.signature = '${safeSignature}',
                s.updatedAt = ${node.updatedAt}
          `);
        }
      }
    } catch (error: any) {
      throw new Error(`Failed to insert node ${node.id}: ${error.message}`);
    }
  }

  async insertEdge(edge: Edge) {
    try {
      const edgeType = String(edge.type || '').trim() as EdgeType;
      const mapping: Record<EdgeType, { relLabel: string; srcLabel: 'File' | 'Symbol'; tgtLabel: 'Symbol' }> = {
        IMPORTS: { relLabel: 'IMPORTS', srcLabel: 'Symbol', tgtLabel: 'Symbol' },
        CALLS: { relLabel: 'CALLS', srcLabel: 'Symbol', tgtLabel: 'Symbol' },
        EXTENDS: { relLabel: 'EXTENDS', srcLabel: 'Symbol', tgtLabel: 'Symbol' },
        IMPLEMENTS: { relLabel: 'IMPLEMENTS', srcLabel: 'Symbol', tgtLabel: 'Symbol' },
        CONTAINS: { relLabel: 'CONTAINS_REL', srcLabel: 'File', tgtLabel: 'Symbol' },
        CONTAINS_REL: { relLabel: 'CONTAINS_REL', srcLabel: 'File', tgtLabel: 'Symbol' },
      };

      const config = mapping[edgeType];
      if (!config) {
        console.warn(
          `Skipping edge with invalid type '${edge.type}' (${edge.srcId} -> ${edge.tgtId})`,
        );
        return;
      }

      const safeSrcId = this.escapeString(edge.srcId);
      const safeTgtId = this.escapeString(edge.tgtId);

      await this.conn.query(`
        MATCH (src:${config.srcLabel} {id: '${safeSrcId}'}), (tgt:${config.tgtLabel} {id: '${safeTgtId}'})
        CREATE (src)-[:${config.relLabel}]->(tgt)
      `);
    } catch (error: any) {
      console.warn(`Failed to insert edge ${edge.srcId}->${edge.tgtId}: ${error.message}`);
    }
  }

  async query(cypher: string, params: any[] = []): Promise<{ rows: any[] }> {
    try {
      const result = await this.conn.query(cypher);

      // Modern KuzuDB returns a result object that can be iterated asynchronously
      // Handle different possible result formats based on Kuzu version
      const rows: any[] = [];

      // Method 1: Async iteration (most modern approach)
      if (typeof result[Symbol.asyncIterator] === 'function') {
        for await (const row of result) {
          rows.push(row);
        }
      }
      // Method 2: Legacy getNext approach
      else if (typeof result.getNext === 'function') {
        let row;
        while ((row = result.getNext()) !== null) {
          rows.push(row);
        }
      }
      // Method 3: Direct array access (if the result is already an array)
      else if (Array.isArray(result)) {
        rows.push(...result);
      }
      // Method 4: toArray method (if available)
      else if (typeof result.toArray === 'function') {
        const resultRows = await result.toArray();
        rows.push(...resultRows);
      }
      // Method 5: Sync iteration (for compatibility)
      else {
        // As a fallback, try to iterate synchronously
        try {
          const tempRows = await Promise.resolve(result);
          if (Array.isArray(tempRows)) {
            rows.push(...tempRows);
          } else {
            console.warn('Unexpected result format from KuzuDB query:', typeof result);
          }
        } catch (e) {
          console.warn('Could not process query result:', e);
        }
      }

      return { rows };
    } catch (error: any) {
      throw new Error(`Query failed: ${error.message}`);
    }
  }

  async close() {
    try {
      if (this.conn) {
        // Use try-catch for each close operation separately
        try {
          await this.conn.close();
        } catch (connError) {
          console.warn(`Failed to close connection:`, connError);
        }
        this.conn = null;
      }
      if (this.db) {
        try {
          await this.db.close();
        } catch (dbError) {
          console.warn(`Failed to close database:`, dbError);
        }
        this.db = null;
      }
    } catch (error: any) {
      console.warn(`Unexpected error during close: ${error.message}`);
    }
  }

  private escapeString(str: string): string {
    return str.replace(/'/g, "\\'").replace(/\n/g, "\\n");
  }
}