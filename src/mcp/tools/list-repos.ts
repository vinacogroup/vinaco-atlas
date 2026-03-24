import { StorageManager } from '../../graph/storage/StorageManager.js';

export async function listReposTool() {
  const storageManager = new StorageManager('~/.code-atlas/registry.json');
  const repos = await storageManager.listRepos();
  
  return {
    repos
  };
}
