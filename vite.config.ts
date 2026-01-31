import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [
    tailwindcss(),
    reactRouter({
      ssr: false, // Pure SPA mode - no SSR
    }),
    tsconfigPaths(),
  ],
  // Worker configuration for Transformers.js
  worker: {
    format: "es",
  },
  // Optimize dependencies for browser-only usage
  optimizeDeps: {
    exclude: ["@isomorphic-git/lightning-fs"],
  },
  build: {
    target: "esnext",
  },
});
