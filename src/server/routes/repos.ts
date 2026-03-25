import { Router } from 'express';
import { getAppStorageManager } from '../storage-manager-access.js';

export const reposRouter = Router();

reposRouter.get('/', async (req, res) => {
  try {
    const storageManager = getAppStorageManager(req);
    const repos = await storageManager.listRepos();
    res.json({ repos });
  } catch (error) {
    console.error('Error fetching repos:', error);
    res.status(500).json({ error: 'Failed to fetch repositories' });
  }
});
