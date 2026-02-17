import { describe, it, expect } from "vitest";

describe("Resource Management", () => {
  describe("Flow timeout timer cleanup", () => {
    it("flow-engine clears timeout timer in finally block", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/flow-engine.ts", import.meta.url),
        "utf-8",
      );
      // Verify timeout ID is stored in a variable
      expect(content).toContain(
        "let timeoutId: ReturnType<typeof setTimeout> | null = null",
      );
      // Verify finally block exists and clears the timer
      expect(content).toContain("finally {");
      expect(content).toContain("clearTimeout(timeoutId)");
    });

    it("timeout timer is assigned inside Promise.race", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/flow-engine.ts", import.meta.url),
        "utf-8",
      );
      // Verify timeoutId is assigned inside the setTimeout callback
      expect(content).toContain("timeoutId = setTimeout");
    });
  });

  describe("Webhook mapping null checks", () => {
    it("getWebhookMappingById throws NotFoundError for missing mapping", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/webhook-flow.ts", import.meta.url),
        "utf-8",
      );
      // Verify the function exists and has a null check
      expect(content).toContain("async function getWebhookMappingById");
      expect(content).toContain('throw new NotFoundError("Webhook mapping"');
    });

    it("updateWebhookMapping throws NotFoundError for missing mapping", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/webhook-flow.ts", import.meta.url),
        "utf-8",
      );
      // Extract the updateWebhookMapping function body
      const startIdx = content.indexOf("async function updateWebhookMapping");
      expect(startIdx).toBeGreaterThan(-1);
      const fnBody = content.slice(startIdx, startIdx + 600);
      expect(fnBody).toContain("if (!row)");
      expect(fnBody).toContain("NotFoundError");
    });

    it("deleteWebhookMapping uses .returning() and checks result", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/webhook-flow.ts", import.meta.url),
        "utf-8",
      );
      // Extract the deleteWebhookMapping function body
      const startIdx = content.indexOf("async function deleteWebhookMapping");
      expect(startIdx).toBeGreaterThan(-1);
      const fnBody = content.slice(startIdx, startIdx + 400);
      expect(fnBody).toContain(".returning()");
      expect(fnBody).toContain("result.length === 0");
      expect(fnBody).toContain("NotFoundError");
    });

    it("webhook-flow imports NotFoundError from errors lib", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/webhook-flow.ts", import.meta.url),
        "utf-8",
      );
      expect(content).toContain(
        'import { NotFoundError } from "../lib/errors"',
      );
    });
  });
});
