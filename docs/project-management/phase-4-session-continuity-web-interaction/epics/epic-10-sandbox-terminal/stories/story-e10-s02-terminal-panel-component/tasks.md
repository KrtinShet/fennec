# E10-S02: Tasks

## T1: Install xterm.js and xterm-addon-fit

- [x] Add `xterm` package to `apps/web/package.json`
- [x] Add `xterm-addon-fit` package for responsive terminal sizing
- [x] Add `@xterm/addon-web-links` for clickable URLs in terminal
- [x] Verify packages install and build correctly

## T2: Create terminal panel component

- [x] Create `apps/web/src/components/thread/terminal-panel.tsx`
- [x] Initialize xterm.js Terminal instance in useEffect
- [x] Mount terminal to container div using `terminal.open(container)`
- [x] Apply dark theme matching Fennec design (background, foreground, cursor colors)
- [x] Load fit addon and call `fitAddon.fit()` on mount and resize
- [x] Clean up terminal instance on unmount

## T3: Connect to sandbox WebSocket channel

- [x] Connect to `sandbox:<sandboxId>:<provider>` WebSocket channel
- [x] Send `sandbox-pty-connect` event on mount
- [x] Forward `terminal.onData` events to WebSocket as `sandbox-pty-input`
- [x] Receive WebSocket data and write to `terminal.write(data)`
- [x] Handle binary data (Uint8Array) correctly

## T4: Handle terminal resize events

- [x] Listen for container resize events (ResizeObserver)
- [x] Call `fitAddon.fit()` on container resize
- [x] Send `sandbox-pty-resize` event with new cols/rows to WebSocket
- [x] Debounce resize events to avoid excessive messages

## T5: Implement connection state UI

- [x] Show "Connecting..." state while WebSocket connection is establishing
- [x] Show "Connected" state with green indicator when PTY is active
- [x] Show "Disconnected" state with reconnect button when connection drops
- [x] Show "Reconnecting..." state during automatic reconnection
- [x] Display connection state in terminal panel header

## T6: Add terminal panel as resizable split view

- [ ] Create `apps/web/src/components/thread/thread-layout.tsx`
- [ ] Implement resizable split view: chat panel (left/top) + terminal panel (right/bottom)
- [ ] Use drag handle for manual resize
- [ ] Persist split position in local storage
- [ ] Allow collapsing terminal panel entirely
- [ ] Default to terminal hidden; show when user opens it
