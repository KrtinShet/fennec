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

WORKDIR /home/user
USER user
