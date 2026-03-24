import { describe, it, expect, beforeEach } from 'vitest';
import { FileWalker } from '../../../src/parser/FileWalker.js';
import * as path from 'path';
import * as fs from 'fs/promises';

describe('FileWalker', () => {
  let walker: FileWalker;

  beforeEach(() => {
    walker = new FileWalker({
      extensions: ['.ts', '.js'],
      exclude: ['node_modules', 'dist', 'build', '.git']
    });
  });

  it('should walk through a directory and find files', async () => {
    const testDir = path.join(process.cwd(), 'test_walk_dir');
    
    try {
      await fs.mkdir(testDir, { recursive: true });
      await fs.mkdir(path.join(testDir, 'subdir'), { recursive: true });
      
      await fs.writeFile(path.join(testDir, 'file1.ts'), 'console.log("test");');
      await fs.writeFile(path.join(testDir, 'file2.js'), 'console.log("test");');
      await fs.writeFile(path.join(testDir, 'subdir', 'file3.ts'), 'console.log("test");');
      await fs.writeFile(path.join(testDir, 'excluded.txt'), 'should be ignored');
      
      const files = await walker.walk(testDir);
      
      expect(files).toContain(path.join(testDir, 'file1.ts'));
      expect(files).toContain(path.join(testDir, 'file2.js'));
      expect(files).toContain(path.join(testDir, 'subdir', 'file3.ts'));
      
      expect(files).not.toContain(path.join(testDir, 'excluded.txt'));
      
    } finally {
      try {
        await fs.rm(testDir, { recursive: true, force: true });
      } catch {}
    }
  });

  it('should exclude specified directories', async () => {
    const testDir = path.join(process.cwd(), 'test_exclude_dir');
    
    try {
      await fs.mkdir(testDir, { recursive: true });
      await fs.mkdir(path.join(testDir, 'node_modules'), { recursive: true });
      await fs.mkdir(path.join(testDir, 'dist'), { recursive: true });
      
      await fs.writeFile(path.join(testDir, 'main.ts'), 'console.log("main");');
      await fs.writeFile(path.join(testDir, 'node_modules', 'pkg.js'), 'console.log("pkg");');
      await fs.writeFile(path.join(testDir, 'dist', 'bundle.js'), 'console.log("bundle");');
      
      const files = await walker.walk(testDir);
      
      expect(files).toContain(path.join(testDir, 'main.ts'));
      expect(files).not.toContain(path.join(testDir, 'node_modules', 'pkg.js'));
      expect(files).not.toContain(path.join(testDir, 'dist', 'bundle.js'));
      
    } finally {
      try {
        await fs.rm(testDir, { recursive: true, force: true });
      } catch {}
    }
  });
});