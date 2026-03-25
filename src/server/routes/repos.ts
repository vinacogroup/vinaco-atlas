import { Router } from 'express';
import { StorageManager } from '../../graph/storage/StorageManager.js';

export const reposRouter = Router();

reposRouter.get('/', async (req, res) => {
  try {
    const storageManager = new StorageManager('~/.code-atlas/registry.json');
    const repos = await storageManager.listRepos();
    res.json({ repos });
  } catch (error) {
    console.error('Error fetching repos:', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});
