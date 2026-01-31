# ADR-001: Pure Client-Side Architecture

## Status

Accepted

## Context

We need to build a Git documentation browser that operates entirely in the browser without a backend server. Users should be able to:
- Clone remote Git repositories containing documentation
- Browse local Git repositories
- Search through documentation using semantic search
- Chat with an AI assistant about the documentation content

## Decision

We will use a pure client-side architecture with no server-side component for core functionality.

## Consequences

### Positive
- **Zero server costs**: No backend infrastructure required
- **Privacy**: All data stays on user's machine
- **Offline capable**: Works without internet after initial load
- **Instant updates**: No deployment pipeline needed
- **Cross-platform**: Works on any device with a modern browser

### Negative
- **Limited by browser memory**: Large repositories may cause performance issues
- **No server-side indexing**: Initial search may be slower than server-based solutions
- **Browser compatibility**: Must support modern browser features (SharedArrayBuffer, Web Workers)

## Technical Requirements

1. Browser must support:
   - SharedArrayBuffer (for LightningFS)
   - Web Workers (for embeddings)
   - File System Access API (for local repos)
   - IndexedDB (for vector storage)

2. Fallback strategies for unsupported browsers

## Related Decisions
- ADR-002: isomorphic-git for browser Git operations
- ADR-003: EntityDB for vector storage
- ADR-004: File System Access API for local repos
- ADR-005: Transformers.js for embeddings
- ADR-006: SPA mode (no SSR)
