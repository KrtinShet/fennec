/**
 * AI-driven idea elaboration and proposal synthesis service.
 *
 * Spawns claude --print to:
 * 1. Generate elaboration questions tailored to the idea content
 * 2. Auto-answer them based on the idea description
 * 3. Synthesize a proposal description from the answers
 *
 * No OPENAI_API_KEY needed — uses the same claude CLI already used for chat.
 */

import { spawn } from "node:child_process";
import pino from "pino";
import type { Logger } from "../logger.js";

const log: Logger = pino({ name: "idea-ai", level: "info" });

export interface GeneratedQuestion {
  text: string;
  category: string;
  answer: string;
  selectedOption: string | null;
  options: Array<{ id: string; label: string }>;
}

export interface ElaborationResult {
  questions: GeneratedQuestion[];
  summary: string;
}

export interface ProposalSynthesisResult {
  title: string;
  description: string;
}

/** Run claude CLI with a prompt, return the full text response. */
async function runClaude(prompt: string, cwd?: string): Promise<string> {
  // Use stream-json format — same as chat-agent-manager.ts.
  // The final "result" line contains the complete response text.
  const args = ["--print", "--output-format", "stream-json", "--verbose", prompt];

  // Strip Claude Code env vars to avoid nested session detection.
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key === "CLAUDECODE" || key.startsWith("CLAUDE_CODE_")) {
      delete env[key];
    }
  }

  log.debug({ promptLength: prompt.length, cwd: cwd ?? process.cwd() }, "Running claude --print");

  return new Promise<string>((resolve, reject) => {
    const proc = spawn("claude", args, {
      cwd: cwd ?? process.cwd(),
      stdio: ["pipe", "pipe", "pipe"],
      env,
    });

    // stdin must be closed for --print mode — Claude blocks on open piped stdin
    proc.stdin?.end();

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    proc.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    proc.on("error", (err) => {
      log.error({ err: err.message }, "Failed to spawn claude process");
      reject(new Error(`Failed to spawn claude: ${err.message}`));
    });

    proc.on("exit", (code) => {
      if (code !== 0) {
        log.error({ exitCode: code, stderrLength: stderr.length }, "Claude exited with non-zero code");
        reject(new Error(`claude exited with code ${code}: ${stderr.slice(0, 500)}`));
        return;
      }

      log.debug({ stdoutLength: stdout.length }, "Claude process exited normally");

      // stream-json emits JSONL — parse all lines and find the result/assistant content
      const lines = stdout.split("\n").filter((l) => l.trim());
      let resultText = "";

      for (const line of lines) {
        try {
          const obj = JSON.parse(line) as Record<string, unknown>;

          // The "result" message type is the final summary containing the full response
          if (obj.type === "result" && typeof obj.result === "string") {
            resultText = obj.result;
            break;
          }

          // Accumulate assistant text from stream events
          if (obj.type === "assistant") {
            const msg = obj.message as Record<string, unknown> | undefined;
            const content = msg?.content;
            if (Array.isArray(content)) {
              for (const block of content as Array<{ type: string; text?: string }>) {
                if (block.type === "text" && typeof block.text === "string") {
                  resultText += block.text;
                }
              }
            }
          }
        } catch {
          // Non-JSON line — skip
        }
      }

      if (!resultText) {
        log.warn({ stdoutLength: stdout.length }, "Could not parse result from stream-json — falling back to raw stdout");
        resolve(stdout.trim());
      } else {
        log.debug({ resultLength: resultText.length }, "Parsed result from claude response");
        resolve(resultText);
      }
    });
  });
}

/** Extract JSON from Claude's response, stripping markdown code blocks if present. */
function extractJson(text: string): unknown {
  // Try raw first
  try {
    return JSON.parse(text.trim());
  } catch {
    // Try extracting from ```json ... ``` block
    const match = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
    if (match?.[1]) {
      return JSON.parse(match[1].trim());
    }
    // Try to find a JSON object or array anywhere in the text
    const objMatch = /(\{[\s\S]*\}|\[[\s\S]*\])/.exec(text);
    if (objMatch?.[1]) {
      return JSON.parse(objMatch[1]);
    }
    throw new Error(`Could not extract JSON from response: ${text.slice(0, 200)}`);
  }
}

/**
 * Use Claude to generate elaboration questions and auto-answer them
 * based on the idea title and content.
 */
export async function elaborateIdeaWithAI(
  title: string,
  content: string | null,
): Promise<ElaborationResult> {
  const ideaText = content ? `Title: ${title}\n\nDescription: ${content}` : `Title: ${title}`;

  const prompt = `You are an AI product manager helping elaborate a software feature idea.

Given this idea:
${ideaText}

Generate 5 targeted elaboration questions and answer each one based on your understanding of the idea. The questions should cover: goal, scope, technical approach, user impact, and risks.

Respond with ONLY a valid JSON object in this exact format (no markdown, no explanation):
{
  "questions": [
    {
      "text": "What is the primary goal of this feature?",
      "category": "functional",
      "options": [
        { "id": "new_capability", "label": "New capability" },
        { "id": "improvement", "label": "Improvement to existing" },
        { "id": "bug_fix", "label": "Bug fix" }
      ],
      "selectedOption": "new_capability",
      "answer": "This adds a new capability to..."
    }
  ],
  "summary": "A 2-3 sentence summary synthesizing the key decisions made during elaboration."
}

Categories to use: functional, scope, technical_context, user_scenario, non_functional
Make options specific to the idea content. Answer each question thoughtfully.`;

  log.info({ title, hasContent: !!content }, "Starting AI elaboration");
  const raw = await runClaude(prompt);
  const parsed = extractJson(raw) as ElaborationResult;

  if (!parsed.questions || !Array.isArray(parsed.questions)) {
    log.error({ rawLength: raw.length }, "Invalid elaboration result — missing questions array");
    throw new Error("Invalid elaboration result: missing questions array");
  }

  log.info({ questionCount: parsed.questions.length, summaryLength: parsed.summary?.length ?? 0 }, "AI elaboration completed");
  return parsed;
}

/**
 * Use Claude to synthesize a proposal from elaboration answers.
 */
export async function synthesizeProposalWithAI(
  title: string,
  content: string | null,
  questions: Array<{ text: string; answer: string | null; customText: string | null }>,
): Promise<ProposalSynthesisResult> {
  const ideaText = content ? `Title: ${title}\n\nDescription: ${content}` : `Title: ${title}`;

  const qaText = questions
    .map((q, i) => `Q${i + 1}: ${q.text}\nA: ${q.answer ?? q.customText ?? "(no answer)"}`)
    .join("\n\n");

  const prompt = `You are an AI product manager writing a formal implementation proposal.

Original idea:
${ideaText}

Elaboration Q&A:
${qaText}

Write a concise implementation proposal. Respond with ONLY a valid JSON object (no markdown):
{
  "title": "A clear, specific proposal title (not just the idea title)",
  "description": "2-4 paragraphs covering: what will be built, why it matters, key technical decisions, and acceptance criteria. Be concrete and actionable."
}`;

  log.info({ title, hasContent: !!content, questionCount: questions.length }, "Starting AI proposal synthesis");
  const raw = await runClaude(prompt);
  const parsed = extractJson(raw) as ProposalSynthesisResult;

  if (!parsed.title || !parsed.description) {
    log.error({ rawLength: raw.length }, "Invalid synthesis result — missing title or description");
    throw new Error("Invalid synthesis result: missing title or description");
  }

  log.info({ proposalTitle: parsed.title, descriptionLength: parsed.description.length }, "AI proposal synthesis completed");
  return parsed;
}
