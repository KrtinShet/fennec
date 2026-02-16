FROM node:20-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      git \
      curl \
      build-essential \
      ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install Claude Code CLI and OpenAI Codex CLI globally
RUN npm install -g @anthropic-ai/claude-code @openai/codex

RUN useradd -m -s /bin/bash user

# Create Fennec directory for daemon and MCP server
RUN mkdir -p /home/user/.fennec && chown user:user /home/user/.fennec

# Copy MCP server binary (if available during build)
COPY --chown=user:user mcp-server.mjs /home/user/.fennec/mcp-server.mjs

WORKDIR /home/user
USER user
