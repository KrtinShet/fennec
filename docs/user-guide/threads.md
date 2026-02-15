# Thread Workflows

## Overview

Threads are the universal entry point in Fennec. A conversation becomes requirements, then tasks, then executed code — all within a single thread.

## Creating a Thread

### From the Web App

1. Navigate to a project
2. Click **New Thread**
3. Type your message and press **Send**

### From a Task

- Click **Create Thread** on any task card to start a focused conversation about that task

### From the CLI

```bash
fennec thread create --project <project-id> --message "Your request here"
```

## Message Types

| Type               | Description                                                   |
| ------------------ | ------------------------------------------------------------- |
| **User message**   | Your natural language input                                   |
| **Agent response** | AI-generated text explaining its approach                     |
| **Tool call**      | Commands the agent executed (file edits, shell commands)      |
| **File diff**      | Code changes made by the agent, shown as unified diffs        |
| **Task proposal**  | Structured tasks the agent suggests based on the conversation |

## Follow-Up Messages

Continue the conversation by sending additional messages. The agent maintains full context of the thread.

- Ask for changes: "Can you also add input validation?"
- Request clarification: "Why did you use that library?"
- Redirect: "Actually, let's use PostgreSQL instead of SQLite"

## Stopping a Thread

- Click the **Stop** button to cancel the currently running agent
- The agent will complete its current tool call then stop
- All work done so far is preserved

## Thread Completion

When the agent finishes:

1. Review the generated code changes
2. Review any task proposals
3. Accept, modify, or reject the proposals
4. Accepted tasks enter the project backlog

## Common Workflows

### Bug Fix

> "Fix the login form — it crashes when the email field is empty"

### New Feature

> "Add a user settings page with profile editing and password change"

### Refactoring

> "Refactor the database queries to use prepared statements"

### Code Review

> "Review the authentication middleware for security issues"
