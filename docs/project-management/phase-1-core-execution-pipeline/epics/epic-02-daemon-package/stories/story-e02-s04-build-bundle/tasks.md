# E02-S04: Tasks

## T1: Add esbuild config for daemon bundle

- [x] Create `packages/daemon/build.mjs` with esbuild configuration
- [x] Set format to ESM (`format: "esm"`)
- [x] Set platform to Node (`platform: "node"`)
- [x] Bundle all dependencies into single file (`bundle: true`)
- [x] Set entry point to `src/index.ts`
- [x] Output to `dist/daemon.mjs`
- [x] Exclude Node.js built-in modules from bundle
- [x] Enable minification for smaller bundle size
- [x] Add source maps for debugging

## T2: Add build script to packages/daemon/package.json

- [x] Add `"build": "node build.mjs"` script
- [x] Add `"dev": "tsx src/index.ts"` script for development
- [x] Set `"main"` and `"types"` fields for package exports
- [x] Add esbuild as dev dependency
- [x] Verify `pnpm build` produces `dist/daemon.mjs`

## T3: Integrate with turborepo build pipeline

- [x] Ensure `turbo.json` includes `packages/daemon` in build pipeline
- [x] Set correct dependency ordering (daemon depends on shared types)
- [x] Verify `pnpm build` from root builds daemon package
- [x] Verify incremental builds work (cached when no changes)

## T4: Verify bundled daemon can be written to /tmp and executed

- [x] Copy `dist/daemon.mjs` to `/tmp/fennec-daemon.mjs`
- [x] Run `node /tmp/fennec-daemon.mjs` and verify it starts
- [x] Verify no missing module errors (all deps are bundled)
- [x] Verify bundle size is reasonable (< 2MB)
- [x] Document the deployment process for sandbox installation
