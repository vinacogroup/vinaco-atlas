import { StorageManager } from '../../graph/storage/StorageManager.js';

export async function cypherTool(params: {
  query: string;
  repo?: string;
}) {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  try {
    const result = await storage.query(params.query);
    
    return {
      status: 'success',
      rows: result.rows || [],
      count: result.rows?.length || 0
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.message,
      rows: [],
      count: 0
    };
  }
}
