import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { IncomingMessage, ServerResponse } from "http";

// MCP Handler for development mode
const mcpDevHandler = async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url || "", `http://${req.headers.host}`);

  if (req.method === "POST" && url.pathname === "/mcp") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", "application/json");

    let body = "";
    req.on("data", (chunk) => { body += chunk.toString(); });
    req.on("end", async () => {
      try {
        const message = JSON.parse(body);
        const response = await handleDevMCP(message);
        res.end(JSON.stringify(response));
      } catch (error) {
        res.statusCode = 400;
        res.end(JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid request" }
        }));
      }
    });
    return true;
  }
  return false;
};

// Dev MCP message handler
async function handleDevMCP(message: any): Promise<any> {
  const responseId = message.id;

  if (message.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id: responseId,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "anywhere-git-mcp", version: "1.0.0" },
      },
    };
  }

  if (message.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id: responseId,
      result: { tools: getDevTools() },
    };
  }

  if (message.method === "tools/call") {
    const { name, arguments: args } = message.params || {};
    return handleDevToolCall(name, args, responseId);
  }

  return null;
}

function getDevTools() {
  return [
    { name: "list_repositories", description: "List all configured repositories", inputSchema: { type: "object", properties: {} } },
    { name: "search_code", description: "Search for code or text", inputSchema: { type: "object", properties: { query: { type: "string" }, repoId: { type: "string" } }, required: ["query"] } },
    { name: "read_file", description: "Read a file", inputSchema: { type: "object", properties: { repoId: { type: "string" }, path: { type: "string" } }, required: ["repoId", "path"] } },
    { name: "list_files", description: "List files", inputSchema: { type: "object", properties: { repoId: { type: "string" }, path: { type: "string" } }, required: ["repoId"] } },
    { name: "clone_repository", description: "Clone a GitHub repo", inputSchema: { type: "object", properties: { url: { type: "string" } }, required: ["url"] } },
  ];
}

async function handleDevToolCall(name: string, args: any, id?: string | number): Promise<any> {
  switch (name) {
    case "list_repositories": {
      // Try to read repos from localStorage
      if (typeof localStorage !== "undefined") {
        const saved = localStorage.getItem("anywhere-git-repos");
        if (saved) {
          const repos = JSON.parse(saved);
          return { jsonrpc: "2.0", id, result: { repositories: repos } };
        }
      }
      return { jsonrpc: "2.0", id, result: { repositories: [] } };
    }
    default:
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } };
  }
}

// Vite plugin for MCP endpoint in development
function mcpDevPlugin(): Plugin {
  return {
    name: "anywhere-git-mcp-dev",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || "", `http://${req.headers.host}`);
        if (req.method === "POST" && url.pathname === "/mcp") {
          res.setHeader("Access-Control-Allow-Origin", "*");
          res.setHeader("Content-Type", "application/json");

          let body = "";
          req.on("data", (chunk) => { body += chunk.toString(); });
          req.on("end", async () => {
            try {
              const message = JSON.parse(body);
              const response = await handleDevMCP(message);
              if (response) {
                res.end(JSON.stringify(response));
              } else {
                res.statusCode = 204;
                res.end();
              }
            } catch (error) {
              res.statusCode = 400;
              res.end(JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32600, message: "Invalid request" }
              }));
            }
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    mcpDevPlugin(),
  ],
  build: {
    outDir: "build/client",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: "/Users/benjamincham/projects/anywhere-git-mcp/index.html"
      }
    }
  },
  appType: "spa",
});
