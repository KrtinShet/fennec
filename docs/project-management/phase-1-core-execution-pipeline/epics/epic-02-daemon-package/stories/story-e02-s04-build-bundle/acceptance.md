# E02-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Build produces a single bundled file

- [x] `pnpm build` in `packages/daemon` produces `dist/daemon.mjs`
- [x] Bundle is a single file with no external dependency requirements
- [x] Bundle size is under 2MB

### AC2: Bundled daemon executes standalone

- [x] `node dist/daemon.mjs` starts without import errors
- [x] Daemon responds to ping on Unix socket after startup
- [x] Works when copied to `/tmp` and executed from there

### AC3: Turborepo integration works

- [x] `pnpm build` from monorepo root builds the daemon package
- [x] Build order respects dependency graph
- [x] Incremental builds skip daemon when source is unchanged

### AC4: Development workflow is supported

- [x] `pnpm dev` in `packages/daemon` runs daemon with hot reload via tsx
- [x] Source maps enable debugging of bundled code
