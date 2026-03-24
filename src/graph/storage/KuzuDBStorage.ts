import { Graph, Node, Edge } from '../schema.js';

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
      
      this.db = new (kuzu.Database)(this.dbPath);
      this.conn = new (kuzu.Connection)(this.db);

      await this.createSchema();
    } catch (error: any) {
      throw new Error(`Failed to initialize KuzuDB: ${error.message}`);
    }
  }

  private async createSchema() {
    try {
      await this.conn.query(`
        CREATE NODE TABLE IF NOT EXISTS File(
          id STRING,
          path STRING,
          createdAt INT64,
          updatedAt INT64,
          PRIMARY KEY(id)
        )
      `);

      await this.conn.query(`
        CREATE NODE TABLE IF NOT EXISTS Symbol(
          id STRING,
          type STRING,
          name STRING,
          filePath STRING,
          lineStart INT64,
          lineEnd INT64,
          signature STRING,
          createdAt INT64,
          updatedAt INT64,
          PRIMARY KEY(id)
        )
      `);

      await this.conn.query(`
        CREATE REL TABLE IF NOT EXISTS IMPORTS(
          FROM Symbol TO Symbol,
          confidence DOUBLE,
          line INT64,
          createdAt INT64
        )
      `);

      await this.conn.query(`
        CREATE REL TABLE IF NOT EXISTS CALLS(
          FROM Symbol TO Symbol,
          confidence DOUBLE,
          line INT64,
          createdAt INT64
        )
      `);

      await this.conn.query(`
        CREATE REL TABLE IF NOT EXISTS EXTENDS(
          FROM Symbol TO Symbol,
          confidence DOUBLE,
          createdAt INT64
        )
      `);

      await this.conn.query(`
        CREATE REL TABLE IF NOT EXISTS IMPLEMENTS(
          FROM Symbol TO Symbol,
          confidence DOUBLE,
          createdAt INT64
        )
      `);

      await this.conn.query(`
        CREATE REL TABLE IF NOT EXISTS CONTAINS(
          FROM File TO Symbol,
          confidence DOUBLE,
          createdAt INT64
        )
      `);
    } catch (error: any) {
      throw new Error(`Failed to create schema: ${error.message}`);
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
        await this.conn.query(`
          CREATE (f:File {
            id: '${node.id}',
            path: '${node.filePath}',
            createdAt: ${node.createdAt},
            updatedAt: ${node.updatedAt}
          })
        `);
      } else {
        await this.conn.query(`
          CREATE (s:Symbol {
            id: '${node.id}',
            type: '${node.type}',
            name: '${node.name}',
            filePath: '${node.filePath}',
            lineStart: ${node.lineStart || 0},
            lineEnd: ${node.lineEnd || 0},
            signature: '${this.escapeString(node.signature || "")}',
            createdAt: ${node.createdAt},
            updatedAt: ${node.updatedAt}
          })
        `);
      }
    } catch (error: any) {
      throw new Error(`Failed to insert node ${node.id}: ${error.message}`);
    }
  }

  async insertEdge(edge: Edge) {
    try {
      const relType = edge.type;
      await this.conn.query(`
        MATCH (src {id: '${edge.srcId}'}), (tgt {id: '${edge.tgtId}'})
        CREATE (src)-[:${relType} {
          confidence: ${edge.confidence},
          line: ${edge.line || 0},
          createdAt: ${edge.createdAt}
        }]->(tgt)
      `);
    } catch (error: any) {
      throw new Error(`Failed to insert edge ${edge.srcId}->${edge.tgtId}: ${error.message}`);
    }
  }

  async query(cypher: string) {
    try {
      return await this.conn.query(cypher);
    } catch (error: any) {
      throw new Error(`Query failed: ${error.message}`);
    }
  }

  async close() {
    try {
      if (this.conn) {
        await this.conn.close();
      }
      if (this.db) {
        await this.db.close();
      }
    } catch (error: any) {
      console.warn(`Failed to close database: ${error.message}`);
    }
  }

  private escapeString(str: string): string {
    return str.replace(/'/g, "\\'").replace(/\n/g, "\\n");
  }
}