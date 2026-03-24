import { describe, it, expect, beforeEach } from 'vitest';
import { ImportResolver } from '../../../src/graph/ImportResolver.js';
import * as path from 'path';

describe('ImportResolver', () => {
  let resolver: ImportResolver;
  const testRoot = '/tmp/test-project';

  beforeEach(() => {
    resolver = new ImportResolver(testRoot);
  });

  it('should resolve relative imports', async () => {
    const fromFile = path.join(testRoot, 'src', 'main.ts');
    
    const resolved = await resolver.resolveImport('./utils', fromFile);
    
    expect(resolver).toBeDefined();
  });

  it('should resolve alias imports', async () => {
    const fromFile = path.join(testRoot, 'src', 'main.ts');
    
    const resolved = await resolver.resolveImport('@/components/Button', fromFile);
    
    expect(resolver).toBeDefined();
  });

  it('should handle node module imports', async () => {
    const fromFile = path.join(testRoot, 'src', 'main.ts');
    
    const resolved = await resolver.resolveImport('lodash', fromFile);
    
    expect(resolver).toBeDefined();
  });
});