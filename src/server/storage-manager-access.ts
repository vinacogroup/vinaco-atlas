import type { Request } from 'express';
import type { StorageManager } from '../graph/storage/StorageManager.js';

export function getAppStorageManager(req: Request): StorageManager {
  const sm = req.app.locals.storageManager as StorageManager | undefined;
  if (!sm) {
    throw new Error('StorageManager not initialized on app.locals');
  }
  return sm;
}
