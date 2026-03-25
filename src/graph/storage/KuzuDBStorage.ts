import { Graph, Node, Edge, EdgeType } from "../schema.js";

export class KuzuDBStorage {
  private dbPath: string;
  private db: any;
  private conn: any;
  /** One in-flight operation per connection — overlapping Kuzu native calls can abort the process. */
  private opChain: Promise<void> = Promise.resolve();

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  private runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const job = this.opChain.then(() => fn());
    this.opChain = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  }

  async initialize() {
    try {
      const kuzuModule = await import("kuzu");
      const kuzu: any = kuzuModule.default || kuzuModule;

      const dbFile = this.dbPath + ".db";
      // Initialize database with memory constraints to prevent mmap errors
      this.db = new kuzu.Database(dbFile, 2 * 1024 * 1024 * 1024);
      this.conn = new kuzu.Connection(this.db);

      await this.createSchema();
    } catch (error: any) {
      console.error(`Failed to initialize KuzuDB: ${error.message}`);
      // Attempt to create with smaller buffer size if the initial attempt fails
      try {
        const kuzuModule = await import("kuzu");
        const kuzu: any = kuzuModule.default || kuzuModule;

        const dbFile = this.dbPath + ".db";
        this.db = new kuzu.Database(dbFile, 512 * 1024 * 1024);
        this.conn = new kuzu.Connection(this.db);

        await this.createSchema();
      } catch (fallbackError: any) {
        throw new Error(
          `Failed to initialize KuzuDB with fallback settings: ${fallbackError.message}`,
        );
      }
    }
  }

  private async createSchema() {
    const nodeTables = [
      `CREATE NODE TABLE File(id STRING, path STRING, createdAt INT64, updatedAt INT64, PRIMARY KEY(id))`,
      `CREATE NODE TABLE Symbol(id STRING, type STRING, name STRING, filePath STRING, lineStart INT64, lineEnd INT64, signature STRING, summary STRING, tags STRING, embedding STRING, confidence DOUBLE, createdAt INT64, updatedAt INT64, PRIMARY KEY(id))`,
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
        await this.runExclusive(async () => {
          await this.conn.query(ddl);
        });
      } catch (error: any) {
        if (!error.message.includes("already exists")) {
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
        const safePath = this.escapeString(node.filePath || "");

        try {
          await this.runExclusive(async () =>
            this.conn.query(`
            CREATE (f:File {
              id: '${safeId}',
              path: '${safePath}',
              createdAt: ${node.createdAt},
              updatedAt: ${node.updatedAt}
            })
          `),
          );
        } catch (error: any) {
          if (
            !String(error.message || "")
              .toLowerCase()
              .includes("duplicated primary key")
          ) {
            throw error;
          }

          await this.runExclusive(async () =>
            this.conn.query(`
            MATCH (f:File {id: '${safeId}'})
            SET f.path = '${safePath}',
                f.updatedAt = ${node.updatedAt}
          `),
          );
        }
      } else {
        const safeId = this.escapeString(node.id);
        const safeType = this.escapeString(node.type);
        const safeName = this.escapeString(node.name);
        const safeFilePath = this.escapeString(node.filePath || "");
        const safeSignature = this.escapeString(node.signature || "");
        const safeSummary = this.escapeString(node.summary || "");
        const safeTags = this.escapeString(JSON.stringify(node.tags || []));
        const safeEmbedding = this.escapeString(
          JSON.stringify(node.embedding || []),
        );
        const confidence =
          typeof node.confidence === "number" ? node.confidence : 0.5;

        try {
          await this.runExclusive(async () =>
            this.conn.query(`
            CREATE (s:Symbol {
              id: '${safeId}',
              type: '${safeType}',
              name: '${safeName}',
              filePath: '${safeFilePath}',
              lineStart: ${node.lineStart || 0},
              lineEnd: ${node.lineEnd || 0},
              signature: '${safeSignature}',
              summary: '${safeSummary}',
              tags: '${safeTags}',
              embedding: '${safeEmbedding}',
              confidence: ${confidence},
              createdAt: ${node.createdAt},
              updatedAt: ${node.updatedAt}
            })
          `),
          );
        } catch (error: any) {
          if (
            !String(error.message || "")
              .toLowerCase()
              .includes("duplicated primary key")
          ) {
            throw error;
          }

          await this.runExclusive(async () =>
            this.conn.query(`
            MATCH (s:Symbol {id: '${safeId}'})
            SET s.type = '${safeType}',
                s.name = '${safeName}',
                s.filePath = '${safeFilePath}',
                s.lineStart = ${node.lineStart || 0},
                s.lineEnd = ${node.lineEnd || 0},
                s.signature = '${safeSignature}',
                s.summary = '${safeSummary}',
                s.tags = '${safeTags}',
                s.embedding = '${safeEmbedding}',
                s.confidence = ${confidence},
                s.updatedAt = ${node.updatedAt}
          `),
          );
        }
      }
    } catch (error: any) {
      throw new Error(`Failed to insert node ${node.id}: ${error.message}`);
    }
  }

  async insertEdge(edge: Edge) {
    try {
      const edgeType = String(edge.type || "").trim() as EdgeType;
      const mapping: Record<
        EdgeType,
        { relLabel: string; srcLabel: "File" | "Symbol"; tgtLabel: "Symbol" }
      > = {
        IMPORTS: {
          relLabel: "IMPORTS",
          srcLabel: "Symbol",
          tgtLabel: "Symbol",
        },
        CALLS: { relLabel: "CALLS", srcLabel: "Symbol", tgtLabel: "Symbol" },
        EXTENDS: {
          relLabel: "EXTENDS",
          srcLabel: "Symbol",
          tgtLabel: "Symbol",
        },
        IMPLEMENTS: {
          relLabel: "IMPLEMENTS",
          srcLabel: "Symbol",
          tgtLabel: "Symbol",
        },
        CONTAINS: {
          relLabel: "CONTAINS_REL",
          srcLabel: "File",
          tgtLabel: "Symbol",
        },
        CONTAINS_REL: {
          relLabel: "CONTAINS_REL",
          srcLabel: "File",
          tgtLabel: "Symbol",
        },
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

      await this.runExclusive(async () =>
        this.conn.query(`
        MATCH (src:${config.srcLabel} {id: '${safeSrcId}'}), (tgt:${config.tgtLabel} {id: '${safeTgtId}'})
        CREATE (src)-[:${config.relLabel}]->(tgt)
      `),
      );
    } catch (error: any) {
      console.warn(
        `Failed to insert edge ${edge.srcId}->${edge.tgtId}: ${error.message}`,
      );
    }
  }

  async query(cypher: string, params: any[] = []): Promise<{ rows: any[] }> {
    return this.runExclusive(async () => {
      try {
        let result = await this.conn.query(cypher);
        if (Array.isArray(result)) {
          result = result[0];
        }
        if (!result) {
          return { rows: [] };
        }

        const rows: any[] = [];

        // Kuzu 0.11+: QueryResult.getAll() / getNext() are async (see node_modules/kuzu/kuzu.d.ts).
        if (typeof result.getAll === "function") {
          rows.push(...(await result.getAll()));
        } else if (typeof result[Symbol.asyncIterator] === "function") {
          for await (const row of result) {
            rows.push(row);
          }
        } else if (typeof result.getNext === "function") {
          for (;;) {
            const row = await result.getNext();
            if (row === null) break;
            rows.push(row);
          }
        } else if (typeof result.getAllSync === "function") {
          rows.push(...result.getAllSync());
        } else if (Array.isArray(result)) {
          rows.push(...result);
        } else if (typeof result.toArray === "function") {
          rows.push(...(await result.toArray()));
        } else {
          console.warn(
            "Unexpected result format from KuzuDB query:",
            typeof result,
          );
        }

        return { rows };
      } catch (error: any) {
        throw new Error(`Query failed: ${error.message}`);
      }
    });
  }

  async close() {
    await this.runExclusive(async () => {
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
    });
  }

  private escapeString(str: string): string {
    return str
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t");
  }
}
