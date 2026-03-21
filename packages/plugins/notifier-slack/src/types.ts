/** Slack Block Kit block */
export interface SlackBlock {
  type: "section" | "header" | "divider" | "actions" | "context";
  text?: { type: "mrkdwn" | "plain_text"; text: string };
  fields?: Array<{ type: "mrkdwn" | "plain_text"; text: string }>;
  elements?: Array<Record<string, unknown>>;
}

/** Slack message attachment */
export interface SlackAttachment {
  color: string;
  title: string;
  text: string;
  fields?: Array<{ title: string; value: string; short: boolean }>;
}

/** Slack message payload */
export interface SlackMessage {
  text: string;
  blocks?: SlackBlock[];
  attachments?: SlackAttachment[];
}

/** Slack API response shape */
export interface SlackApiResponse {
  ok: boolean;
  error?: string;
}
