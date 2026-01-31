/**
 * Anywhere Git MCP Server
 *
 * Local MCP server that provides tools for browsing and searching
 * local and remote git repositories.
 *
 * Usage:
 *   npx anywhere-git-mcp
 *
 * Environment Variables:
 *   ANYWHERE_GIT_PORT - Port for SSE server (default: 3001)
 *   ANYWHERE_GIT_REPOS_DIR - Directory containing git repos (default: ~/.anywhere-git/repos)
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { parse } from "path";
import fs from "fs";
import path from "path";

// Server implementation
class AnywhereGitMCPServer {
  private server: Server;
  private reposDir: string;

  constructor() {
    this.server = new Server(
      {
        name: "anywhere-git-mcp",
        version: "1.0.0",
      },
      {
        capabilities: {
          tools: {},
        },
      },
    );
    this.reposDir =
      process.env.ANYWHERE_GIT_REPOS_DIR ||
      path.join(process.env.HOME || "~", ".anywhere-git", "repos");

    this.setupHandlers();
  }

  private setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: "list_repositories",
            description: "List all configured repositories",
            inputSchema: {
              type: "object",
              properties: {},
            },
          },
          {
            name: "search_code",
            description: "Search for code or text in repositories",
            inputSchema: {
              type: "object",
              properties: {
                query: {
                  type: "string",
                  description: "Search query",
                },
                repoId: {
                  type: "string",
                  description:
                    "Repository ID to search (optional, searches all if not provided)",
                },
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
                repoId: {
                  type: "string",
                  description: "Repository ID",
                },
                path: {
                  type: "string",
                  description: "File path relative to repository root",
                },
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
                repoId: {
                  type: "string",
                  description: "Repository ID",
                },
                path: {
                  type: "string",
                  description: "Directory path (default: root)",
                },
              },
              required: ["repoId"],
            },
          },
          {
            name: "clone_repository",
            description: "Clone a remote GitHub repository for local use",
            inputSchema: {
              type: "object",
              properties: {
                url: {
                  type: "string",
                  description:
                    "GitHub repository URL (e.g., github.com/owner/repo)",
                },
              },
              required: ["url"],
            },
          },
        ],
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "list_repositories":
            return await this.listRepositories();
          case "search_code":
            return await this.searchCode(args.query, args.repoId);
          case "read_file":
            return await this.readFile(args.repoId, args.path);
          case "list_files":
            return await this.listFiles(args.repoId, args.path);
          case "clone_repository":
            return await this.cloneRepository(args.url);
          default:
            return {
              content: [
                {
                  type: "text",
                  text: `Unknown tool: ${name}`,
                },
              ],
            };
        }
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    });
  }

  private async listRepositories() {
    const repos: Array<{
      id: string;
      name: string;
      path: string;
      type: string;
    }> = [];

    // Check repos directory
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
      content: [
        {
          type: "text",
          text: JSON.stringify({ repositories: repos }, null, 2),
        },
      ],
    };
  }

  private async searchCode(query: string, repoId?: string) {
    const results: Array<{ file: string; line: number; content: string }> = [];

    const searchDir = repoId ? path.join(this.reposDir, repoId) : this.reposDir;

    if (!fs.existsSync(searchDir)) {
      return {
        content: [
          {
            type: "text",
            text: `Repository not found: ${repoId || searchDir}`,
          },
        ],
      };
    }

    // Simple recursive file search
    const searchInDir = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (
          entry.isDirectory() &&
          !entry.name.startsWith(".") &&
          entry.name !== "node_modules"
        ) {
          searchInDir(fullPath);
        } else if (
          entry.isFile() &&
          (entry.name.endsWith(".ts") ||
            entry.name.endsWith(".tsx") ||
            entry.name.endsWith(".js"))
        ) {
          try {
            const content = fs.readFileSync(fullPath, "utf-8");
            const lines = content.split("\n");
            lines.forEach((line, idx) => {
              if (line.toLowerCase().includes(query.toLowerCase())) {
                const relativePath = path.relative(searchDir, fullPath);
                results.push({
                  file: relativePath,
                  line: idx + 1,
                  content: line.trim(),
                });
              }
            });
          } catch (e) {
            // Skip unreadable files
          }
        }
      }
    };

    searchInDir(searchDir);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ results: results.slice(0, 100) }, null, 2),
        },
      ],
    };
  }

  private async readFile(repoId: string, filePath: string) {
    const repoPath = path.join(this.reposDir, repoId);
    const fullPath = path.join(repoPath, filePath);

    if (!fs.existsSync(fullPath)) {
      return {
        content: [
          {
            type: "text",
            text: `File not found: ${filePath}`,
          },
        ],
      };
    }

    const content = fs.readFileSync(fullPath, "utf-8");

    return {
      content: [
        {
          type: "text",
          text: content,
        },
      ],
    };
  }

  private async listFiles(repoId: string, dirPath: string = ".") {
    const repoPath = path.join(this.reposDir, repoId);
    const searchPath = path.join(repoPath, dirPath);

    if (!fs.existsSync(searchPath)) {
      return {
        content: [
          {
            type: "text",
            text: `Directory not found: ${dirPath}`,
          },
        ],
      };
    }

    const files: Array<{
      name: string;
      type: "file" | "directory";
      path: string;
    }> = [];
    const entries = fs.readdirSync(searchPath, { withFileTypes: true });

    for (const entry of entries) {
      const relativePath = path.join(dirPath, entry.name);
      files.push({
        name: entry.name,
        type: entry.isDirectory() ? "directory" : "file",
        path: relativePath,
      });
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ files }, null, 2),
        },
      ],
    };
  }

  private async cloneRepository(url: string) {
    // Parse GitHub URL
    const urlObj = new URL(url);
    if (urlObj.hostname !== "github.com") {
      return {
        content: [
          {
            type: "text",
            text: "Only GitHub repositories are supported for cloning",
          },
        ],
      };
    }

    const parts = urlObj.pathname.split("/").filter(Boolean);
    if (parts.length < 2) {
      return {
        content: [
          {
            type: "text",
            text: "Invalid GitHub URL format",
          },
        ],
      };
    }

    const owner = parts[0];
    const repo = parts[1];
    const repoId = `${owner}-${repo}`;
    const destPath = path.join(this.reposDir, repoId);

    // Create repos directory if needed
    if (!fs.existsSync(this.reposDir)) {
      fs.mkdirSync(this.reposDir, { recursive: true });
    }

    // Check if already cloned
    if (fs.existsSync(destPath)) {
      return {
        content: [
          {
            type: "text",
            text: `Repository already cloned: ${owner}/${repo}`,
          },
        ],
      };
    }

    // Clone using git
    const { execSync } = await import("child_process");
    const cloneUrl = `https://github.com/${owner}/${repo}.git`;

    try {
      execSync(`git clone "${cloneUrl}" "${destPath}" --quiet`, {
        encoding: "utf-8",
        stdio: "pipe",
      });

      return {
        content: [
          {
            type: "text",
            text: `Successfully cloned ${owner}/${repo} to ${destPath}`,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to clone repository: ${error}`,
          },
        ],
      };
    }
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("Anywhere Git MCP Server running on stdio");
  }
}

// Run the server
const server = new AnywhereGitMCPServer();
server.run().catch(console.error);
