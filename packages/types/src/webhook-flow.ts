export interface WebhookFlowMapping {
  id: string;
  workspaceId: string;
  eventType: string;
  flowId: string;
  enabled: boolean;
  config: unknown;
  createdAt: Date;
  updatedAt: Date;
}
