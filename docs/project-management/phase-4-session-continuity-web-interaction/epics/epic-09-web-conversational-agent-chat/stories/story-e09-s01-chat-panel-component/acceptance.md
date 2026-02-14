# E09-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Users can view streaming agent output

- [ ] Agent text appears incrementally as it streams (not all at once)
- [ ] Tool calls are displayed with name and expandable detail
- [ ] Messages scroll to keep latest content visible
- [ ] Streaming works without page refresh

### AC2: Users can send follow-up messages

- [ ] Message input accepts text and sends on submit
- [ ] Sent messages appear in the message list immediately (optimistic)
- [ ] Cmd/Ctrl+Enter shortcut works
- [ ] Input disables during send and re-enables after

### AC3: Thread status is visible and accurate

- [ ] Status indicator shows current thread state
- [ ] Status updates in real-time when agent starts/stops
- [ ] Visual distinction between active (working) and idle (awaiting_input) states

### AC4: Chat panel handles edge cases

- [ ] Empty threads show appropriate placeholder
- [ ] Long messages render without layout breaking
- [ ] Rapid messages don't cause rendering issues
- [ ] User can scroll up to read history while agent streams
