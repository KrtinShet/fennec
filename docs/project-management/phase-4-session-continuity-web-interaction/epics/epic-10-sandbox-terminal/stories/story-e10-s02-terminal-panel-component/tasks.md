# E10-S02: Tasks

## T1: Install xterm.js and xterm-addon-fit

- [ ] Add `xterm` package to `apps/web/package.json`
- [ ] Add `xterm-addon-fit` package for responsive terminal sizing
- [ ] Add `@xterm/addon-web-links` for clickable URLs in terminal
- [ ] Verify packages install and build correctly

## T2: Create terminal panel component

- [ ] Create `apps/web/src/components/thread/terminal-panel.tsx`
- [ ] Initialize xterm.js Terminal instance in useEffect
- [ ] Mount terminal to container div using `terminal.open(container)`
- [ ] Apply dark theme matching Fennec design (background, foreground, cursor colors)
- [ ] Load fit addon and call `fitAddon.fit()` on mount and resize
- [ ] Clean up terminal instance on unmount

## T3: Connect to sandbox WebSocket channel

- [ ] Connect to `sandbox:<sandboxId>:<provider>` WebSocket channel
- [ ] Send `sandbox-pty-connect` event on mount
- [ ] Forward `terminal.onData` events to WebSocket as `sandbox-pty-input`
- [ ] Receive WebSocket data and write to `terminal.write(data)`
- [ ] Handle binary data (Uint8Array) correctly

## T4: Handle terminal resize events

- [ ] Listen for container resize events (ResizeObserver)
- [ ] Call `fitAddon.fit()` on container resize
- [ ] Send `sandbox-pty-resize` event with new cols/rows to WebSocket
- [ ] Debounce resize events to avoid excessive messages

## T5: Implement connection state UI

- [ ] Show "Connecting..." state while WebSocket connection is establishing
- [ ] Show "Connected" state with green indicator when PTY is active
- [ ] Show "Disconnected" state with reconnect button when connection drops
- [ ] Show "Reconnecting..." state during automatic reconnection
- [ ] Display connection state in terminal panel header

## T6: Add terminal panel as resizable split view

- [ ] Create `apps/web/src/components/thread/thread-layout.tsx`
- [ ] Implement resizable split view: chat panel (left/top) + terminal panel (right/bottom)
- [ ] Use drag handle for manual resize
- [ ] Persist split position in local storage
- [ ] Allow collapsing terminal panel entirely
- [ ] Default to terminal hidden; show when user opens it
