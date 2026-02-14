# E16-S01: Tasks

## T1: Create split panel layout component (resizable, collapsible right panel)

- [ ] Create `split-panel-layout.tsx` with left and right panel slots
- [ ] Use CSS Grid or Flexbox with a draggable divider
- [ ] Support `defaultRightPanelWidth` prop (e.g., 40% of container)
- [ ] Support `collapsed` state for right panel (0 width with toggle button)
- [ ] Add smooth CSS transitions for collapse/expand animations

## T2: Left panel: chat messages and input

- [ ] Render existing chat message list in the left panel
- [ ] Render chat input at the bottom of the left panel
- [ ] Ensure auto-scroll to bottom on new messages
- [ ] Handle panel width changes without breaking message layout
- [ ] Maintain focus on input field after panel resize

## T3: Right panel: terminal (xterm.js) -- collapsed by default

- [ ] Render xterm.js terminal in the right panel
- [ ] Set initial state to collapsed (hidden)
- [ ] Add toggle button in thread header to show/hide terminal
- [ ] Initialize xterm.js only when panel is first expanded (lazy init)
- [ ] Handle terminal resize when panel width changes (xterm.js `fit` addon)

## T4: Implement drag handle for panel resize

- [ ] Create a vertical drag handle between the two panels
- [ ] Implement mouse drag behavior for resizing
- [ ] Set minimum widths for both panels (e.g., 300px left, 200px right)
- [ ] Show visual feedback during drag (cursor change, highlight)
- [ ] Handle edge case: dragging to minimum collapses the right panel

## T5: Persist panel size preference in localStorage

- [ ] Save panel width ratio to localStorage on drag end
- [ ] Restore panel width ratio from localStorage on mount
- [ ] Save collapsed/expanded state to localStorage
- [ ] Use a namespaced key (e.g., `fennec:thread-panel-width`)
- [ ] Handle case where stored value is invalid or missing (use defaults)
