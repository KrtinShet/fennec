# E16-S01: Tasks

## T1: Create split panel layout component (resizable, collapsible right panel)

- [x] Create `split-panel-layout.tsx` with left and right panel slots
- [x] Use CSS Grid or Flexbox with a draggable divider
- [x] Support `defaultRightPanelWidth` prop (e.g., 40% of container)
- [x] Support `collapsed` state for right panel (0 width with toggle button)
- [x] Add smooth CSS transitions for collapse/expand animations

## T2: Left panel: chat messages and input

- [x] Render existing chat message list in the left panel
- [x] Render chat input at the bottom of the left panel
- [x] Ensure auto-scroll to bottom on new messages
- [x] Handle panel width changes without breaking message layout
- [x] Maintain focus on input field after panel resize

## T3: Right panel: terminal (xterm.js) -- collapsed by default

- [x] Render xterm.js terminal in the right panel
- [x] Set initial state to collapsed (hidden)
- [x] Add toggle button in thread header to show/hide terminal
- [x] Initialize xterm.js only when panel is first expanded (lazy init)
- [x] Handle terminal resize when panel width changes (xterm.js `fit` addon)

## T4: Implement drag handle for panel resize

- [x] Create a vertical drag handle between the two panels
- [x] Implement mouse drag behavior for resizing
- [x] Set minimum widths for both panels (e.g., 300px left, 200px right)
- [x] Show visual feedback during drag (cursor change, highlight)
- [x] Handle edge case: dragging to minimum collapses the right panel

## T5: Persist panel size preference in localStorage

- [x] Save panel width ratio to localStorage on drag end
- [x] Restore panel width ratio from localStorage on mount
- [x] Save collapsed/expanded state to localStorage
- [x] Use a namespaced key (e.g., `fennec:thread-panel-width`)
- [x] Handle case where stored value is invalid or missing (use defaults)
