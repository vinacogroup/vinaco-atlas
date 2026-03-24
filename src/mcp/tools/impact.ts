import { StorageManager } from '../../graph/storage/StorageManager.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export async function impactTool(params: {
  target: string;
  direction?: string;
  minConfidence?: number;
  repo?: string;
}) {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const storage = await storageManager.getStorage(params.repo || process.cwd());
  
  const direction = params.direction || 'upstream';
  const minConfidence = Math.max(0, Math.min(1, params.minConfidence || 0.5));
  const safeTarget = escapeCypherString(params.target);
  
  let query = '';
  if (direction === 'upstream') {
    query = `
      MATCH path = (caller)-[r*1..3]->(s:Symbol {name: '${safeTarget}'})
      WHERE all(rel in relationships(path) WHERE rel.confidence >= ${minConfidence})
      RETURN caller, length(path) as depth, r
    `;
  } else {
    query = `
      MATCH path = (s:Symbol {name: '${safeTarget}'})-[r*1..3]->(target)
      WHERE all(rel in relationships(path) WHERE rel.confidence >= ${minConfidence})
      RETURN target, length(path) as depth, r
    `;
  }
  
  const result = await storage.query(query);
  
  return {
    target: params.target,
    direction,
    affected: result.rows || [],
    count: result.rows?.length || 0
  };
}
