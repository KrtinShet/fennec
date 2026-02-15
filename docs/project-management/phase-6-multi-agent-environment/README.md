# Phase 6: Multi-Agent & Environment Management

## Overview

Phase 6 extends Fennec beyond Claude Code to support multiple AI agent backends (Gemini, Codex, Amp, OpenCode) and provides environment/credential management for sandboxed execution. This makes Fennec agent-agnostic and production-ready for teams with diverse tooling preferences.

## Goals

- Build a pluggable agent adapter framework so the daemon can spawn any supported AI agent
- Implement adapters for Gemini, Codex, Amp, and OpenCode alongside existing Claude support
- Create environment variable management with encrypted storage and per-repo scoping
- Build agent credential management for storing and injecting API keys into sandboxes
- Support MCP server configuration (built-in + user-defined)
- Allow custom setup scripts per repository

## Dependencies

- Phase 1 (E01 - Sandbox package, E02 - Daemon with Claude adapter, E03 - API services)

## Epics

| ID  | Epic                                                                                               | Priority | Dependencies | Sprint |
| --- | -------------------------------------------------------------------------------------------------- | -------- | ------------ | ------ |
| E13 | [Multi-Agent Support](./epics/epic-13-multi-agent-support/README.md)                               | MEDIUM   | E02          | SPR-06 |
| E14 | [Environment & Credential Management](./epics/epic-14-environment-credential-management/README.md) | MEDIUM   | E01, E03     | SPR-07 |

## Timeline

- **SPR-06** (Week 11-12): Multi-agent adapter framework and agent implementations
- **SPR-07** (Week 13-14): Environment variables, credentials, MCP config, setup scripts

## Success Criteria

- [x] Daemon can spawn Claude, Gemini, Codex, Amp, and OpenCode agents through a unified interface
- [x] All agent outputs are normalized to a common message format
- [x] Users can select which agent to use per thread from the UI
- [x] Environment variables are encrypted at rest and injected into sandboxes
- [x] Agent credentials (API keys, OAuth tokens) are securely stored and injected
- [x] MCP server configurations merge built-in tools with user-defined tools
- [x] Custom setup scripts execute during sandbox boot with output logged
