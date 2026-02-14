# E14: Environment & Credential Management

## Overview

Build the infrastructure for managing environment variables, agent credentials, MCP server configuration, and setup scripts. All sensitive data is encrypted at rest using AES-256-GCM. Environment variables and credentials are injected into sandboxes at boot time, and custom setup scripts run during one-time sandbox initialization.

## Priority

MEDIUM -- Required for production-grade agent execution with real-world repositories.

## Dependencies

- E01 (Sandbox Package) -- Credentials and env vars are injected during sandbox setup
- E03 (API Services) -- CRUD endpoints for environment management

## Stories

| ID      | Story                                                                                                | Estimate        | Status      |
| ------- | ---------------------------------------------------------------------------------------------------- | --------------- | ----------- |
| E14-S01 | [Environment Variable Management](./stories/story-e14-s01-environment-variable-management/README.md) | Week 13 Day 1-3 | Not Started |
| E14-S02 | [Agent Credential Management](./stories/story-e14-s02-agent-credential-management/README.md)         | Week 13 Day 3-5 | Not Started |
| E14-S03 | [MCP Server Configuration](./stories/story-e14-s03-mcp-server-configuration/README.md)               | Week 14 Day 1-2 | Not Started |
| E14-S04 | [Setup Script Management](./stories/story-e14-s04-setup-script-management/README.md)                 | Week 14 Day 2-3 | Not Started |

## Technical Notes

- Encryption utility at `packages/utils/src/encryption.ts` using AES-256-GCM
- Environment settings scoped per repository
- MCP config merges built-in Fennec MCP with user-configured MCPs
- Setup scripts are `fennec-setup.sh` files that run in the sandbox with a timeout
