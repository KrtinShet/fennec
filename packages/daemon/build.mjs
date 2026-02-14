import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  outfile: "dist/daemon.mjs",
  minify: true,
  sourcemap: true,
  external: [], // Bundle everything for standalone execution
  banner: {
    js: 'import { createRequire } from "module"; const require = createRequire(import.meta.url);',
  },
});

console.log("Build complete: dist/daemon.mjs");
