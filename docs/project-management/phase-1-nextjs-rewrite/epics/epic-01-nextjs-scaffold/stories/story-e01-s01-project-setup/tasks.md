# E01-S01 Tasks — Next.js 15 Project Setup

**Estimate:** 4 hours (0.5 days)

## T1. Project Scaffolding

- Run `npx create-next-app@latest apps/web-next --ts --tailwind --app --src-dir`
- Add `apps/web-next` to the pnpm workspace (`pnpm-workspace.yaml`)
- Configure `package.json` name as `@fennec/web-next`
- Add Turborepo pipeline entries for `build`, `dev`, and `typecheck`

## T2. TypeScript Config

- Extend the root `tsconfig.json`
- Enable strict mode
- Target: ES2024, module: Node16
- Enforce `.js` extensions in imports
- Enable `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`

## T3. TailwindCSS 4

- Configure TailwindCSS v4 with the same theme tokens as the current app
- Port color scales: cream, charcoal, fennec-red, teal
- Port `apps/web/src/app.css` custom properties to the new app

## T4. Verification

- `pnpm build --filter @fennec/web-next` passes without errors
- `pnpm dev --filter @fennec/web-next` serves at localhost:3000
- TypeScript strict checks pass with zero errors
