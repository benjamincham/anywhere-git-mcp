# ADR-006: SPA Mode (No SSR)

## Status

Accepted

## Context

Our application is designed to run entirely in the browser with no server-side component. We need to ensure:
- All code is bundled for browser execution
- No server-specific APIs are used
- Client-side routing works correctly
- Build output is browser-compatible

## Decision

We will configure the application as a **Single Page Application (SPA)** with client-side rendering only.

## Rationale

### Why SPA Mode?

1. **Architecture match**: Our core features (Git operations, embeddings) require browser APIs
2. **Deployment simplicity**: Static hosting only (S3, GitHub Pages, etc.)
3. **Offline support**: Service Worker caching
4. **Zero cold start**: Immediate page load

### SSR Challenges Avoided

| SSR Challenge | Why Not Applicable |
|---------------|-------------------|
| Node.js compatibility | We use browser-only libraries |
| Hydration complexity | No server-rendered HTML needed |
| Build complexity | Simpler webpack/vite config |
| Server costs | Zero server infrastructure |

## Implementation

### React Router Configuration

```typescript
// react-router.config.ts
export default {
  ssr: false,
} satisfies Config;
```

### Vite Configuration

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [
    reactRouter({ ssr: false }),
  ],
  build: {
    target: 'esnext',
    outDir: 'dist/client',
  },
});
```

### SPA Fallback

For proper routing, configure the server to serve `index.html` for all 404s:

```nginx
# Nginx example
location / {
  try_files $uri $uri/ /index.html;
}
```

```typescript
// vercel.json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

## Consequences

### Positive
- Simple deployment (static files only)
- No server-side dependencies
- Faster time-to-interactive
- Easier debugging

### Negative
- Larger initial bundle (no code splitting benefits of SSR)
- SEO depends on client-side crawling
- Slower initial content paint

## Related ADR
- ADR-001: Pure client-side architecture
- ADR-002: isomorphic-git for browser Git operations
- ADR-005: Transformers.js for embeddings
