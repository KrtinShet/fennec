import fs from "node:fs";
import path from "node:path";
import type { IDaemonRuntime } from "./runtime.js";

export interface AgentProperties {
  name: string;
  description: string;
  color?: string;
}

interface ParsedFrontmatter {
  name?: string;
  description?: string;
  color?: string;
}

/**
 * Reads agent metadata (name, color, description) from `.claude/agents/*.md`
 * frontmatter. Used to enrich daemon messages with agent display properties.
 */
export class AgentFrontmatterReader {
  private agentProperties: Map<string, AgentProperties> = new Map();

  private workingDirectory: string;

  constructor(
    private runtime: IDaemonRuntime,
    cwd?: string,
  ) {
    this.workingDirectory = cwd ?? process.cwd();
  }

  async loadAgents(): Promise<void> {
    const agentsDir = path.join(this.workingDirectory, ".claude", "agents");
    this.runtime.logger.info("Loading agent frontmatter", {
      directory: agentsDir,
    });

    try {
      if (!fs.existsSync(agentsDir)) {
        this.runtime.logger.info("No .claude/agents directory found");
        return;
      }

      const files = fs.readdirSync(agentsDir);
      const markdownFiles = files.filter((file) => file.endsWith(".md"));

      for (const file of markdownFiles) {
        const filePath = path.join(agentsDir, file);
        try {
          const content = fs.readFileSync(filePath, "utf-8");
          const data = this.parseFrontmatter(content);

          if (data.name && data.description) {
            this.agentProperties.set(data.name, {
              name: data.name,
              description: data.description,
              color: data.color,
            });
            this.runtime.logger.info("Loaded agent", {
              name: data.name,
              color: data.color || "(none)",
            });
          }
        } catch (error) {
          this.runtime.logger.error("Failed to parse agent file", {
            file,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      this.runtime.logger.info("Agent loading complete", {
        count: this.agentProperties.size,
      });
    } catch (error) {
      this.runtime.logger.error("Failed to load agents", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  getAgentProperties(agentName: string): AgentProperties | undefined {
    return this.agentProperties.get(agentName);
  }

  getAllAgents(): Map<string, AgentProperties> {
    return this.agentProperties;
  }

  private parseFrontmatter(content: string): ParsedFrontmatter {
    const result: ParsedFrontmatter = {};
    if (!content.startsWith("---")) return result;

    let endIndex = content.indexOf("\n---\n", 4);
    if (endIndex === -1) {
      if (content.endsWith("\n---")) {
        endIndex = content.length - 4;
      } else {
        return result;
      }
    }

    const fm = content.substring(4, endIndex);

    const nameMatch = fm.match(/^name:\s*(.+)$/m);
    if (nameMatch?.[1]) result.name = nameMatch[1].trim();

    const descMatch = fm.match(/^description:\s*(.+)$/m);
    if (descMatch?.[1]) result.description = descMatch[1].trim();

    const colorMatch = fm.match(/^color:\s*(.+)$/m);
    if (colorMatch?.[1]) {
      result.color = colorMatch[1]
        .trim()
        .replace(/^["']|["']$/g, "")
        .toLowerCase();
    }

    return result;
  }
}
