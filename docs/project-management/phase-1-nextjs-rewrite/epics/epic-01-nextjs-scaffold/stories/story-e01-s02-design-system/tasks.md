# E01-S02 Tasks — Design System + UI Primitives

**Estimate:** 6 hours (1 day)

## T1. Port UI Primitives

- Copy and adapt `apps/web/src/components/ui/index.tsx` — all exports: Button, Card, Metric, SectionHeader, EmptyState, StatusDot, Badge, SlidePanel
- Update imports for Next.js conventions
- Keep the same API surface (props, variants, etc.)

## T2. Typography + Spacing

- Port font setup: JetBrains Mono for monospace, system fonts for body
- Use `next/font` for font optimization
- Port spacing scale and layout patterns from the current app

## T3. CSS Animations

- Port animation keyframes from `app.css`: slide-in, fade, pulse, glow
- Convert to TailwindCSS 4 `@keyframes` or keep in `globals.css`
- Ensure animations work with reduced-motion preferences

## T4. Verification

- All primitives render correctly in a test page
- No visual regressions compared to current app
- Build passes: `pnpm build --filter @fennec/web-next`
