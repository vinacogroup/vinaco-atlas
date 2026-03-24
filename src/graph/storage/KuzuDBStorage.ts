import { Graph, Node, Edge } from '../graph/schema.js';

export class KuzuDBStorage {
  private dbPath: string;
  private db: any;
  private conn: any;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  async initialize() {
    const kuzu = await import('kuzu');
    this.db = new kuzu.Database(this.dbPath);
    this.conn = new kuzu.Connection(this.db);

    await this.createSchema();
  }

  private async createSchema() {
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
  }

  async saveGraph(graph: Graph) {
    for (const [id, node] of graph.nodes) {
      await this.insertNode(node);
    }

    for (const edge of graph.edges) {
      await this.insertEdge(edge);
    }
  }

  async insertNode(node: Node) {
    if (node.type === 'File') {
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
          signature: '${this.escapeString(node.signature || '')}',
          createdAt: ${node.createdAt},
          updatedAt: ${node.updatedAt}
        })
      `);
    }
  }

  async insertEdge(edge: Edge) {
    const relType = edge.type;
    await this.conn.query(`
      MATCH (src {id: '${edge.srcId}'}), (tgt {id: '${edge.tgtId}'})
      CREATE (src)-[:${relType} {
        confidence: ${edge.confidence},
        line: ${edge.line || 0},
        createdAt: ${edge.createdAt}
      }]->(tgt)
    `);
  }

  async query(cypher: string) {
    return await this.conn.query(cypher);
  }

  async close() {
    if (this.conn) {
      await this.conn.close();
    }
    if (this.db) {
      await this.db.close();
    }
  }

  private escapeString(str: string): string {
    return str.replace(/'/g, "\\'").replace(/\n/g, '\\n');
  }
}
