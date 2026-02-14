# E16-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Thread view shows chat and terminal side-by-side

- [ ] Thread view renders with chat on the left and terminal on the right
- [ ] Both panels are visible when terminal is expanded
- [ ] Terminal panel is collapsed by default on first visit

### AC2: Panels resize smoothly

- [ ] Drag handle allows smooth resizing of both panels
- [ ] Minimum widths are enforced (panels cannot be resized below minimum)
- [ ] Visual feedback appears during drag (cursor change)
- [ ] Panel contents adapt to width changes without breaking layout

### AC3: Panel preferences persist

- [ ] Closing and reopening the thread view restores the last panel width
- [ ] Collapsed/expanded state is remembered across page navigations
- [ ] Default values are used when no stored preference exists

### AC4: Terminal initializes correctly

- [ ] xterm.js terminal renders inside the right panel
- [ ] Terminal resizes correctly when panel width changes
- [ ] Terminal is not initialized until the panel is first expanded
