export interface UserOnboarding {
  id: string;
  userId: string;
  completedSteps: string[];
  skippedSteps: string[];
  dismissed: boolean;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
