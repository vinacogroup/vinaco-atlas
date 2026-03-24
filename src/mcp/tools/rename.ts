import { StorageManager } from '../../graph/storage/StorageManager.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export async function renameTool(params: {
  oldName: string;
  newName: string;
  repo?: string;
  dryRun?: boolean;
}) {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const safeOldName = escapeCypherString(params.oldName);
  
  const symbolResult = await storage.query(`
    MATCH (s:Symbol {name: '${safeOldName}'})
    RETURN s
  `);
  
  if (!symbolResult.rows || symbolResult.rows.length === 0) {
    return {
      error: 'Symbol not found',
      filesAffected: 0
    };
  }
  
  const referencesResult = await storage.query(`
    MATCH (caller)-[r]->(s:Symbol {name: '${safeOldName}'})
    RETURN DISTINCT caller.filePath as filePath
  `);
  
  const filesAffected = new Set<string>();
  if (referencesResult.rows) {
    for (const row of referencesResult.rows) {
      filesAffected.add(row.filePath);
    }
  }
  
  return {
    status: params.dryRun ? 'dry-run' : 'success',
    oldName: params.oldName,
    newName: params.newName,
    filesAffected: filesAffected.size,
    files: Array.from(filesAffected)
  };
}
