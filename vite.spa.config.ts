import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import bodyParser from 'body-parser';

// Dev-only MCP HTTP server plugin
const mcpDevPlugin = (): Plugin => ({
  name: 'mcp-dev-server',
  configureServer(server) {
    // Use body-parser middleware
    server.middlewares.use(bodyParser.json());
    // Add MCP endpoint
    server.middlewares.use('/mcp', async (req: any, res: any) => {
      try {
        const response = await handleMCPMessage(req.body);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(response));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({ jsonrpc: '2.0', error: { message: String(error) } }));
      }
    });
  }
});

// Simple in-memory storage for dev
const repos = new Map<string, object>();

async function handleMCPMessage(message: any) {
  const responseId = message.id;

  if (message.method === 'initialize') {
    return {
      jsonrpc: '2.0', id: responseId,
      result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'anywhere-git-mcp', version: '1.0.0' } }
    };
  }

  if (message.method === 'tools/list') {
    return { jsonrpc: '2.0', id: responseId, result: { tools: getTools() } };
  }

  if (message.method === 'tools/call') {
    const { name, arguments: args } = message.params || {};
    return handleToolCall(name, args, responseId);
  }

  return null;
}

function getTools() {
  return [
    { name: 'list_repositories', description: 'List repositories', inputSchema: { type: 'object', properties: {} } },
    { name: 'add_repository', description: 'Add repository', inputSchema: { type: 'object', properties: { type: { type: 'string' }, url: { type: 'string' } } } },
    { name: 'remove_repository', description: 'Remove repository', inputSchema: { type: 'object', properties: { repoId: { type: 'string' } } } },
  ];
}

function handleToolCall(name: string, args: any, id: any) {
  switch (name) {
    case 'list_repositories':
      return { jsonrpc: '2.0', id, result: { repositories: Array.from(repos.values()) } };
    case 'add_repository':
      const url = args.url;
      const parts = url?.split('/').filter(Boolean) || [];
      const repo = { id: parts.slice(-2).join('-'), name: parts.slice(-2).join('/'), url, type: 'remote', addedAt: Date.now() };
      repos.set(repo.id, repo);
      return { jsonrpc: '2.0', id, result: { repository: repo } };
    case 'remove_repository':
      repos.delete(args.repoId);
      return { jsonrpc: '2.0', id, result: { removed: args.repoId } };
    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool' } };
  }
}

export default defineConfig({
  plugins: [react(), tsconfigPaths(), mcpDevPlugin()],
  build: { outDir: "build/client", emptyOutDir: true },
  appType: "spa",
});
