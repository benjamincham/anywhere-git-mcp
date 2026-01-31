# ADR-005: Transformers.js for Embeddings

## Status

Accepted

## Context

We need to generate embeddings for semantic search of documentation content. The embedding model must:
- Run entirely in the browser
- Generate high-quality embeddings
- Be reasonably fast on consumer hardware
- Support Web Workers for non-blocking operation

## Decision

We will use **Transformers.js** (@xenova/transformers) for generating embeddings.

## Rationale

### Why Transformers.js?

1. **Browser-native**: Runs in Web Workers
2. **ONNX runtime**: Optimized inference
3. **Model variety**: Multiple models available
4. **Quantization**: Smaller model sizes
5. **Active development**: Regular updates

### Model Selection

**Primary**: `Xenova/all-MiniLM-L6-v2`
- 384-dimensional embeddings
- Fast inference
- Good quality/size tradeoff
- 22MB download (quantized)

**Alternative**: `Xenova/all-mpnet-base-v2`
- 768-dimensional embeddings
- Higher quality
- Slower inference
- 70MB download (quantized)

## Implementation

### Web Worker Pattern

```typescript
// embeddings.worker.ts
import { pipeline } from '@xenova/transformers';

let extractor: Promise<FeatureExtractionPipeline>;

self.onmessage = async (e) => {
  if (!extractor) {
    extractor = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }

  const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  const output = await extractor(text, { pooling: 'mean', normalize: true });
  const embedding = Array.from(output.data);

  self.postMessage({ embedding });
};
```

### Chunking Strategy

Documents are split into chunks of ~512 tokens with:
- 50-token overlap
- Overlap preserved in embeddings

## Performance Considerations

1. **Model caching**: Once downloaded, models persist
2. **Web Workers**: Never block main thread
3. **Progress indication**: Show download progress
4. **Progressive quality**: Start with small model, offer upgrade

## Limitations

1. **First-run download**: 22-70MB initial download
2. **Hardware variability**: Slower on older devices
3. **Memory usage**: Model + embeddings in memory

## Related ADR
- ADR-001: Pure client-side architecture
- ADR-003: EntityDB for vector storage
- ADR-006: SPA mode (no SSR)
