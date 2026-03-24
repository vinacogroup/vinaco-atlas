import * as fs from 'fs/promises';
import * as path from 'path';

export interface FileWalkerOptions {
  extensions: string[];
  exclude: string[];
  maxDepth?: number;
}

export class FileWalker {
  private options: FileWalkerOptions;

  constructor(options?: Partial<FileWalkerOptions>) {
    this.options = {
      extensions: options?.extensions || ['.ts', '.tsx', '.js', '.jsx'],
      exclude: options?.exclude || ['node_modules', 'dist', 'build', '.git'],
      maxDepth: options?.maxDepth,
    };
  }

  async walk(rootPath: string): Promise<string[]> {
    const files: string[] = [];
    await this.walkRecursive(rootPath, files, 0);
    return files;
  }

  private async walkRecursive(
    currentPath: string,
    files: string[],
    depth: number
  ): Promise<void> {
    if (this.options.maxDepth && depth > this.options.maxDepth) {
      return;
    }

    const stats = await fs.stat(currentPath);

    if (stats.isFile()) {
      if (this.shouldIncludeFile(currentPath)) {
        files.push(currentPath);
      }
      return;
    }

    if (stats.isDirectory()) {
      if (this.shouldExcludeDirectory(currentPath)) {
        return;
      }

      const entries = await fs.readdir(currentPath);

      for (const entry of entries) {
        const fullPath = path.join(currentPath, entry);
        await this.walkRecursive(fullPath, files, depth + 1);
      }
    }
  }

  private shouldIncludeFile(filePath: string): boolean {
    const ext = path.extname(filePath);
    return this.options.extensions.includes(ext);
  }

  private shouldExcludeDirectory(dirPath: string): boolean {
    const dirName = path.basename(dirPath);
    return this.options.exclude.some(excluded => dirName === excluded);
  }
}
