import * as fs from "fs/promises";
import { FileWalker } from "../../parser/FileWalker.js";
import { TreeSitterParser } from "../../parser/TreeSitterParser.js";
import { SymbolExtractor } from "../../parser/SymbolExtractor.js";
import { GraphBuilder } from "../../graph/GraphBuilder.js";
import { StorageManager } from "../../graph/storage/StorageManager.js";
import { startMCPServer } from "../../mcp/server.js";
export { initCommand } from "./init.js";
export { serveCommand } from "./serve.js";
export { resetCommand } from "./reset.js";

export async function analyzeCommand(path: string, options: any) {
  console.log(`🔍 Analyzing ${path}...`);

  const walker = new FileWalker();
  const filePaths = await walker.walk(path);
  console.log(`📁 Found ${filePaths.length} files`);

  const parser = new TreeSitterParser();
  const extractor = new SymbolExtractor();
  const parsedFiles = [];

  for (const filePath of filePaths) {
    try {
      const sourceCode = await fs.readFile(filePath, "utf-8");
      const trees =
        typeof (parser as any).parseMultiple === "function"
          ? (parser as any).parseMultiple(sourceCode, filePath)
          : (() => {
              const tree = parser.parse(sourceCode, filePath);
              return tree ? [tree] : [];
            })();

      if (trees.length === 0) continue;

      let allSymbols: any[] = [];
      let allImports: any[] = [];
      let allExports: any[] = [];

      for (const tree of trees) {
        allSymbols = allSymbols.concat(
          extractor.extractSymbols(tree, filePath),
        );
        allImports = allImports.concat(
          extractor.extractImports(tree, filePath),
        );
        allExports = allExports.concat(
          extractor.extractExports(tree, filePath),
        );
      }

      parsedFiles.push({
        filePath,
        symbols: allSymbols,
        imports: allImports,
        exports: allExports,
      });
    } catch (error: any) {
      console.warn(`⚠️  Failed to parse ${filePath}: ${error.message}`);
    }
  }

  console.log(
    `📊 Extracted ${parsedFiles.flatMap((f) => f.symbols).length} symbols`,
  );

  const builder = new GraphBuilder(path);
  const graph = await builder.build(parsedFiles);
  console.log(
    `🔗 Built graph with ${graph.nodes.size} nodes and ${graph.edges.length} edges`,
  );

  const storageManager = new StorageManager("~/.code-atlas/registry.json");
  await storageManager.saveGraph(path, graph);

  console.log(`✅ Indexed ${path} successfully`);
}

export async function listCommand() {
  const storageManager = new StorageManager("~/.code-atlas/registry.json");
  const repos = await storageManager.listRepos();

  console.log("📋 Indexed repositories:");
  if (repos.length === 0) {
    console.log("No repositories indexed yet.");
  } else {
    for (const repo of repos) {
      console.log(
        `- ${repo.name} (${repo.symbolCount} symbols, ${repo.fileCount} files)`,
      );
    }
  }
}

export async function statusCommand() {
  console.log("📊 Index status:");
  console.log("(Not implemented yet)");
}

export async function mcpCommand() {
  await startMCPServer();
}
