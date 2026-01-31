# ADR-004: File System Access API for Local Repositories

## Status

Accepted

## Context

Users need to browse local Git repositories in the browser. The solution must:
- Access files and directories on the user's machine
- Work with existing Git repositories
- Handle large directories efficiently
- Provide a familiar file browser interface

## Decision

We will use the **File System Access API** for local repository access, with a fallback to manual directory selection.

## Rationale

### Why File System Access API?

1. **Native integration**: Direct access to user's file system
2. **Permission-based**: User controls access
3. **Performance**: Direct file access, no intermediary
4. **Familiar UX**: Users can navigate their own file system

### Alternatives Considered

| Alternative | Reason for Rejection |
|-------------|---------------------|
| Drag-and-drop only | Limited to small repos |
| WebDAV | Requires server component |
| LightningFS | Better for cloned repos, not local access |

## Implementation

### Directory Selection

```typescript
async function selectDirectory(): Promise<FileSystemDirectoryHandle> {
  const handle = await window.showDirectoryPicker();
  return handle;
}
```

### File Reading

```typescript
async function readFile(handle: FileSystemFileHandle): Promise<string> {
  const file = await handle.getFile();
  return await file.text();
}
```

### Fallback Strategy

For browsers without File System Access API support:
1. Use `<input type="file" webkitdirectory>`
2. Read files through File API
3. Store in LightningFS for operations

## Security Considerations

1. **Explicit permission**: Always ask user for directory access
2. **No automatic access**: Never access files without user action
3. **Revocable access**: User can revoke permission at any time

## Limitations

1. **Browser support**: Not available in all browsers (Firefox, Safari)
2. **No write access**: Read-only for security
3. **Chrome-centric**: Best support in Chromium browsers

## Related ADR
- ADR-001: Pure client-side architecture
- ADR-002: isomorphic-git for browser Git operations
- ADR-006: SPA mode (no SSR)
