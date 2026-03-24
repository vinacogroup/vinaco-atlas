declare module 'kuzu' {
  export interface Database {
    new (path: string): Database;
    close(): Promise<void>;
  }

  export interface Connection {
    new (db: Database): Connection;
    query(query: string): Promise<any>;
    close(): Promise<void>;
  }

  export function Database(path: string): Database;
  export function Connection(db: Database): Connection;
}
