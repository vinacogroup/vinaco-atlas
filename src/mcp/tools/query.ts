import { StorageManager } from '../../graph/storage/StorageManager.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export async function queryTool(params: {
  query: string;
  repo?: string;
  limit?: number;
}) {
  if (!params.query || typeof params.query !== 'string') {
    return {
      error: 'Query parameter is required and must be a string',
      results: [],
      count: 0
    };
  }

  if (params.limit !== undefined && (typeof params.limit !== 'number' || params.limit < 1 || params.limit > 100)) {
    return {
      error: 'Limit must be a number between 1 and 100',
      results: [],
      count: 0
    };
  }

  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const safeQuery = escapeCypherString(params.query);
  const safeLimit = Math.min(Math.max(1, params.limit || 10), 100);
  
  try {
    const result = await storage.query(`
      MATCH (s:Symbol)
      WHERE s.name CONTAINS '${safeQuery}'
      RETURN s
      LIMIT ${safeLimit}
    `);
    
    return {
      results: result.rows || [],
      count: result.rows?.length || 0
    };
  } catch (error: any) {
    return {
      error: `Query failed: ${error.message}`,
      results: [],
      count: 0
    };
  }
}
