import { StorageManager } from '../../graph/storage/StorageManager.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export async function contextTool(params: {
  name: string;
  repo?: string;
}) {
  if (!params.name || typeof params.name !== 'string') {
    return {
      error: 'Name parameter is required and must be a string'
    };
  }

  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const safeName = escapeCypherString(params.name);
  
  try {
    const symbolResult = await storage.query(`
      MATCH (s:Symbol {name: '${safeName}'})
      RETURN s
    `);
    
    if (!symbolResult.rows || symbolResult.rows.length === 0) {
      return {
        error: 'Symbol not found'
      };
    }
    
    const symbol = symbolResult.rows[0];
    
    const incomingResult = await storage.query(`
      MATCH (caller)-[r]->(s:Symbol {name: '${safeName}'})
      RETURN caller, type(r) as relType
    `);
    
    const outgoingResult = await storage.query(`
      MATCH (s:Symbol {name: '${safeName}'})-[r]->(target)
      RETURN target, type(r) as relType
    `);
    
    return {
      symbol: symbol,
      incoming: incomingResult.rows || [],
      outgoing: outgoingResult.rows || []
    };
  } catch (error: any) {
    return {
      error: `Query failed: ${error.message}`
    };
  }
}
