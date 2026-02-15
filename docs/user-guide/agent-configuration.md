# Agent Configuration

## Supported Models

| Model             | Provider  | Best For                                 | Relative Cost |
| ----------------- | --------- | ---------------------------------------- | ------------- |
| Claude Opus 4.6   | Anthropic | Complex architecture, multi-file changes | High          |
| Claude Sonnet 4.5 | Anthropic | Balanced quality and speed               | Medium        |
| Claude Haiku 4.5  | Anthropic | Simple edits, quick tasks                | Low           |

## API Key Configuration

1. Navigate to **Workspace Settings > API Keys**
2. Add your Anthropic API key
3. Keys are encrypted at rest and never exposed in logs

## Model Selection

Models can be configured at two levels:

### Workspace Default

- **Settings > Agent > Default Model** — applies to all projects unless overridden

### Per-Project Override

- **Project Settings > Agent > Model** — overrides workspace default for this project

## Agent Behavior Settings

| Setting       | Description                                           | Default |
| ------------- | ----------------------------------------------------- | ------- |
| Max tokens    | Maximum output tokens per agent turn                  | 8192    |
| Temperature   | Creativity vs. determinism (0.0–1.0)                  | 0.0     |
| System prompt | Additional instructions prepended to every agent call | —       |

## Cost Management

- View per-workspace cost breakdown in **Settings > Usage**
- Set spending limits per workspace or project
- Cost tracking includes input tokens, output tokens, and tool calls
