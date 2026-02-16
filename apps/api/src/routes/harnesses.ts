import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";

// Harness definitions (matches CLI registry)
const HARNESS_DEFINITIONS = [
  {
    id: "claude",
    name: "Claude Code",
    command: "claude",
    capabilities: {
      streaming: true,
      sessionResume: true,
      mcpSupport: true,
      systemPrompt: true,
      permissionModes: true,
    },
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    command: "gemini",
    capabilities: {
      streaming: true,
      sessionResume: true,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "codex",
    name: "OpenAI Codex",
    command: "codex",
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "amp",
    name: "Amp (Sourcegraph)",
    command: "amp",
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: true,
    },
  },
  {
    id: "opencode",
    name: "OpenCode",
    command: "opencode",
    capabilities: {
      streaming: true,
      sessionResume: false,
      mcpSupport: false,
      systemPrompt: false,
      permissionModes: false,
    },
  },
];

const router = new Hono<AuthEnv>();

router.get("/harnesses", (c) => {
  return c.json({ data: HARNESS_DEFINITIONS });
});

export { router as harnessRoutes };
