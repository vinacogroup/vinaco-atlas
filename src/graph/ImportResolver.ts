import * as path from 'path';
import * as fs from 'fs/promises';

export class ImportResolver {
  private rootPath: string;
  private pathAliases: Map<string, string> = new Map();

  constructor(rootPath: string) {
    this.rootPath = rootPath;
    this.loadPathAliases();
  }

  async resolveImport(importPath: string, fromFile: string): Promise<string | null> {
    if (importPath.startsWith('.')) {
      return this.resolveRelativeImport(importPath, fromFile);
    }

    if (importPath.startsWith('@/')) {
      return this.resolveAliasImport(importPath);
    }

    return this.resolveNodeModuleImport(importPath);
  }

  private async resolveRelativeImport(importPath: string, fromFile: string): Promise<string | null> {
    const fromDir = path.dirname(fromFile);
    const resolved = path.resolve(fromDir, importPath);

    const candidates = [
      resolved,
      `${resolved}.ts`,
      `${resolved}.tsx`,
      `${resolved}.js`,
      `${resolved}.jsx`,
      path.join(resolved, 'index.ts'),
      path.join(resolved, 'index.tsx'),
      path.join(resolved, 'index.js'),
      path.join(resolved, 'index.jsx'),
    ];

    for (const candidate of candidates) {
      try {
        await fs.access(candidate);
        return candidate;
      } catch {
        continue;
      }
    }

    return null;
  }

  private resolveAliasImport(importPath: string): string | null {
    for (const [alias, aliasPath] of this.pathAliases) {
      if (importPath.startsWith(alias)) {
        const relativePath = importPath.slice(alias.length);
        return path.join(this.rootPath, aliasPath, relativePath);
      }
    }
    return null;
  }

  private resolveNodeModuleImport(importPath: string): string | null {
    return null;
  }

  private async loadPathAliases() {
    try {
      const tsconfigPath = path.join(this.rootPath, 'tsconfig.json');
      const content = await fs.readFile(tsconfigPath, 'utf-8');
      const tsconfig = JSON.parse(content);

      const paths = tsconfig.compilerOptions?.paths || {};
      const baseUrl = tsconfig.compilerOptions?.baseUrl || '.';

      for (const [alias, targets] of Object.entries(paths)) {
        const cleanAlias = alias.replace('/*', '');
        const target = (targets as string[])[0].replace('/*', '');
        this.pathAliases.set(cleanAlias, path.join(baseUrl, target));
      }
    } catch {
      this.pathAliases.set('@/', 'src');
    }
  }
}
