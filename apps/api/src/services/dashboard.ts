import { eq } from "drizzle-orm";
import { task } from "@fennec/db";
import type { DB } from "../lib/db";
import { getTasksByProject } from "./task";
import { getSprintsByProject } from "./sprint";
import { getCostsByProject } from "./cost";
import { getActivityByProject } from "./activity";

export async function getDashboard({
  db,
  projectId,
}: {
  db: DB;
  projectId: string;
}) {
  const [runningTasks, sprints, costs, activity] = await Promise.all([
    getTasksByProject({ db, projectId, status: "running" }),
    getSprintsByProject({ db, projectId }),
    getCostsByProject({ db, projectId }),
    getActivityByProject({ db, projectId, limit: 10 }),
  ]);

  const activeSprint = sprints.find((s) => s.status === "active") ?? null;

  let completedCount = 0;
  let totalCount = 0;

  if (activeSprint) {
    const sprintTasks = await db
      .select()
      .from(task)
      .where(eq(task.sprintId, activeSprint.id));
    totalCount = sprintTasks.length;
    completedCount = sprintTasks.filter((t) => t.status === "completed").length;
  }

  const percentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    runningTasks,
    sprintProgress: {
      active: activeSprint,
      completedCount,
      totalCount,
      percentage,
    },
    costBurn: {
      summary: costs.summary,
      todayCost: costs.timeSeries.at(-1)?.total_usd ?? 0,
      budgetLimit: costs.budgetLimit,
      budgetUsedPercent:
        costs.budgetLimit > 0
          ? Math.round((costs.summary.total_usd / costs.budgetLimit) * 100)
          : 0,
    },
    recentActivity: activity,
  };
}
