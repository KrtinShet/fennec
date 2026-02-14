# E02-S04: Daemon Build & Bundle

## Description

Configure the build pipeline to produce a single self-contained `.mjs` bundle of the daemon using esbuild. This bundle is what gets deployed into sandboxes -- it must run with only Node.js available, with no `node_modules` required.

## Sprint

SPR-02 (Week 2 Day 5)

## Dependencies

- E02-S01, E02-S02, E02-S03 (all daemon source code)

## Deliverables

- esbuild configuration for daemon bundling
- Build script in `packages/daemon/package.json`
- Integration with turborepo build pipeline
- Verified standalone execution

## Files Modified/Created

- `packages/daemon/build.mjs` (or esbuild config)
- `packages/daemon/package.json` (build script)
- `turbo.json` (updated if needed)
