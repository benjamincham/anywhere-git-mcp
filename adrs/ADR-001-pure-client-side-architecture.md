# ADR-001: Pure Client-Side Architecture with Separate MCP Server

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

We will use a hybrid architecture:

### 1. Web Application (Pure Static/WASM)

The web UI is a purely static application served from any static hosting (GitHub Pages, Cloudflare Pages, Netlify, etc.):

- **No Node.js server** when deployed
- **No build step** required for deployment
- **WASM-powered** git operations via isomorphic-git
- **LightningFS** for WebAssembly filesystem
- **localStorage/IndexedDB** for persistence
- **Transformers.js** for embeddings and semantic search

### 2. MCP Server (Separate npm Package)

The MCP server is a **separate npm package** (`anywhere-git-mcp`) that provides MCP protocol access for AI assistants:

- Can be run standalone: `npx anywhere-git-mcp`
- Reads repository configuration from `~/.anywhere-git/repos.json`
- Provides the same tools as the web UI
- Can work independently of the web UI

## Consequences

### Positive

**Web App (Static):**
- **Zero server costs**: No backend infrastructure required
- **Privacy**: All data stays on user's machine
- **Offline capable**: Works without internet after initial load
- **Instant updates**: No deployment pipeline needed
- **Cross-platform**: Works on any device with a modern browser

**MCP Server (npm):**
- **Familiar workflow**: `npx anywhere-git-mcp` to start
- **IDE integration**: Works with any MCP-compatible client
- **Full file access**: Can access any directory on the user's machine
- **No CORS issues**: Runs locally, no cross-origin restrictions

### Negative

**Web App (Static):**
- **Limited by browser memory**: Large repositories may cause performance issues
- **No server-side indexing**: Initial search may be slower than server-based solutions
- **Browser compatibility**: Must support modern browser features (SharedArrayBuffer, Web Workers)
- **CORS restrictions**: Cannot clone from arbitrary Git hosts without proxy

**MCP Server (npm):**
- **Requires Node.js**: Users need Node.js installed
- **Separate process**: Must be running for IDE MCP clients to connect

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    User's Machine                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────┐     ┌─────────────────────────┐  │
│  │  Web Browser        │     │  MCP Server (Node.js)   │  │
│  │  (Static/WASM)      │     │  npx anywhere-git-mcp   │  │
│  │                     │     │                         │  │
│  │  ┌───────────────┐  │     │  ┌───────────────────┐  │  │
│  │  │ isomorphic-git│  │     │  │ MCP Protocol      │  │  │
│  │  │ (WASM)        │  │     │  │ Handler           │  │  │
│  │  └───────────────┘  │     │  └───────────────────┘  │  │
│  │  ┌───────────────┐  │     │  ┌───────────────────┐  │  │
│  │  │ LightningFS   │  │     │  │ Repository        │  │  │
│  │  │ (IndexedDB)   │  │     │  │ Manager           │  │  │
│  │  └───────────────┘  │     │  └───────────────────┘  │  │
│  │  ┌───────────────┐  │     │  ┌───────────────────┐  │  │
│  │  │ Transformers.js│  │     │  │ Git Operations    │  │  │
│  │  │ (Embeddings)  │  │     │  │ (child_process)   │  │  │
│  │  └───────────────┘  │     │  └───────────────────┘  │  │
│  └─────────────────────┘     └─────────────────────────┘  │
│            │                           │                   │
│            │    localStorage/          │  ~/.anywhere-git │
│            │    IndexedDB              │  repos.json      │
│            └───────────────────────────┘                  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Technical Requirements

### Web App (Browser)

1. Browser must support:
   - SharedArrayBuffer (for LightningFS)
   - Web Workers (for embeddings)
   - File System Access API (for local repos)
   - IndexedDB (for vector storage)

2. Fallback strategies for unsupported browsers

### MCP Server (Node.js)

1. Node.js 18+ required
2. Git must be installed
3. Access to repository directories

## Related Decisions

- ADR-002: isomorphic-git for browser Git operations
- ADR-003: EntityDB for vector storage
- ADR-004: File System Access API for local repos
- ADR-005: Transformers.js for embeddings
- ADR-006: SPA mode (no SSR)

## Implementation

### Web App Structure

```
web/
├── index.html          # Static entry point
├── app/
│   ├── spa-entry.tsx   # React SPA (no SSR)
│   ├── components/     # UI components
│   └── lib/           # Browser-only utilities
├── src/
│   └── lib/
│       ├── git/       # isomorphic-git wrappers
│       ├── fs/        # LightningFS
│       └── vector/    # Transformers.js embeddings
└── vite.config.ts     # Vite SPA configuration
```

### MCP Server Package

```
mcp-server/
├── bin/
│   └── mcp-server.js  # CLI entry point
├── src/
│   ├── handler.ts     # MCP protocol handler
│   └── tools/         # Repository tools
├── package.json
└── vite.config.ts     # Vite plugin for dev server
```
