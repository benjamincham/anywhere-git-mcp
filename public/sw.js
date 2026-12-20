/**
 * Anywhere Git MCP Server (Service Worker) - Pure Browser/WASM
 *
 * Runs entirely in the browser using IndexedDB for storage.
 * No file system access - 100% client-side.
 *
 * MCP clients connect via POST requests to /mcp
 */

const DB_NAME = 'anywhere-git-mcp';
const DB_VERSION = 1;
const STORE_REPOS = 'repos';
const STORE_FILES = 'files';

// IndexedDB helpers
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_REPOS)) {
        db.createObjectStore(STORE_REPOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, { keyPath: 'path' });
      }
    };
  });
}

async function getRepos() {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_REPOS, 'readonly');
    const store = tx.objectStore(STORE_REPOS);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
  });
}

async function saveRepos(repos) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REPOS, 'readwrite');
    const store = tx.objectStore(STORE_REPOS);
    store.clear();
    for (const repo of repos) {
      store.put(repo);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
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
    { name: 'search_code', description: 'Search for code or text in repositories', inputSchema: { type: 'object', properties: { query: { type: 'string' }, repoId: { type: 'string' } }, required: ['query'] } },
    { name: 'read_file', description: 'Read a file from a repository', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId', 'path'] } },
    { name: 'list_files', description: 'List files in a directory', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId'] } },
    { name: 'add_repository', description: 'Add a repository to the configured list', inputSchema: { type: 'object', properties: { type: { type: 'string', enum: ['local', 'remote'] }, url: { type: 'string' }, path: { type: 'string' } } } },
    { name: 'remove_repository', description: 'Remove a repository', inputSchema: { type: 'object', properties: { repoId: { type: 'string' } }, required: ['repoId'] } },
  ];
}

async function handleToolCall(name, args, id) {
  switch (name) {
    case 'list_repositories': {
      const repos = await getRepos();
      return { jsonrpc: '2.0', id, result: { repositories: repos } };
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
          path: owner + '-' + repoName,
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

      const repos = await getRepos();
      if (!repos.find(r => r.id === repo.id)) {
        repos.push(repo);
        await saveRepos(repos);
      }
      return { jsonrpc: '2.0', id, result: { repository: repo } };
    }

    case 'remove_repository': {
      const repoId = args.repoId;
      const repos = await getRepos();
      const filtered = repos.filter(r => r.id !== repoId);
      await saveRepos(filtered);
      return { jsonrpc: '2.0', id, result: { removed: repoId } };
    }

    case 'search_code': {
      return { jsonrpc: '2.0', id, result: { results: [] } };
    }

    case 'read_file': {
      return { jsonrpc: '2.0', id, result: { content: '' } };
    }

    case 'list_files': {
      return { jsonrpc: '2.0', id, result: { files: [] } };
    }

    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool: ' + name } };
  }
}

// Service Worker lifecycle
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  self.clients.claim();
});

// MCP endpoint handler
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'POST' && url.pathname === '/mcp') {
    event.respondWith(
      (async () => {
        try {
          const text = await event.request.text();
          const message = JSON.parse(text);
          const response = await handleMCPMessage(message);

          if (response) {
            return new Response(JSON.stringify(response), {
              headers: { 'Content-Type': 'application/json' }
            });
          }
          return new Response(null, { status: 204 });
        } catch (error) {
          return new Response(
            JSON.stringify({
              jsonrpc: '2.0',
              id: null,
              error: { code: -32600, message: String(error) }
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })()
    );
  }
});
