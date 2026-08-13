/**
 * Builds the Cloudflare Workers API entry point.
 * Bundles src/worker-entry.ts into dist/_worker.js for Cloudflare Pages Functions.
 */
import { build } from "esbuild";

await build({
  entryPoints: ["src/worker-entry.ts"],
  outfile: "dist/_worker.js",
  bundle: true,
  platform: "neutral",
  target: "es2022",
  format: "esm",
  // Externalize node builtins that Cloudflare Workers polyfill
  external: ["node:*", "path", "fs", "os", "crypto", "stream", "util", "events", "buffer"],
  alias: {
    "@": "./client/src",
    "@shared": "./shared",
  },
  define: {
    "process.env.NODE_ENV": '"production"',
    "import.meta.dirname": '"."',
  },
  loader: {
    ".ts": "ts",
    ".tsx": "tsx",
  },
  minify: true,
  sourcemap: false,
  // Inject shims for Node.js modules
  inject: [],
});

console.log("Worker build complete: dist/_worker.js");
