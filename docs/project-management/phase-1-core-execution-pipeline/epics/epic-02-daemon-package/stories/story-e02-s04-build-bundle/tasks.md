# E02-S04: Tasks

## T1: Add esbuild config for daemon bundle

- [ ] Create `packages/daemon/build.mjs` with esbuild configuration
- [ ] Set format to ESM (`format: "esm"`)
- [ ] Set platform to Node (`platform: "node"`)
- [ ] Bundle all dependencies into single file (`bundle: true`)
- [ ] Set entry point to `src/index.ts`
- [ ] Output to `dist/daemon.mjs`
- [ ] Exclude Node.js built-in modules from bundle
- [ ] Enable minification for smaller bundle size
- [ ] Add source maps for debugging

## T2: Add build script to packages/daemon/package.json

- [ ] Add `"build": "node build.mjs"` script
- [ ] Add `"dev": "tsx src/index.ts"` script for development
- [ ] Set `"main"` and `"types"` fields for package exports
- [ ] Add esbuild as dev dependency
- [ ] Verify `pnpm build` produces `dist/daemon.mjs`

## T3: Integrate with turborepo build pipeline

- [ ] Ensure `turbo.json` includes `packages/daemon` in build pipeline
- [ ] Set correct dependency ordering (daemon depends on shared types)
- [ ] Verify `pnpm build` from root builds daemon package
- [ ] Verify incremental builds work (cached when no changes)

## T4: Verify bundled daemon can be written to /tmp and executed

- [ ] Copy `dist/daemon.mjs` to `/tmp/fennec-daemon.mjs`
- [ ] Run `node /tmp/fennec-daemon.mjs` and verify it starts
- [ ] Verify no missing module errors (all deps are bundled)
- [ ] Verify bundle size is reasonable (< 2MB)
- [ ] Document the deployment process for sandbox installation
