# E02-S04: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Build produces a single bundled file

- [ ] `pnpm build` in `packages/daemon` produces `dist/daemon.mjs`
- [ ] Bundle is a single file with no external dependency requirements
- [ ] Bundle size is under 2MB

### AC2: Bundled daemon executes standalone

- [ ] `node dist/daemon.mjs` starts without import errors
- [ ] Daemon responds to ping on Unix socket after startup
- [ ] Works when copied to `/tmp` and executed from there

### AC3: Turborepo integration works

- [ ] `pnpm build` from monorepo root builds the daemon package
- [ ] Build order respects dependency graph
- [ ] Incremental builds skip daemon when source is unchanged

### AC4: Development workflow is supported

- [ ] `pnpm dev` in `packages/daemon` runs daemon with hot reload via tsx
- [ ] Source maps enable debugging of bundled code
