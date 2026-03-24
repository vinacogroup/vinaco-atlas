import { StorageManager } from '../../graph/storage/StorageManager.js';

export async function contextTool(params: {
  name: string;
  repo?: string;
}) {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const symbolResult = await storage.query(`
    MATCH (s:Symbol {name: '${params.name}'})
    RETURN s
  `);
  
  if (!symbolResult.rows || symbolResult.rows.length === 0) {
    return {
      error: 'Symbol not found'
    };
  }
  
  const symbol = symbolResult.rows[0];
  
  const incomingResult = await storage.query(`
    MATCH (caller)-[r]->(s:Symbol {name: '${params.name}'})
    RETURN caller, type(r) as relType
  `);
  
  const outgoingResult = await storage.query(`
    MATCH (s:Symbol {name: '${params.name}'})-[r]->(target)
    RETURN target, type(r) as relType
  `);
  
  return {
    symbol: symbol,
    incoming: incomingResult.rows || [],
    outgoing: outgoingResult.rows || []
  };
}
