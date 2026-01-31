import "./globals.css";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

// Disable prerendering for SPA mode
export const prerender = false;

export default function App() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/img/icon_black_cropped.png" />
        <title>Anywhere Git MCP</title>
        <meta
          name="description"
          content="Browse and chat with documentation from any GitHub repository or local git repo"
        />

        <meta property="og:url" content="https://anywhere-git.io/" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content="Anywhere Git MCP" />
        <meta
          property="og:description"
          content="Browse and chat with documentation from any GitHub repository or local git repo"
        />
        <meta
          property="og:image"
          content="https://anywhere-git.io/img/OG.png"
        />

        <meta name="twitter:card" content="summary_large_image" />
        <meta property="twitter:domain" content="anywhere-git.io" />
        <meta property="twitter:url" content="https://anywhere-git.io/" />
        <meta name="twitter:title" content="Anywhere Git MCP" />
        <meta
          name="twitter:description"
          content="Browse and chat with documentation from any GitHub repository or local git repo"
        />
        <meta
          name="twitter:image"
          content="https://anywhere-git.io/img/OG.png"
        />
        {/* All `meta` exports on all routes will render here */}
        <Meta />

        {/* All `link` exports on all routes will render here */}
        <Links />
      </head>
      <body className="font-sans antialiased">
        {/* Child routes render here */}
        <Outlet />

        {/* Manages scroll position for client-side transitions */}
        {/* If you use a nonce-based content security policy for scripts, you must provide the `nonce` prop. Otherwise, omit the nonce prop as shown here. */}
        <ScrollRestoration />

        {/* Script tags go here */}
        {/* If you use a nonce-based content security policy for scripts, you must provide the `nonce` prop. Otherwise, omit the nonce prop as shown here. */}
        <Scripts />
      </body>
    </html>
  );
}
