# E13-S03: Acceptance Criteria

## Outcome-Based Criteria

### AC1: All five agent types can be spawned

- [ ] Daemon can spawn Claude, Gemini, Codex, Amp, and OpenCode agents
- [ ] Each agent type is registered in the agent registry
- [ ] Unknown agent types produce a descriptive error

### AC2: All agents produce normalized output

- [ ] Codex output is parsed into `AgentMessage` format matching Claude's shape
- [ ] Amp output is parsed with user message echoes filtered out
- [ ] OpenCode output is parsed into `AgentMessage` format
- [ ] Thread view renders all agent outputs identically

### AC3: Credentials are correctly set up in sandbox

- [ ] Each agent's required credential files are written during sandbox setup
- [ ] Credential files have correct permissions
- [ ] Missing credentials fail with clear error before agent spawn
- [ ] No credentials are leaked in logs or error messages

### AC4: Amp adapter filters echoed user messages

- [ ] Amp's tendency to echo user input does not produce duplicate messages
- [ ] Only genuine assistant responses are forwarded as `AgentMessage`
