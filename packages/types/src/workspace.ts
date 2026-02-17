export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  accentColor: string | null;
  ownerId: string;
  budgetDailyUsd: string | null;
  budgetWeeklyUsd: string | null;
  budgetMonthlyUsd: string | null;
  budgetHardStop: boolean;
  budgetAutoDowngrade: boolean;
  createdAt: Date;
  updatedAt: Date;
}
