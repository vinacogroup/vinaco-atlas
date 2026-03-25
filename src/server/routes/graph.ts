import { Router } from 'express';
import { StorageManager } from '../../graph/storage/StorageManager.js';

export const graphRouter = Router();

graphRouter.get('/:repoId', async (req, res) => {
  try {
    const { repoId } = req.params;
    const { nodeTypes, limit } = req.query;
    
    const storageManager = new StorageManager('~/.code-atlas/registry.json');
    const storage = await storageManager.getStorage(repoId);
    
    const maxNodes = limit ? parseInt(limit as string) : 1000;
    
    let nodeQuery = 'MATCH (s:Symbol)';
    if (nodeTypes && typeof nodeTypes === 'string' && nodeTypes.length > 0) {
      const types = nodeTypes.split(',').map(t => `'${t.trim()}'`).join(',');
      nodeQuery = `MATCH (s:Symbol) WHERE s.type IN [${types}]`;
    }
    nodeQuery += ` RETURN s LIMIT ${maxNodes}`;
    
    const nodesResult = await storage.query(nodeQuery);
    
    const nodes = (nodesResult.rows || []).map((row: any) => {
      const s = row.s || row;
      return {
        id: s.id || s._id,
        name: s.name,
        type: s.type,
        filePath: s.filePath,
        lineStart: s.lineStart,
        lineEnd: s.lineEnd,
      };
    });
    
    const nodeIds = new Set(nodes.map((n: any) => n.id));
    
    // Get CONTAINS edges (File -> Symbol) - these connect File to Symbol
    let containsEdges: any[] = [];
    try {
      const containsResult = await storage.query(`
        MATCH (f:File)-[r:CONTAINS_REL]->(s:Symbol)
        RETURN f.id as source, s.id as target, 'CONTAINS' as type
        LIMIT ${maxNodes}
      `);
      containsEdges = (containsResult.rows || []).map((row: any) => ({
        source: row.source,
        target: row.target,
        type: row.type,
      }));
    } catch (e) {
      console.log('CONTAINS query failed:', e);
    }
    
    // Also try to get IMPORTS edges (Symbol -> Symbol)
    let importsEdges: any[] = [];
    try {
      const importsResult = await storage.query(`
        MATCH (a:Symbol)-[r:IMPORTS]->(b:Symbol)
        RETURN a.id as source, b.id as target, 'IMPORTS' as type
        LIMIT ${maxNodes}
      `);
      importsEdges = (importsResult.rows || []).map((row: any) => ({
        source: row.source,
        target: row.target,
        type: row.type,
      }));
    } catch {
      // No IMPORTS edges
    }
    
    // For visualization, show all edges (don't filter by node IDs)
    // This shows the relationships even if not all nodes are displayed
    const edges = [...containsEdges, ...importsEdges];
    
    res.json({ nodes, edges });
  } catch (error) {
    console.error('Error fetching graph:', error);
    res.status(500).json({ error: 'Failed to fetch graph data' });
  }
});
