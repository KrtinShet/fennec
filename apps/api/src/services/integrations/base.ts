export interface NotificationPayload {
  event: string;
  title: string;
  message: string;
  url?: string;
  metadata?: Record<string, unknown>;
}

export interface IIntegration {
  configure(config: Record<string, unknown>): Promise<void>;
  sendNotification(payload: NotificationPayload): Promise<{ success: boolean }>;
  handleWebhook(
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
  getStatus(): Promise<{
    connected: boolean;
    error?: string;
  }>;
}
