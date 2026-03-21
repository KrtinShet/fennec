import { describe, it, expect } from "vitest";
import {
  formatNotification,
  formatTaskCompleted,
  formatAgentNeedsInput,
  formatDecompositionReady,
  formatBuildFailure,
  formatBudgetAlert,
} from "../formatter.js";
import type { Notification } from "@fennec/core";

describe("formatter", () => {
  // ---- formatNotification ----

  describe("formatNotification", () => {
    it("formats an info notification", () => {
      const notification: Notification = {
        type: "info",
        title: "Deployment complete",
        body: "The deployment to production finished successfully.",
      };

      const message = formatNotification(notification);

      expect(message.text).toBe("[Info] Deployment complete");
      expect(message.blocks).toBeDefined();
      expect(message.blocks).toHaveLength(2); // header + body
      expect(message.blocks?.[0]?.type).toBe("header");
      expect(message.blocks?.[0]?.text?.text).toBe("Deployment complete");
      expect(message.blocks?.[1]?.type).toBe("section");
      expect(message.blocks?.[1]?.text?.text).toContain("deployment to production");
      expect(message.attachments).toHaveLength(1);
      expect(message.attachments?.[0]?.color).toBe("#2196F3");
    });

    it("formats a warning notification", () => {
      const notification: Notification = {
        type: "warning",
        title: "High memory usage",
        body: "Memory usage exceeded 80%.",
      };

      const message = formatNotification(notification);

      expect(message.text).toBe("[Warning] High memory usage");
      expect(message.attachments?.[0]?.color).toBe("#FF9800");
    });

    it("formats an action notification", () => {
      const notification: Notification = {
        type: "action",
        title: "Review required",
        body: "PR #42 needs your review.",
      };

      const message = formatNotification(notification);

      expect(message.text).toBe("[Action Required] Review required");
      expect(message.attachments?.[0]?.color).toBe("#4CAF50");
    });

    it("formats an escalation notification", () => {
      const notification: Notification = {
        type: "escalation",
        title: "CI broken",
        body: "Main branch CI has been failing for 30 minutes.",
      };

      const message = formatNotification(notification);

      expect(message.text).toBe("[Escalation] CI broken");
      expect(message.attachments?.[0]?.color).toBe("#F44336");
    });

    it("includes metadata fields when present", () => {
      const notification: Notification = {
        type: "info",
        title: "Task update",
        body: "Task status changed.",
        metadata: {
          projectId: "proj-123",
          taskId: "task-456",
        },
      };

      const message = formatNotification(notification);

      // header + body + metadata section
      expect(message.blocks).toHaveLength(3);
      const metadataBlock = message.blocks?.[2];
      expect(metadataBlock?.type).toBe("section");
      expect(metadataBlock?.fields).toHaveLength(2);
      expect(metadataBlock?.fields?.[0]?.text).toContain("projectId");
    });

    it("skips metadata section when metadata is empty", () => {
      const notification: Notification = {
        type: "info",
        title: "Simple",
        body: "No metadata.",
        metadata: {},
      };

      const message = formatNotification(notification);

      expect(message.blocks).toHaveLength(2); // header + body only
    });

    it("skips undefined/null metadata values", () => {
      const notification: Notification = {
        type: "info",
        title: "Filtered",
        body: "Some null values.",
        metadata: {
          valid: "yes",
          empty: undefined,
          nul: null,
        },
      };

      const message = formatNotification(notification);

      const metadataBlock = message.blocks?.[2];
      expect(metadataBlock?.fields).toHaveLength(1);
      expect(metadataBlock?.fields?.[0]?.text).toContain("valid");
    });
  });

  // ---- formatTaskCompleted ----

  describe("formatTaskCompleted", () => {
    it("formats task completion with all fields", () => {
      const message = formatTaskCompleted({
        title: "Add authentication",
        id: "task-123",
        projectName: "Fennec",
        cost: 0.0542,
        duration: 45000,
      });

      expect(message.text).toBe("Task completed: Add authentication");
      expect(message.blocks?.[0]?.text?.text).toBe("Task Completed");
      expect(message.blocks?.[1]?.fields).toHaveLength(4);
      expect(message.blocks?.[1]?.fields?.[0]?.text).toContain("Add authentication");
      expect(message.blocks?.[1]?.fields?.[1]?.text).toContain("Fennec");
      expect(message.blocks?.[1]?.fields?.[2]?.text).toContain("$0.0542");
      expect(message.blocks?.[1]?.fields?.[3]?.text).toContain("45s");
    });
  });

  // ---- formatAgentNeedsInput ----

  describe("formatAgentNeedsInput", () => {
    it("formats agent input request", () => {
      const message = formatAgentNeedsInput({
        taskTitle: "Fix login bug",
        reason: "Cannot determine which auth provider to use",
        sessionId: "sess-abc",
      });

      expect(message.text).toBe("Agent needs input: Fix login bug");
      expect(message.blocks?.[0]?.text?.text).toBe("Agent Needs Input");
      expect(message.blocks?.[1]?.text?.text).toContain("Fix login bug");
      expect(message.blocks?.[1]?.text?.text).toContain("auth provider");
      expect(message.blocks?.[1]?.text?.text).toContain("sess-abc");
    });
  });

  // ---- formatDecompositionReady ----

  describe("formatDecompositionReady", () => {
    it("formats decomposition plan", () => {
      const message = formatDecompositionReady({
        intent: "Add user authentication",
        taskCount: 5,
        projectName: "Fennec",
      });

      expect(message.text).toContain("Decomposition ready");
      expect(message.blocks?.[1]?.text?.text).toContain("Add user authentication");
      expect(message.blocks?.[1]?.text?.text).toContain("Fennec");
      expect(message.blocks?.[1]?.text?.text).toContain("5");
    });
  });

  // ---- formatBuildFailure ----

  describe("formatBuildFailure", () => {
    it("formats build failure with error details", () => {
      const message = formatBuildFailure({
        taskTitle: "Refactor API routes",
        error: "Type error: Property 'x' does not exist on type 'Y'",
        projectName: "Fennec",
      });

      expect(message.text).toBe("Build failed: Refactor API routes");
      expect(message.blocks?.[0]?.text?.text).toBe("Build Failed");
      expect(message.blocks?.[1]?.fields?.[0]?.text).toContain("Refactor API routes");
      expect(message.blocks?.[1]?.fields?.[1]?.text).toContain("Fennec");
      expect(message.blocks?.[2]?.text?.text).toContain("Type error");
      expect(message.attachments?.[0]?.color).toBe("#F44336");
    });
  });

  // ---- formatBudgetAlert ----

  describe("formatBudgetAlert", () => {
    it("formats budget alert with percentage", () => {
      const message = formatBudgetAlert({
        projectName: "Fennec",
        spent: 4.5,
        ceiling: 5.0,
        pressure: 0.9,
      });

      expect(message.text).toContain("90%");
      expect(message.text).toContain("Fennec");
      expect(message.blocks?.[1]?.fields?.[0]?.text).toContain("Fennec");
      expect(message.blocks?.[1]?.fields?.[1]?.text).toContain("90%");
      expect(message.blocks?.[1]?.fields?.[2]?.text).toContain("$4.5000");
      expect(message.blocks?.[1]?.fields?.[3]?.text).toContain("$5.0000");
    });

    it("uses red color when budget above 90%", () => {
      const message = formatBudgetAlert({
        projectName: "Fennec",
        spent: 9.5,
        ceiling: 10.0,
        pressure: 0.95,
      });

      expect(message.attachments?.[0]?.color).toBe("#F44336");
    });

    it("uses orange color when budget below 90%", () => {
      const message = formatBudgetAlert({
        projectName: "Fennec",
        spent: 7.0,
        ceiling: 10.0,
        pressure: 0.7,
      });

      expect(message.attachments?.[0]?.color).toBe("#FF9800");
    });
  });
});
