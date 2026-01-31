/**
 * Vite Plugin for MCP over SSE
 *
 * This plugin adds an SSE endpoint at /mcp that handles MCP protocol
 * connections from AI assistants.
 */

import { Plugin } from "vite";
import { ServerResponse } from "http";

interface MCPMessage {
  jsonrpc: string;
  id?: string | number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number; message: string };
}

class AnywhereGitMCPHandler {
  private reposDir: string;

  constructor() {
    this.reposDir = process.env.ANYWHERE_GIT_REPOS_DIR ||
      process.env.HOME
        ? `${process.env.HOME}/.anywhere-git/repos`
        : "~/.anywhere-git/repos";
  }

  private async handleListRepositories(id: string | number | undefined): Promise<MCPMessage> {
    const repos: Array<{ id: string; name: string; path: string; type: string }> = [];
    const fs = await import("fs");
    const path = await import("path");

    if (fs.existsSync(this.reposDir)) {
      const entries = fs.readdirSync(this.reposDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const repoPath = path.join(this.reposDir, entry.name);
          repos.push({
            id: entry.name,
            name: entry.name,
            path: repoPath,
            type: "local",
          });
        }
      }
    }

    return {
      jsonrpc: "2.0",
      id: id ?? undefined,
      result: { repositories: repos },
    };
  }

  private async handleCallTool(name: string, args: Record<string, unknown>, id: string | number | undefined): Promise<MCPMessage> {
    const fs = await import("fs");
    const path = await import("path");

    switch (name) {
      case "list_repositories":
        return this.handleListRepositories(id);

      case "search_code": {
        const query = args.query as string;
        const repoId = args.repoId as string | undefined;
        const results: Array<{ file: string; line: number; content: string }> = [];
        const searchDir = repoId ? path.join(this.reposDir, repoId) : this.reposDir;

        if (fs.existsSync(searchDir)) {
          const searchInDir = (dir: string) => {
            const entries = fs.readdirSync(dir, { withFileTypes: true });
            for (const entry of entries) {
              const fullPath = path.join(dir, entry.name);
              if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
                searchInDir(fullPath);
              } else if (entry.isFile()) {
                try {
                  const content = fs.readFileSync(fullPath, "utf-8");
                  const lines = content.split("\n");
                  lines.forEach((line, idx) => {
                    if (line.toLowerCase().includes(query.toLowerCase())) {
                      const relativePath = path.relative(searchDir, fullPath);
                      results.push({ file: relativePath, line: idx + 1, content: line.trim() });
                    }
                  });
                } catch {}
              }
            }
          };
          searchInDir(searchDir);
        }

        return { jsonrpc: "2.0", id: id ?? undefined, result: { results: results.slice(0, 100) } };
      }

      case "read_file": {
        const repoId = args.repoId as string;
        const filePath = args.path as string;
        const fullPath = path.join(this.reposDir, repoId, filePath);

        if (!fs.existsSync(fullPath)) {
          return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32602, message: "File not found" } };
        }

        const content = fs.readFileSync(fullPath, "utf-8");
        return { jsonrpc: "2.0", id: id ?? undefined, result: { content } };
      }

      case "list_files": {
        const repoId = args.repoId as string;
        const dirPath = (args.path as string) || ".";
        const searchPath = path.join(this.reposDir, repoId, dirPath);

        if (!fs.existsSync(searchPath)) {
          return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32602, message: "Directory not found" } };
        }

        const files: Array<{ name: string; type: string; path: string }> = [];
        const entries = fs.readdirSync(searchPath, { withFileTypes: true });
        for (const entry of entries) {
          const relativePath = path.join(dirPath, entry.name);
          files.push({ name: entry.name, type: entry.isDirectory() ? "directory" : "file", path: relativePath });
        }

        return { jsonrpc: "2.0", id: id ?? undefined, result: { files } };
      }

      case "clone_repository": {
        const url = args.url as string;
        const { execSync } = await import("child_process");

        try {
          const urlObj = new URL(url);
          if (urlObj.hostname !== "github.com") {
            return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32602, message: "Only GitHub URLs supported" } };
          }

          const parts = urlObj.pathname.split("/").filter(Boolean);
          if (parts.length < 2) {
            return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32602, message: "Invalid URL format" } };
          }

          const owner = parts[0];
          const repo = parts[1];
          const repoId = `${owner}-${repo}`;
          const destPath = path.join(this.reposDir, repoId);

          if (!fs.existsSync(this.reposDir)) {
            fs.mkdirSync(this.reposDir, { recursive: true });
          }

          if (fs.existsSync(destPath)) {
            return { jsonrpc: "2.0", id: id ?? undefined, result: { message: `Already cloned: ${owner}/${repo}` } };
          }

          execSync(`git clone "https://github.com/${owner}/${repo}.git" "${destPath}" --quiet`, {
            encoding: "utf-8",
            stdio: "pipe",
          });

          return { jsonrpc: "2.0", id: id ?? undefined, result: { message: `Cloned ${owner}/${repo}` } };
        } catch (error) {
          return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32603, message: String(error) } };
        }
      }

      default:
        return { jsonrpc: "2.0", id: id ?? undefined, error: { code: -32601, message: `Unknown tool: ${name}` } };
    }
  }

  async handleMessage(message: MCPMessage): Promise<MCPMessage | null> {
    // Ensure id is properly handled (can be string or number, undefined for notifications)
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

    if (message.method === "notifications/initialized") {
      // Notification - return null (no response)
      return null;
    }

    if (message.method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id: responseId,
        result: {
          tools: await this.getTools(),
        },
      };
    }

    if (message.method === "tools/call") {
      const { name, arguments: args } = message.params as { name: string; arguments: Record<string, unknown> };
      return this.handleCallTool(name, args, responseId);
    }

    return null;
  }

  private async getTools(): Promise<Array<{ name: string; description: string; inputSchema: Record<string, unknown> }>> {
    return [
      {
        name: "list_repositories",
        description: "List all configured repositories",
        inputSchema: { type: "object", properties: {} },
      },
      {
        name: "search_code",
        description: "Search for code or text in repositories",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "Search query" },
            repoId: { type: "string", description: "Repository ID" },
          },
          required: ["query"],
        },
      },
      {
        name: "read_file",
        description: "Read a file from a repository",
        inputSchema: {
          type: "object",
          properties: {
            repoId: { type: "string", description: "Repository ID" },
            path: { type: "string", description: "File path" },
          },
          required: ["repoId", "path"],
        },
      },
      {
        name: "list_files",
        description: "List files in a directory",
        inputSchema: {
          type: "object",
          properties: {
            repoId: { type: "string", description: "Repository ID" },
            path: { type: "string", description: "Directory path" },
          },
          required: ["repoId"],
        },
      },
      {
        name: "clone_repository",
        description: "Clone a GitHub repository",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "GitHub URL" },
          },
          required: ["url"],
        },
      },
    ];
  }
}

export function mcpSSEPlugin(): Plugin {
  const mcpHandler = new AnywhereGitMCPHandler();

  return {
    name: "anywhere-git-mcp-sse",
    configureServer(server) {
      // Use Vite's middlewares to handle /mcp
      server.middlewares.use("/mcp", async (req, res) => {
        // Handle CORS preflight first
        if (req.method === "OPTIONS") {
          res.setHeader("Access-Control-Allow-Origin", "*");
          res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
          res.setHeader("Access-Control-Allow-Headers", "Content-Type");
          res.writeHead(204);
          res.end();
          return;
        }

        // GET: SSE streaming connection
        if (req.method === "GET") {
          if (res.headersSent) return;

          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("Connection", "keep-alive");
          res.setHeader("Access-Control-Allow-Origin", "*");

          // Send initial connection event with session id
          const sessionId = Date.now().toString(36);
          res.write(`event: connection\ndata: ${JSON.stringify({ sessionId })}\n\n`);

          let messageBuffer = "";

          const sendMessage = (message: MCPMessage) => {
            if (res.writable) {
              // Wrap in SSE message event
              res.write(`event: message\ndata: ${JSON.stringify(message)}\n\n`);
            }
          };

          const processMessage = async (data: string) => {
            try {
              const message = JSON.parse(data) as MCPMessage;
              const response = await mcpHandler.handleMessage(message);
              if (response) {
                sendMessage(response);
              }
            } catch (error) {
              console.error("MCP message error:", error);
            }
          };

          req.on("data", (chunk) => {
            messageBuffer += chunk.toString();
            const lines = messageBuffer.split("\n");
            messageBuffer = lines.pop() || "";

            for (const line of lines) {
              if (line.trim()) {
                processMessage(line);
              }
            }
          });

          req.on("end", () => {
            if (messageBuffer.trim()) {
              processMessage(messageBuffer);
            }
          });

          // Keep connection alive with ping comments
          const keepAlive = setInterval(() => {
            if (res.writable) {
              res.write(`: keepalive\n\n`);
            }
          }, 15000);

          res.on("close", () => {
            clearInterval(keepAlive);
          });
          return;
        }

        // POST: JSON-RPC message - respond with direct JSON, not SSE
        if (req.method === "POST") {
          if (res.headersSent) return;

          // Set CORS headers for JSON response
          res.setHeader("Access-Control-Allow-Origin", "*");
          res.setHeader("Content-Type", "application/json");

          let body = "";

          req.on("data", (chunk) => {
            body += chunk.toString();
          });

          req.on("end", async () => {
            try {
              const message = JSON.parse(body) as MCPMessage;
              const response = await mcpHandler.handleMessage(message);

              if (response) {
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify(response));
              } else {
                res.writeHead(204);
                res.end();
              }
            } catch (error) {
              console.error("MCP message error:", error);
              res.writeHead(400, { "Content-Type": "application/json" });
              res.end(JSON.stringify({
                jsonrpc: "2.0",
                id: null,
                error: { code: -32600, message: "Invalid JSON-RPC request" }
              }));
            }
          });

          req.on("error", (error) => {
            console.error("Request error:", error);
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({
              jsonrpc: "2.0",
              id: null,
              error: { code: -32600, message: "Request error" }
            }));
          });
          return;
        }
      });
    },
  };
}
