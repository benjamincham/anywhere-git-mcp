import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { mcpSSEPlugin } from "./server/vite-mcp-plugin";

export default defineConfig({
  plugins: [
    react(),
    tsconfigPaths(),
    mcpSSEPlugin(),
  ],
  build: {
    outDir: "build/client",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: "/Users/benjamincham/projects/anywhere-git-mcp/index.html"
      }
    }
  },
  appType: "spa",
});
