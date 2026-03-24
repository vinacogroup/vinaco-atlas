import { Command } from 'commander';
import { analyzeCommand, listCommand, statusCommand, mcpCommand } from './commands/index.js';

const program = new Command();

program
  .name('code-atlas')
  .description('Code intelligence engine for AI agents')
  .version('0.1.0');

program
  .command('analyze [path]')
  .description('Index a repository')
  .option('--force', 'Force full re-index')
  .option('--incr', 'Incremental indexing (git-diff based)')
  .action(analyzeCommand);

program
  .command('list')
  .description('List indexed repositories')
  .action(listCommand);

program
  .command('status')
  .description('Show index status')
  .action(statusCommand);

program
  .command('mcp')
  .description('Start MCP server')
  .action(mcpCommand);

program.parse();
