#!/usr/bin/env node

/**
 * Anywhere Git MCP Server
 *
 * This script runs the MCP server using tsx for TypeScript support.
 *
 * Usage:
 *   npx anywhere-git-mcp
 */

import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, "..", "src", "server", "mcp-server.ts");

// Find tsx or use npx
consttsx = process.env.TSX_PATH || "tsx";

const proc = spawn(tsx, [serverPath], {
  stdio: ["pipe", "pipe", "pipe"],
  env: process.env,
});

proc.stdout.on("data", (data) => {
  process.stdout.write(data);
});

proc.stderr.on("data", (data) => {
  process.stderr.write(data);
});

proc.on("close", (code) => {
  process.exit(code);
});

process.on("SIGINT", () => {
  proc.kill("SIGINT");
  process.exit(0);
});

process.on("SIGTERM", () => {
  proc.kill("SIGTERM");
  process.exit(0);
});
