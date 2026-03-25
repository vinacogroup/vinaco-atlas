#!/usr/bin/env node
import { Command } from "commander";
import {
  analyzeCommand,
  listCommand,
  statusCommand,
  mcpCommand,
  initCommand,
  resetCommand,
} from "./commands/index.js";
import { serveCommand } from "./commands/serve.js";

const program = new Command();

program
  .name("code-atlas")
  .description("Code intelligence engine for AI agents")
  .version("0.1.0");

program
  .command("analyze [path]")
  .description("Index a repository")
  .option("--force", "Force full re-index")
  .option("--incr", "Incremental indexing (git-diff based)")
  .action(analyzeCommand);

program
  .command("list")
  .description("List indexed repositories")
  .action(listCommand);

program
  .command("status")
  .description("Show index status")
  .action(statusCommand);

program.command("mcp").description("Start MCP server").action(mcpCommand);

program
  .command("serve")
  .description("Start HTTP server and open web dashboard")
  .option("-p, --port <port>", "Port number", "3000")
  .option("--no-open", "Do not open browser automatically")
  .action((options) => serveCommand(options));

program
  .command("init")
  .description("Initialize CodeAtlas workflow for AI provider")
  .requiredOption("-p, --provider <provider>", "Provider: cursor, opencode")
  .option("--force", "Overwrite existing rule files")
  .option("--dry-run", "Preview changes without writing")
  .action((options) =>
    initCommand({
      provider: options.provider,
      force: options.force,
      dryRun: options.dryRun,
    }),
  );

program
  .command("reset")
  .description(
    "Reset all indexed repositories (delete graph data and registry)",
  )
  .option("--confirm", "Skip confirmation warning")
  .action((options) => resetCommand({ confirm: options.confirm }));

program.parse();
