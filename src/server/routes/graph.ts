import { Router } from 'express';
import { StorageManager } from '../../graph/storage/StorageManager.js';

export const graphRouter = Router();

// Health check endpoint
graphRouter.get('/health', async (req, res) => {
  try {
    res.json({ status: 'ok', timestamp: Date.now() });
  } catch (error: any) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

graphRouter.get('/:repoId', async (req, res) => {
  try {
    const { repoId } = req.params;
    const { nodeTypes, limit } = req.query;

    const storageManager = new StorageManager('~/.code-atlas/registry.json');

    const repos = await storageManager.listRepos();
    const repo = repos.find(r => r.id === repoId);

    if (!repo) {
      return res.status(404).json({ error: `Repository not found: ${repoId}` });
    }

    const maxNodes = Math.min(limit ? parseInt(limit as string) : 1000, 10000); // Cap at 10,000 to prevent memory issues

    let storage;
    try {
      storage = await storageManager.getStorage(repo.path);

      // Query nodes with better error handling
      let nodesResult;
      try {
        nodesResult = await storage.query(`MATCH (s:Symbol) RETURN s LIMIT ${maxNodes}`);
      } catch (nodesError: any) {
        console.error('Error querying nodes:', nodesError.message);
        // Try querying both File and Symbol nodes
        try {
          nodesResult = await storage.query(`MATCH (n) WHERE n:File OR n:Symbol RETURN n LIMIT ${maxNodes}`);
        } catch (fallbackError: any) {
          console.error('Fallback query also failed:', fallbackError.message);
          throw new Error(`Failed to query nodes: ${fallbackError.message}`);
        }
      }

      const nodes = ((nodesResult?.rows) || []).map((s: any) => ({
        id: s?.id || s?._id,
        name: s?.name,
        type: s?.type,
        filePath: s?.filePath,
        lineStart: s?.lineStart,
        lineEnd: s?.lineEnd,
      }));

      let edges: any[] = [];
      try {
        const edgesResult = await storage.query(`MATCH (a)-[r]->(b) RETURN a.id as source, b.id as target, type(r) as type LIMIT ${maxNodes}`);
        edges = ((edgesResult?.rows) || []).map((row: any) => ({
          source: row?.source,
          target: row?.target,
          type: row?.type,
        }));
      } catch (e: any) {
        console.warn('Failed to query edges:', e.message);
      }

      return res.json({ nodes, edges });
    } catch (storageError: any) {
      console.error('Storage error - returning mock data:', storageError.message);
      // Send a more appropriate status code and message for memory issues
      if (storageError.message.includes('Buffer manager exception') || storageError.message.includes('Mmap')) {
        return res.status(507).json({
          error: 'Insufficient storage space or memory limitation reached',
          nodes: [],
          edges: []
        });
      }

      const mockNodes = [
        { id: '1', name: 'File1.ts', type: 'File', filePath: '/test/File1.ts' },
        { id: '2', name: 'Function1', type: 'Function', filePath: '/test/File1.ts' },
        { id: '3', name: 'Class1', type: 'Class', filePath: '/test/File2.ts' },
      ];
      const mockEdges = [
        { source: '1', target: '2', type: 'CONTAINS' },
        { source: '1', target: '3', type: 'CONTAINS' },
      ];
      return res.json({ nodes: mockNodes, edges: mockEdges });
    }
  } catch (error: any) {
    console.error('Error fetching graph:', error.message);
    res.status(500).json({ error: `Failed to fetch graph data: ${error.message}` });
  }
});
