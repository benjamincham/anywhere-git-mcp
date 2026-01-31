/**
 * SPA Mode Server Entry Point
 *
 * In SPA mode with ssr:false, we need a server entry that handles
 * the initial HTML request and returns the shell for client-side hydration.
 *
 * IMPORTANT: This should only handle document requests (HTML), not module requests.
 * Module requests (JS, CSS, assets) should be handled by Vite's dev server directly.
 */

import type { AppLoadContext, EntryContext } from "react-router";

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  _routerContext: EntryContext,
  _loadContext: AppLoadContext,
) {
  const url = new URL(request.url);

  // Only handle document requests (HTML) - let Vite handle all other requests
  if (!url.pathname.endsWith("/") && !url.pathname.endsWith(".html")) {
    // For non-document requests, return 404 so Vite can handle them
    // In SPA mode, these should be handled by Vite's dev server
    return new Response(null, {
      status: 404,
      statusText: "Not Found",
    });
  }

  // For SPA mode, we return a minimal HTML shell that loads the client bundle
  const shellHtml = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Anywhere Git MCP</title>
    <meta
      name="description"
      content="Browse and chat with documentation from any GitHub repository or local git repo"
    />
    <link rel="icon" href="/img/icon_black_cropped.png" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/app/spa-entry.tsx"></script>
  </body>
</html>`;

  responseHeaders.set("Content-Type", "text/html");

  return new Response(shellHtml, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
