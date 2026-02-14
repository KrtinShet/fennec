import { desc, eq } from "drizzle-orm";
import { activityEvent } from "@fennec/db";
import type { DB } from "../lib/db";

export async function getActivityByProject({
  db,
  projectId,
  limit = 50,
}: {
  db: DB;
  projectId: string;
  limit?: number;
}) {
  return db
    .select()
    .from(activityEvent)
    .where(eq(activityEvent.projectId, projectId))
    .orderBy(desc(activityEvent.createdAt))
    .limit(limit);
}
