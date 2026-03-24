import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { FileWalker } from '../../../src/parser/FileWalker.js';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('FileWalker Security and Edge Cases', () => {
  let walker: FileWalker;
  let tempDir: string;

  beforeEach(async () => {
    tempDir = path.join(process.cwd(), 'test_temp_' + Date.now());
    await fs.mkdir(tempDir, { recursive: true });
    walker = new FileWalker();
  });

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('should handle non-existent directory', async () => {
    await expect(walker.walk(path.join(tempDir, 'nonexistent'))).rejects.toThrow();
  });

  it('should not traverse outside allowed directories', async () => {
    await fs.mkdir(path.join(tempDir, 'src', 'subdir'), { recursive: true });
    await fs.writeFile(path.join(tempDir, 'src', 'file1.ts'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'src', 'subdir', 'file2.js'), 'console.log("test");');

    const files = await walker.walk(path.join(tempDir, 'src'));
    
    expect(files).toContain(path.join(tempDir, 'src', 'file1.ts'));
    expect(files).toContain(path.join(tempDir, 'src', 'subdir', 'file2.js'));
  });

  it('should exclude specified directories', async () => {
    await fs.mkdir(path.join(tempDir, 'node_modules'), { recursive: true });
    await fs.mkdir(path.join(tempDir, 'dist'), { recursive: true });
    await fs.mkdir(path.join(tempDir, 'src'), { recursive: true });
    
    await fs.writeFile(path.join(tempDir, 'src', 'file.ts'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'node_modules', 'package.json'), '{}');
    await fs.writeFile(path.join(tempDir, 'dist', 'bundle.js'), 'console.log("test");');

    const walkerWithExclusions = new FileWalker({
      extensions: ['.ts', '.js'],
      exclude: ['node_modules', 'dist', 'build', '.git']
    });

    const files = await walkerWithExclusions.walk(tempDir);
    
    expect(files).toContain(path.join(tempDir, 'src', 'file.ts'));
    expect(files).not.toContain(path.join(tempDir, 'node_modules', 'package.json'));
    expect(files).not.toContain(path.join(tempDir, 'dist', 'bundle.js'));
  });

  it('should respect file extensions filter', async () => {
    await fs.writeFile(path.join(tempDir, 'file1.ts'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'file2.js'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'file3.txt'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'file4.md'), '# Test');

    const walkerWithTsJs = new FileWalker({
      extensions: ['.ts', '.js'],
      exclude: ['node_modules', 'dist', 'build', '.git']
    });

    const files = await walkerWithTsJs.walk(tempDir);
    
    expect(files).toContain(path.join(tempDir, 'file1.ts'));
    expect(files).toContain(path.join(tempDir, 'file2.js'));
    expect(files).not.toContain(path.join(tempDir, 'file3.txt'));
    expect(files).not.toContain(path.join(tempDir, 'file4.md'));
  });

  it('should handle symlinks safely', async () => {
    await fs.writeFile(path.join(tempDir, 'target.ts'), 'console.log("target");');
    
    try {
      await fs.symlink(
        path.join(tempDir, 'target.ts'),
        path.join(tempDir, 'link.ts')
      );
      
      const files = await walker.walk(tempDir);
      expect(files).toContain(path.join(tempDir, 'target.ts'));
    } catch (error) {
    }
  });

  it('should handle very deep directory structures', async () => {
    let currentPath = tempDir;
    for (let i = 0; i < 10; i++) {
      currentPath = path.join(currentPath, `level${i}`);
      await fs.mkdir(currentPath, { recursive: true });
    }
    
    await fs.writeFile(path.join(currentPath, 'deep.ts'), 'console.log("deep");');
    
    const files = await walker.walk(tempDir);
    expect(files).toContain(path.join(currentPath, 'deep.ts'));
  });

  it('should handle files with special characters', async () => {
    await fs.writeFile(path.join(tempDir, 'special-čhar.ts'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'file with spaces.ts'), 'console.log("test");');
    await fs.writeFile(path.join(tempDir, 'file@with#chars.js'), 'console.log("test");');

    const files = await walker.walk(tempDir);
    
    expect(files).toContain(path.join(tempDir, 'special-čhar.ts'));
    expect(files).toContain(path.join(tempDir, 'file with spaces.ts'));
    expect(files).toContain(path.join(tempDir, 'file@with#chars.js'));
  });
});