import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema } from '@modelcontextprotocol/sdk/schema.js';

const server = new Server({
  name: 'code-atlas',
  version: '0.1.0',
}, {
  capabilities: {
    tools: {},
    resources: {},
    prompts: {},
  },
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'list_repos',
      description: 'List all indexed repositories',
      inputSchema: { type: 'object', properties: {} }
    },
    {
      name: 'query',
      description: 'Hybrid search (keyword + semantic + graph)',
      inputSchema: { 
        type: 'object', 
        properties: {
          query: { type: 'string', description: 'Search query' },
          repo: { type: 'string', description: 'Repository name (optional)' },
          limit: { type: 'number', description: 'Result limit (optional)' }
        },
        required: ['query']
      }
    },
    {
      name: 'context',
      description: '360° view of a symbol',
      inputSchema: { 
        type: 'object', 
        properties: {
          name: { type: 'string', description: 'Symbol name' },
          repo: { type: 'string', description: 'Repository name (optional)' }
        },
        required: ['name']
      }
    },
    {
      name: 'impact',
      description: 'Blast radius analysis',
      inputSchema: { 
        type: 'object', 
        properties: {
          target: { type: 'string', description: 'Target symbol' },
          direction: { type: 'string', description: 'Direction: upstream/downstream' },
          minConfidence: { type: 'number', description: 'Minimum confidence' },
          repo: { type: 'string', description: 'Repository name (optional)' }
        },
        required: ['target']
      }
    },
    {
      name: 'detect_changes',
      description: 'Pre-commit impact analysis',
      inputSchema: { 
        type: 'object', 
        properties: {
          scope: { type: 'string', description: 'Scope of changes' },
          repo: { type: 'string', description: 'Repository name (optional)' }
        }
      }
    },
    {
      name: 'rename',
      description: 'Multi-file coordinated rename',
      inputSchema: { 
        type: 'object', 
        properties: {
          oldName: { type: 'string', description: 'Old symbol name' },
          newName: { type: 'string', description: 'New symbol name' },
          repo: { type: 'string', description: 'Repository name (optional)' },
          dryRun: { type: 'boolean', description: 'Dry run mode' }
        },
        required: ['oldName', 'newName']
      }
    },
    {
      name: 'cypher',
      description: 'Raw graph queries',
      inputSchema: { 
        type: 'object', 
        properties: {
          query: { type: 'string', description: 'Cypher query' },
          repo: { type: 'string', description: 'Repository name (optional)' }
        },
        required: ['query']
      }
    }
  ]
}));

const transport = new StdioServerTransport();
await server.connect(transport);
