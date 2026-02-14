# E16-S01: Split Panel Layout (Chat + Terminal)

## Description

Create a split panel layout for the thread view with chat messages and input on the left and an xterm.js terminal on the right. The right panel is collapsed by default and can be expanded. The divider is draggable for resize, and panel size preferences persist in localStorage.

## Sprint

SPR-08 (Week 15 Day 1-2)

## Dependencies

- E09 (Chat Components) -- existing chat message components
- E10 (Terminal Panel) -- xterm.js terminal integration

## Deliverables

- Split panel layout component with resizable left/right panels
- Left panel: chat messages and input area
- Right panel: xterm.js terminal (collapsed by default)
- Drag handle for panel resize
- Panel size persistence in localStorage

## Files Modified/Created

- `apps/web/src/components/thread/split-panel-layout.tsx` (new)
- `apps/web/src/components/thread/thread-view.tsx` (updated)
- `apps/web/src/components/thread/terminal-panel.tsx` (updated)
