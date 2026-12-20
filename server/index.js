/**
 * Node.js MCP Server for anywhere-git-mcp
 * Supports local git repositories
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, promises as fs } from 'fs';
import { createServer } from 'http';
import { exec, execSync } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const execAsync = promisify(exec);

const PORT = process.env.PORT || 3001;
const STORAGE_FILE = process.env.STORAGE_FILE || './data/repos.json';
const REPOS_DIR = process.env.REPOS_DIR || './data/repos';

// Ensure repos directory exists
if (!existsSync(REPOS_DIR)) {
  mkdirSync(REPOS_DIR, { recursive: true });
}

// Simple in-memory storage (can use file for persistence)
const repos = new Map();

// Load existing repos from file
function loadRepos() {
  if (existsSync(STORAGE_FILE)) {
    try {
      const data = JSON.parse(readFileSync(STORAGE_FILE, 'utf-8'));
      for (const repo of data) {
        repos.set(repo.id, repo);
      }
      console.log(`Loaded ${repos.size} repos from ${STORAGE_FILE}`);
    } catch (e) {
      console.log('Starting with empty repos');
    }
  }
}

// Save repos to file
function saveRepos() {
  try {
    const data = Array.from(repos.values());
    writeFileSync(STORAGE_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Failed to save repos:', e.message);
  }
}

// Get repo local path
function getRepoPath(repo) {
  if (repo.type === 'local') {
    return repo.path;
  }
  return path.join(REPOS_DIR, repo.id);
}

// Run git command
async function git(repoPath, ...args) {
  const { stdout, stderr } = await execAsync('git ' + args.join(' '), {
    cwd: repoPath,
    maxBuffer: 10 * 1024 * 1024 // 10MB
  });
  return stdout;
}

// Clone repository
async function cloneRepo(url, repoId) {
  const destPath = path.join(REPOS_DIR, repoId);

  if (existsSync(destPath)) {
    // Pull latest changes
    await git(destPath, 'fetch', '--all');
    await git(destPath, 'reset', '--hard', 'origin/main');
    return destPath;
  }

  // Clone
  await execAsync(`git clone ${url} ${destPath}`, {
    maxBuffer: 100 * 1024 * 100 // 100MB
  });

  return destPath;
}

// MCP Message Handler
async function handleMCPMessage(message) {
  const responseId = message.id;

  // Initialize
  if (message.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: responseId,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'anywhere-git-mcp', version: '1.0.0' }
      }
    };
  }

  // Notifications - no response
  if (message.method && message.method.startsWith('notifications/')) {
    return null;
  }

  // List tools
  if (message.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id: responseId,
      result: { tools: getTools() }
    };
  }

  // Tool calls
  if (message.method === 'tools/call') {
    const { name, arguments: args } = message.params || {};
    return handleToolCall(name, args, responseId);
  }

  return null;
}

function getTools() {
  return [
    { name: 'list_repositories', description: 'List all configured repositories', inputSchema: { type: 'object', properties: {} } },
    { name: 'clone_repository', description: 'Clone a repository to local storage', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
    { name: 'search_code', description: 'Search for code or text in repositories', inputSchema: { type: 'object', properties: { query: { type: 'string' }, repoId: { type: 'string' }, path: { type: 'string' } }, required: ['query'] } },
    { name: 'read_file', description: 'Read a file from a repository', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId', 'path'] } },
    { name: 'list_files', description: 'List files in a directory', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId'] } },
    { name: 'add_repository', description: 'Add a repository to the configured list', inputSchema: { type: 'object', properties: { type: { type: 'string', enum: ['local', 'remote'] }, url: { type: 'string' }, path: { type: 'string' } } } },
    { name: 'remove_repository', description: 'Remove a repository', inputSchema: { type: 'object', properties: { repoId: { type: 'string' } }, required: ['repoId'] } },
  ];
}

async function handleToolCall(name, args, id) {
  switch (name) {
    case 'list_repositories':
      return { jsonrpc: '2.0', id, result: { repositories: Array.from(repos.values()) } };

    case 'clone_repository': {
      const url = args.url;
      const urlObj = new URL(url);
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const owner = parts[0];
      const repoName = parts[1];
      const repoId = owner + '-' + repoName;

      console.log(`Cloning ${url} to ${repoId}...`);

      const localPath = await cloneRepo(url, repoId);

      const repo = {
        id: repoId,
        name: owner + '/' + repoName,
        path: localPath,
        type: 'remote',
        url: url,
        addedAt: Date.now()
      };

      repos.set(repoId, repo);
      saveRepos();

      return { jsonrpc: '2.0', id, result: { repository: repo, localPath } };
    }

    case 'add_repository': {
      const type = args.type || 'remote';
      let repo;

      if (type === 'remote' && args.url) {
        const url = args.url;
        const urlObj = new URL(url);
        const parts = urlObj.pathname.split('/').filter(Boolean);
        const owner = parts[0];
        const repoName = parts[1];
        repo = {
          id: owner + '-' + repoName,
          name: owner + '/' + repoName,
          path: path.join(REPOS_DIR, owner + '-' + repoName),
          type: 'remote',
          url: url,
          addedAt: Date.now()
        };
      } else if (args.path) {
        const fullPath = args.path;
        const pathParts = fullPath.split('/');
        const dirName = pathParts[pathParts.length - 1] || fullPath;
        repo = {
          id: dirName,
          name: dirName,
          path: fullPath,
          type: 'local',
          addedAt: Date.now()
        };
      } else {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Either url or path required' } };
      }

      if (!repos.has(repo.id)) {
        repos.set(repo.id, repo);
        saveRepos();
      }
      return { jsonrpc: '2.0', id, result: { repository: repo } };
    }

    case 'remove_repository': {
      const repoId = args.repoId;
      repos.delete(repoId);
      saveRepos();
      return { jsonrpc: '2.0', id, result: { removed: repoId } };
    }

    case 'list_files': {
      const repo = repos.get(args.repoId);
      if (!repo) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Repository not found' } };
      }

      const repoPath = getRepoPath(repo);
      const dirPath = args.path ? path.join(repoPath, args.path) : repoPath;

      if (!existsSync(dirPath)) {
        return { jsonrpc: '2.0', id, result: { files: [] } };
      }

      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      const files = entries.map(e => ({
        name: e.name,
        path: args.path ? path.join(args.path, e.name) : e.name,
        type: e.isDirectory() ? 'directory' : 'file'
      }));

      return { jsonrpc: '2.0', id, result: { files } };
    }

    case 'read_file': {
      const repo = repos.get(args.repoId);
      if (!repo) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Repository not found' } };
      }

      const filePath = path.join(getRepoPath(repo), args.path);

      if (!existsSync(filePath)) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'File not found' } };
      }

      const content = readFileSync(filePath, 'utf-8');
      return { jsonrpc: '2.0', id, result: { content, path: args.path } };
    }

    case 'search_code': {
      const repo = repos.get(args.repoId);
      if (!repo) {
        return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Repository not found' } };
      }

      const repoPath = getRepoPath(repo);
      const searchPath = args.path ? path.join(repoPath, args.path) : repoPath;

      try {
        const results = [];
        const query = args.query;

        // Use git grep for fast searching
        const output = await execAsync(`git grep -n "${query.replace(/"/g, '\\"')}"`, {
          cwd: searchPath
        });

        for (const line of output.stdout.split('\n').filter(Boolean)) {
          const match = line.match(/^(.+):(\d+):(.+)$/);
          if (match) {
            results.push({
              file: match[1],
              line: parseInt(match[2]),
              content: match[3]
            });
          }
        }

        return { jsonrpc: '2.0', id, result: { results } };
      } catch (e) {
        // No matches or error
        return { jsonrpc: '2.0', id, result: { results: [] } };
      }
    }

    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool: ' + name } };
  }
}

// HTTP Server
const server = createServer(async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/mcp') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const message = JSON.parse(body);
        const response = await handleMCPMessage(message);

        res.setHeader('Content-Type', 'application/json');
        if (response) {
          res.writeHead(200);
          res.end(JSON.stringify(response));
        } else {
          res.writeHead(204);
          res.end();
        }
      } catch (error) {
        res.writeHead(400);
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32600, message: String(error) }
        }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

loadRepos();
server.listen(PORT, () => {
  console.log(`MCP server running at http://localhost:${PORT}/mcp`);
  console.log(`Repos stored in: ${REPOS_DIR}`);
});
