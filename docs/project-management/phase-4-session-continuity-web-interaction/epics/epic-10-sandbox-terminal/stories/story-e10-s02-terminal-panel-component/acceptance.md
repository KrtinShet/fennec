# E10-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can access a full shell terminal in the browser

- [ ] Terminal renders with xterm.js and accepts keyboard input
- [ ] Commands execute in the sandbox shell and output displays correctly
- [ ] Colors, escape sequences, and special characters render properly
- [ ] Terminal supports standard operations (tab completion, Ctrl+C, arrow keys)

### AC2: Terminal sits alongside the chat panel

- [ ] Split view layout shows chat and terminal side by side (or stacked)
- [ ] Split handle allows manual resizing
- [ ] Terminal can be collapsed/expanded
- [ ] Split position persists across page reloads

### AC3: Connection state is visible

- [ ] Users see connecting/connected/disconnected/reconnecting states
- [ ] Reconnect button works when connection drops
- [ ] Connection state is displayed in terminal panel header

### AC4: Terminal is responsive

- [ ] Terminal resizes correctly when container size changes
- [ ] Resize events update sandbox PTY dimensions
- [ ] No visual glitches during resize
