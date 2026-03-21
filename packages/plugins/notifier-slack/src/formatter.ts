import type { Notification } from "@fennec/core";
import type { SlackMessage } from "./types.js";

/** Color palette for notification types */
const COLORS: Record<Notification["type"], string> = {
  info: "#2196F3",
  warning: "#FF9800",
  action: "#4CAF50",
  escalation: "#F44336",
};

/** Emoji-free prefix labels for notification types */
const LABELS: Record<Notification["type"], string> = {
  info: "Info",
  warning: "Warning",
  action: "Action Required",
  escalation: "Escalation",
};

/**
 * Format a Fennec Notification into a Slack message with Block Kit.
 */
export function formatNotification(notification: Notification): SlackMessage {
  const label = LABELS[notification.type];
  const color = COLORS[notification.type];

  const blocks: SlackMessage["blocks"] = [
    {
      type: "header",
      text: { type: "plain_text", text: notification.title },
    },
    {
      type: "section",
      text: { type: "mrkdwn", text: notification.body },
    },
  ];

  // Add metadata fields if present
  if (notification.metadata && Object.keys(notification.metadata).length > 0) {
    const fields = Object.entries(notification.metadata)
      .filter(([, v]) => v !== undefined && v !== null)
      .slice(0, 10) // Slack allows max 10 fields per section
      .map(([key, value]) => ({
        type: "mrkdwn" as const,
        text: `*${key}:*\n${String(value)}`,
      }));

    if (fields.length > 0) {
      blocks.push({ type: "section", fields });
    }
  }

  return {
    text: `[${label}] ${notification.title}`,
    blocks,
    attachments: [
      {
        color,
        title: label,
        text: notification.body,
      },
    ],
  };
}

/**
 * Format a task completion event into a Slack message.
 */
export function formatTaskCompleted(task: {
  title: string;
  id: string;
  projectName: string;
  cost: number;
  duration: number;
}): SlackMessage {
  return {
    text: `Task completed: ${task.title}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "Task Completed" },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Task:*\n${task.title}` },
          { type: "mrkdwn", text: `*Project:*\n${task.projectName}` },
          { type: "mrkdwn", text: `*Cost:*\n$${task.cost.toFixed(4)}` },
          {
            type: "mrkdwn",
            text: `*Duration:*\n${String(Math.round(task.duration / 1000))}s`,
          },
        ],
      },
    ],
  };
}

/**
 * Format an agent-needs-input event into a Slack message.
 */
export function formatAgentNeedsInput(session: {
  taskTitle: string;
  reason: string;
  sessionId: string;
}): SlackMessage {
  return {
    text: `Agent needs input: ${session.taskTitle}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "Agent Needs Input" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${session.taskTitle}*\n${session.reason}\n\n_Session: ${session.sessionId}_`,
        },
      },
    ],
  };
}

/**
 * Format a decomposition-ready event into a Slack message.
 */
export function formatDecompositionReady(plan: {
  intent: string;
  taskCount: number;
  projectName: string;
}): SlackMessage {
  return {
    text: `Decomposition ready for review: ${plan.intent}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "Decomposition Ready" },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Intent:* ${plan.intent}\n*Project:* ${plan.projectName}\n*Tasks:* ${String(plan.taskCount)}`,
        },
      },
    ],
  };
}

/**
 * Format a build failure event into a Slack message.
 */
export function formatBuildFailure(failure: {
  taskTitle: string;
  error: string;
  projectName: string;
}): SlackMessage {
  return {
    text: `Build failed: ${failure.taskTitle}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "Build Failed" },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Task:*\n${failure.taskTitle}` },
          { type: "mrkdwn", text: `*Project:*\n${failure.projectName}` },
        ],
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Error:*\n\`\`\`${failure.error}\`\`\``,
        },
      },
    ],
    attachments: [
      {
        color: "#F44336",
        title: "Build Failure",
        text: failure.error,
      },
    ],
  };
}

/**
 * Format a budget alert event into a Slack message.
 */
export function formatBudgetAlert(alert: {
  projectName: string;
  spent: number;
  ceiling: number;
  pressure: number;
}): SlackMessage {
  const percentage = Math.round(alert.pressure * 100);
  return {
    text: `Budget alert: ${alert.projectName} at ${String(percentage)}%`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "Budget Alert" },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Project:*\n${alert.projectName}` },
          { type: "mrkdwn", text: `*Usage:*\n${String(percentage)}%` },
          { type: "mrkdwn", text: `*Spent:*\n$${alert.spent.toFixed(4)}` },
          { type: "mrkdwn", text: `*Ceiling:*\n$${alert.ceiling.toFixed(4)}` },
        ],
      },
    ],
    attachments: [
      {
        color: percentage >= 90 ? "#F44336" : "#FF9800",
        title: "Budget Alert",
        text: `${alert.projectName} has used ${String(percentage)}% of its budget ($${alert.spent.toFixed(2)} / $${alert.ceiling.toFixed(2)})`,
      },
    ],
  };
}
