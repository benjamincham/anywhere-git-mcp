# ADR-001: Pure Client-Side Architecture (Web + WASM MCP Server)

## Status

Accepted

## Context

We need to build a Git documentation browser that operates entirely in the browser without a backend server. Users should be able to:
- Clone remote Git repositories containing documentation
- Browse local Git repositories
- Search through documentation using semantic search
- Chat with an AI assistant about the documentation content

Additionally, the application should be usable as an MCP server for AI assistants (VS Code, Cursor, Kiro, etc.).

## Decision

We will use a **pure client-side architecture** where everything runs in the browser:

### Web Application (Pure Static/WASM)

The web UI is a purely static application served from any static hosting (GitHub Pages, Cloudflare Pages, Netlify, etc.):

- **No Node.js server** - ever
- **WASM-powered** git operations via isomorphic-git
- **LightningFS** for WebAssembly filesystem
- **Transformers.js** for embeddings and semantic search
- **localStorage/IndexedDB** for persistence
- **Service Worker** for offline capability and MCP endpoint

### MCP Server (WASM in Service Worker)

The MCP server runs as a **Service Worker** that intercepts requests to `/mcp`:

- Handles MCP JSON-RPC protocol via HTTP POST
- Uses isomorphic-git for git operations
- Runs entirely in the browser (WASM)
- No external server required

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      User's Browser                         │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Service Worker (MCP Server + Offline Support)      │   │
│  │                                                     │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │  MCP Protocol Handler                       │   │   │
│  │  │  - Intercepts POST /mcp requests            │   │   │
│  │  │  - Handles JSON-RPC messages                │   │   │
│  │  │  - Returns JSON responses                   │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  │                                                     │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │  Git Operations (WASM)                      │   │   │
│  │  │  - isomorphic-git for clone, fetch, log     │   │   │
│  │  │  - LightningFS for filesystem               │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  │                                                     │   │
│  │  ┌─────────────────────────────────────────────┐   │   │
│  │  │  Embeddings (WASM)                          │   │   │
│  │  │  - Transformers.js for semantic search      │   │   │
│  │  └─────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                         │                                   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Main Thread (Web UI)                               │   │
│  │  - React SPA with repository management UI          │   │
│  │  - Communicates with Service Worker via postMessage │   │
│  │  - localStorage/IndexedDB for persistence           │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## How MCP Clients Connect

MCP clients connect via **HTTP POST** to the hosted URL:

```json
// Client POSTs JSON-RPC message
POST /mcp
Content-Type: application/json

{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {...}}

// Service Worker responds
HTTP/1.1 200 OK
Content-Type: application/json

{"jsonrpc": "2.0", "id": 1, "result": {...}}
```

## Consequences

### Positive

- **Zero server costs**: No backend infrastructure required
- **Privacy**: All data stays on user's machine
- **Offline capable**: Works without internet after initial load
- **Instant updates**: No deployment pipeline needed
- **Cross-platform**: Works on any device with a modern browser
- **Pure WASM**: Git operations, embeddings all run in browser
- **No Node.js required**: Users don't need Node.js installed

### Negative

- **Limited by browser memory**: Large repositories may cause performance issues
- **No server-side indexing**: Initial search may be slower than server-based solutions
- **Browser compatibility**: Must support Service Worker, WASM, SharedArrayBuffer
- **CORS restrictions**: Cannot clone from arbitrary Git hosts without CORS proxy
- **Ephemeral in some browsers**: Service Workers may be cleared when browser closes

## Technical Requirements

1. Browser must support:
   - Service Workers
   - SharedArrayBuffer (for LightningFS) - requires COOP/COEP headers
   - Web Workers (for embeddings)
   - File System Access API (for local repos)
   - IndexedDB (for vector storage)

2. Server must send COOP/COEP headers for SharedArrayBuffer support:
   ```
   Cross-Origin-Opener-Policy: same-origin
   Cross-Origin-Embedder-Policy: require-corp
   ```

3. Hosting must support Service Workers (GitHub Pages, Cloudflare Pages, Netlify)

## Related Decisions

- ADR-002: isomorphic-git for browser Git operations
- ADR-003: EntityDB for vector storage
- ADR-004: File System Access API for local repos
- ADR-005: Transformers.js for embeddings
- ADR-006: SPA mode (no SSR)

## Implementation

### Project Structure

```
web/
├── index.html              # Static entry point
├── sw.js                   # Service Worker (MCP Server)
├── app/
│   ├── spa-entry.tsx       # React SPA (no SSR)
│   ├── components/         # UI components
│   └── lib/               # Browser utilities
├── src/
│   └── lib/
│       ├── git/           # isomorphic-git wrappers
│       ├── fs/            # LightningFS
│       └── vector/        # Transformers.js embeddings
├── vite.config.ts          # Vite SPA configuration
└── public/
    └── _headers            # Cloudflare Pages headers
```

### Service Worker (MCP Server)

```typescript
// sw.js - Handles MCP protocol and git operations
self.addEventListener('fetch', (event) => {
  if (event.request.method === 'POST' && event.request.url.endsWith('/mcp')) {
    event.respondWith(handleMCPRequest(event.request));
  }
});

async function handleMCPRequest(request) {
  const message = await request.json();
  const response = await mcpHandler.handleMessage(message);
  return new Response(JSON.stringify(response), {
    headers: { 'Content-Type': 'application/json' }
  });
}
```

### MCP Client Configuration

```json
{
  "mcpServers": {
    "anywhere-git": {
      "url": "https://yourdomain.com/mcp"
    }
  }
}
```
