import { describe, it, expect } from "vitest";
import { calculateNextRun } from "../services/flow-engine";

describe("Data Integrity", () => {
  describe("Billing service DB import", () => {
    it("billing service imports DB type from local lib/db", async () => {
      // Read the billing service source to verify the DB type import path
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/billing.ts", import.meta.url),
        "utf-8",
      );
      expect(content).toContain('import type { DB } from "../lib/db"');
      // Schema imports from @fennec/db are fine, only the DB type should be local
      expect(content).not.toContain('import type { DB } from "@fennec/db"');
    });
  });

  describe("CLI thread creation", () => {
    it("CLI route looks up project before creating thread", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../routes/cli.ts", import.meta.url),
        "utf-8",
      );
      // Verify it imports projectTable and does a lookup
      expect(content).toContain("projectTable");
      expect(content).toContain("proj.workspaceId");
      // Verify empty string workspaceId is gone
      expect(content).not.toContain('workspaceId: ""');
    });
  });

  describe("Automation validation", () => {
    it("automation service validates config against existing trigger type", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/automation.ts", import.meta.url),
        "utf-8",
      );
      // Verify that when triggerConfig is provided without triggerType,
      // it fetches the existing automation
      expect(content).toContain(
        "updates.triggerConfig && !updates.triggerType",
      );
      expect(content).toContain(
        "Cannot update config without existing trigger type",
      );
    });
  });

  describe("Cron field consistency", () => {
    it("flow-engine uses triggerConfig.schedule consistently", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/flow-engine.ts", import.meta.url),
        "utf-8",
      );
      // The processDueAutomations function should use .schedule, not .cron
      expect(content).not.toContain("triggerConfig.cron");
      expect(content).toContain("triggerConfig.schedule");
    });

    it("calculateNextRun handles standard 5-field cron expressions", () => {
      const next = calculateNextRun("*/5 * * * *");
      expect(next).toBeInstanceOf(Date);
      expect(next.getTime()).toBeGreaterThan(Date.now());
      // Minutes should be a multiple of 5
      expect(next.getMinutes() % 5).toBe(0);
    });

    it("calculateNextRun throws for invalid cron expressions", () => {
      expect(() => calculateNextRun("invalid")).toThrow(
        "Invalid cron expression",
      );
      expect(() => calculateNextRun("* * *")).toThrow(
        "Invalid cron expression",
      );
    });
  });

  describe("Template applier", () => {
    it("template-applier uses @fennec/templates package import", async () => {
      const fs = await import("fs");
      const content = fs.readFileSync(
        new URL("../services/template-applier.ts", import.meta.url),
        "utf-8",
      );
      expect(content).toContain("@fennec/templates");
      // Verify it checks for missing template
      expect(content).toContain("Template not found");
    });
  });
});
