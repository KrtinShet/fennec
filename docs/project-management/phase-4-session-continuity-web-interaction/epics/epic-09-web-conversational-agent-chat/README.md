# E09: Web-Based Conversational Agent Chat

## Overview

Build the web chat interface that enables users to interact with agents directly in the browser. This includes a chat panel with streaming output, a message dispatch endpoint that handles queuing and session management, beautiful rendering of agent output (tool calls, code blocks), and the ability to stop and redirect agents mid-execution.

## Priority

HIGH -- Core user-facing feature for web interaction with agents.

## Dependencies

- E08 (Session Continuity Model) -- session IDs and thread status machine
- E04 (Realtime WebSocket) -- streaming agent output to browser

## Stories

| ID      | Story                                                                                    | Estimate       | Status      |
| ------- | ---------------------------------------------------------------------------------------- | -------------- | ----------- |
| E09-S01 | [Chat Panel Component](./stories/story-e09-s01-chat-panel-component/README.md)           | Week 7 Day 4-5 | Not Started |
| E09-S02 | [Message Dispatch Endpoint](./stories/story-e09-s02-message-dispatch-endpoint/README.md) | Week 8 Day 1-2 | Not Started |
| E09-S03 | [Agent Output Rendering](./stories/story-e09-s03-agent-output-rendering/README.md)       | Week 8 Day 2-3 | Not Started |
| E09-S04 | [Stop & Redirect Agent](./stories/story-e09-s04-stop-redirect-agent/README.md)           | Week 8 Day 3-4 | Not Started |

## Technical Notes

- Chat panel integrates with WebSocket context for real-time updates
- Message dispatch checks thread lock status and queues messages when agent is working
- Agent output includes text, tool_use events, code blocks, and inline images
- Stop uses the daemon's stop mechanism; thread transitions to `awaiting_input`
- UI follows dark-first design with Fennec Orange accent
