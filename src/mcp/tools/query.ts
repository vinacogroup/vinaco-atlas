import { StorageManager } from '../../graph/storage/StorageManager.js';

export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
}) {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const result = await storage.query(`
    MATCH (s:Symbol)
    WHERE s.name CONTAINS '${params.query}'
    RETURN s
    LIMIT ${params.limit || 10}
  `);
  
  return {
    results: result.rows || [],
    count: result.rows?.length || 0
  };
}
