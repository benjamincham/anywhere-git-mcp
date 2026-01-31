# ADR-002: isomorphic-git for Browser Git Operations

## Status

Accepted

## Context

We need a pure JavaScript Git implementation that works in the browser to handle:
- Cloning remote repositories
- Reading file contents
- Navigating commit history
- Managing branches

## Decision

We will use **isomorphic-git** as our Git engine for browser operations.

## Rationale

### Why isomorphic-git?

1. **Pure JavaScript**: No native dependencies, works in browser
2. **Active maintenance**: Regular updates and bug fixes
3. **Comprehensive API**: Covers most Git operations
4. **Browser-compatible**: Designed for web environments
5. **Lightweight**: Smaller bundle size than alternatives

### Alternatives Considered

| Alternative | Reason for Rejection |
|-------------|---------------------|
| git.js | Less maintained, limited features |
| nodegit | Requires native bindings |
| esgit | Less mature, fewer features |

## Implementation

### Core Operations

```typescript
import git from 'isomorphic-git';

// Clone a repository
await git.clone({
  fs: pfs,
  http: window.fetch,
  dir: '/repo',
  url: 'https://github.com/user/repo.git',
});

// Read a file
const { blob } = await git.readBlob({
  fs: pfs,
  dir: '/repo',
  oid: 'abc123...',
});

// List commits
const commits = await git.log({
  fs: pfs,
  dir: '/repo',
  depth: 10,
});
```

### Limitations

1. **No git push**: Browser cannot act as a Git server
2. **Limited authentication**: Uses fetch API for HTTP auth
3. **Large repos**: May hit memory limits with very large histories

## Related ADR
- ADR-001: Pure client-side architecture
- ADR-003: EntityDB for vector storage
- ADR-004: File System Access API for local repos
