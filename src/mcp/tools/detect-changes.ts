import { StorageManager } from '../../graph/storage/StorageManager.js';
import { execSync } from 'child_process';

export async function detectChangesTool(params: {
  scope?: string;
  repo?: string;
}) {
  const repoPath = params.repo || process.cwd();
  
  try {
    const output = execSync('git diff --name-only HEAD', {
      cwd: repoPath,
      encoding: 'utf-8'
    });
    
    const changedFiles = output.split('\n').filter(Boolean);
    
    const storageManager = new StorageManager('~/.code-atlas/registry.json');
    const storage = await storageManager.getStorage(repoPath);
    
    const affectedSymbols = [];
    for (const file of changedFiles) {
      const result = await storage.query(`
        MATCH (f:File {path: '${file}'})-[:CONTAINS]->(s:Symbol)
        RETURN s
      `);
      
      if (result.rows) {
        affectedSymbols.push(...result.rows);
      }
    }
    
    return {
      changedFiles,
      affectedSymbols,
      count: affectedSymbols.length
    };
  } catch (error) {
    return {
      error: 'Not a git repository or no changes detected',
      changedFiles: [],
      affectedSymbols: [],
      count: 0
    };
  }
}
