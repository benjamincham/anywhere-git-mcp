/**
 * Anywhere Git MCP Server (Service Worker)
 *
 * This Service Worker handles MCP protocol requests entirely in the browser.
 * MCP clients connect via POST requests to /mcp
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle MCP endpoint
  if (event.request.method === 'POST' && url.pathname === '/mcp') {
    event.respondWith(
      (async () => {
        try {
          const message = await event.request.json();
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
              error: { code: -32600, message: 'Invalid request' }
            }),
            { status: 400, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })()
    );
  }
});

async function handleMCPMessage(message) {
  const responseId = message.id;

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

  if (message.method === 'notifications/initialized') {
    return null;
  }

  if (message.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id: responseId,
      result: { tools: getTools() }
    };
  }

  if (message.method === 'tools/call') {
    const { name, arguments: args } = message.params || {};
    return handleToolCall(name, args, responseId);
  }

  return null;
}

function getTools() {
  return [
    { name: 'list_repositories', description: 'List all configured repositories', inputSchema: { type: 'object', properties: {} } },
    { name: 'search_code', description: 'Search for code or text', inputSchema: { type: 'object', properties: { query: { type: 'string' }, repoId: { type: 'string' } }, required: ['query'] } },
    { name: 'read_file', description: 'Read a file', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId', 'path'] } },
    { name: 'list_files', description: 'List files', inputSchema: { type: 'object', properties: { repoId: { type: 'string' }, path: { type: 'string' } }, required: ['repoId'] } },
    { name: 'clone_repository', description: 'Clone a GitHub repo', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } }
  ];
}

async function handleToolCall(name, args, id) {
  switch (name) {
    case 'list_repositories': {
      // Get repos from IndexedDB
      const repos = await getReposFromStorage();
      return { jsonrpc: '2.0', id, result: { repositories: repos } };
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
    case 'clone_repository': {
      const url = args.url;
      const urlObj = new URL(url);
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const owner = parts[0];
      const repo = parts[1];
      const repoId = `${owner}-${repo}`;

      const repos = await getReposFromStorage();
      if (!repos.find(r => r.id === repoId)) {
        repos.push({ id: repoId, name: `${owner}/${repo}`, path: repoId, type: 'remote', url });
        await saveReposToStorage(repos);
      }

      return { jsonrpc: '2.0', id, result: { message: `Added ${owner}/${repo}` } };
    }
    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
  }
}

async function getReposFromStorage() {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction('repos', 'readonly');
      const store = tx.objectStore('repos');
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveReposToStorage(repos) {
  try {
    const db = await openDB();
    const tx = db.transaction('repos', 'readwrite');
    const store = tx.objectStore('repos');
    await store.clear();
    for (const repo of repos) {
      await store.put(repo);
    }
  } catch (e) {
    console.error('Failed to save repos:', e);
  }
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('anywhere-git-mcp', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('repos')) {
        db.createObjectStore('repos', { keyPath: 'id' });
      }
    };
  });
}
