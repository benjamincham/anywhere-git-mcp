# ADR-003: EntityDB for Vector Storage

## Status

Accepted

## Context

We need to store and query document embeddings for semantic search. The storage solution must:
- Work entirely in the browser
- Support vector similarity search
- Persist data across sessions
- Handle potentially large datasets

## Decision

We will use **EntityDB** (@babycommando/entity-db) as our vector storage solution.

## Rationale

### Why EntityDB?

1. **Browser-native**: Designed for client-side use
2. **TypeScript support**: Full type safety
3. **Simple API**: Easy to integrate
4. **Persistent storage**: Uses IndexedDB under the hood
5. **Query capabilities**: Supports complex queries

### Alternatives Considered

| Alternative | Reason for Rejection |
|-------------|---------------------|
| Redis (server) | Not client-side |
| Chroma | Server-side only |
| Weaviate | Server-side only |
| Local storage | Limited capacity, no vector support |
| IndexedDB directly | Too low-level, verbose API |

## Implementation

### Vector Store Interface

```typescript
interface DocumentChunk {
  id: string;
  content: string;
  filePath: string;
  embedding: number[];
  metadata: {
    commitOid: string;
    lastModified: number;
  };
}

class VectorStore {
  private db: EntityDB<DocumentChunk>;

  async upsert(chunks: DocumentChunk[]): Promise<void>;
  async nearest(embedding: number[], limit: number): Promise<DocumentChunk[]>;
  async search(query: string, limit: number): Promise<DocumentChunk[]>;
}
```

### Storage Structure

- **Collection**: 'document-chunks'
- **Index**: 'embedding' (for nearest neighbor search)
- **Index**: 'filePath' (for filtering)

## Performance Considerations

1. **Batch operations**: Upsert chunks in batches of 100
2. **Indexing**: Async indexing to avoid blocking UI
3. **Cleanup**: Remove chunks when repository is deleted

## Related ADR
- ADR-001: Pure client-side architecture
- ADR-002: isomorphic-git for browser Git operations
- ADR-005: Transformers.js for embeddings
