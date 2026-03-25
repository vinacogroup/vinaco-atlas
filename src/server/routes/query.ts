import { Router } from 'express';
import { StorageManager } from '../../graph/storage/StorageManager.js';
import { escapeCypherString } from '../../utils/cypher-utils.js';

export const queryRouter = Router();

queryRouter.post('/', async (req, res) => {
  try {
    const { query, repoId, limit = 10 } = req.body;
    
    if (!query || !repoId) {
      return res.status(400).json({ error: 'Query and repoId are required' });
    }
    
    const storageManager = new StorageManager('~/.code-atlas/registry.json');
    const storage = await storageManager.getStorage(repoId);
    
    const safeQuery = escapeCypherString(query);
    
    const result = await storage.query(`
      MATCH (s:Symbol)
      WHERE s.name CONTAINS '${safeQuery}' OR s.signature CONTAINS '${safeQuery}'
      RETURN s
      LIMIT ${limit}
    `);
    
    const results = (result.rows || []).map((row: any) => {
      const s = row.s || row;
      return {
        id: s.id || s._id,
        name: s.name,
        type: s.type,
        filePath: s.filePath,
        lineStart: s.lineStart,
        lineEnd: s.lineEnd,
        score: s.name.toLowerCase() === query.toLowerCase() ? 1 : 0.8,
      };
    });
    
    res.json({ results });
  } catch (error) {
    console.error('Error searching:', error);
    res.status(500).json({ error: 'Failed to search' });
  }
});
