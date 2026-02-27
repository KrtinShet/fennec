# E04-S01 Tasks — Panel Infrastructure

**Estimate**: 6 hours (1 day)

---

## T1. Panel Context

Create `PanelProvider` and `usePanelState` hook.

**State shape:**
```typescript
type PanelState = {
  type: 'none' | 'artifact' | 'task-detail' | 'agent-theater' | 'idea-wizard' | 'create-task';
  props: Record<string, unknown>;
};
```

**Actions:**
- `openPanel(type, props)` — opens the panel with given type and props
- `closePanel()` — closes the panel (sets type to 'none')

**Rules:**
- Only one panel at a time — opening a new one closes the previous
- Panel state is managed via React context, not URL state

---

## T2. SlidePanel Component

Build the `SlidePanel` wrapper component.

- Right-side panel, 400-640px wide (configurable per panel type)
- Slide-in animation from right (CSS transition or Framer Motion)
- Close button (top-right corner) + Escape key to close
- Overlay backdrop on mobile, side-by-side on desktop (responsive)
- Port from existing `apps/web/src/components/ui/index.tsx` SlidePanel component

---

## T3. Panel Router

Route panel content based on `type` from PanelProvider state.

- Based on panel type, render the appropriate content component
- Lazy-load panel content using `React.lazy` or Next.js `dynamic()` import
- Panel content component receives `props` from PanelProvider state
- Unknown types render a fallback "Panel type not supported" message

---

## T4. Context-Aware Defaults

Wire up panel openers in each route context.

- In chat routes, clicking a diagram artifact opens the `artifact` panel
- In board routes, clicking a task card opens the `task-detail` panel
- In ideas routes, clicking an idea opens the `idea-wizard` panel
- Each route context provides its own panel trigger logic

---

## T5. Verification

- Panel opens and closes with smooth animation
- Different content types render correctly in the panel
- Escape key closes the panel
- Only one panel is open at a time
- Panel persists across route changes within the same context
