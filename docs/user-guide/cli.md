# CLI Reference

## Installation

```bash
npm install -g @fennec/cli
# or
pnpm add -g @fennec/cli
```

## Authentication

```bash
# Login with email/password
fennec auth login

# Login with token
fennec auth login --token <api-token>

# Check auth status
fennec auth status

# Logout
fennec auth logout
```

## Thread Commands

```bash
# Create a new thread
fennec thread create --project <project-id> --message "Your request"

# List threads in a project
fennec thread list --project <project-id>

# View thread details and messages
fennec thread view <thread-id>

# Send a follow-up message
fennec thread message <thread-id> --message "Follow-up text"
```

## Session Sync

Sync local development sessions with the Fennec platform.

```bash
# Pull remote session state to local
fennec session pull <session-id>

# Push local changes to remote session
fennec session push <session-id>
```

## Configuration

```bash
# Set API base URL
fennec config set api-url https://your-fennec-instance.com

# View current configuration
fennec config list
```

## Environment Variables

| Variable         | Description                                     | Default                 |
| ---------------- | ----------------------------------------------- | ----------------------- |
| `FENNEC_API_URL` | API server URL                                  | `http://localhost:3001` |
| `FENNEC_TOKEN`   | Auth token (alternative to `fennec auth login`) | —                       |

## Flags

| Flag        | Description            |
| ----------- | ---------------------- |
| `--json`    | Output in JSON format  |
| `--verbose` | Enable verbose logging |
| `--help`    | Show command help      |
