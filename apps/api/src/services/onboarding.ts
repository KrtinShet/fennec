import { eq } from "drizzle-orm";
import { userOnboarding } from "@fennec/db";
import type { DB } from "../lib/db";

const ONBOARDING_STEPS = [
  "create_workspace",
  "connect_github",
  "create_project",
  "create_thread",
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export async function getOnboardingStatus({
  db,
  userId,
}: {
  db: DB;
  userId: string;
}) {
  const [record] = await db
    .select()
    .from(userOnboarding)
    .where(eq(userOnboarding.userId, userId))
    .limit(1);

  if (!record) {
    return {
      completedSteps: [] as string[],
      skippedSteps: [] as string[],
      dismissed: false,
      completedAt: null,
      totalSteps: ONBOARDING_STEPS.length,
      steps: ONBOARDING_STEPS,
    };
  }

  return {
    completedSteps: (record.completedSteps ?? []) as string[],
    skippedSteps: (record.skippedSteps ?? []) as string[],
    dismissed: record.dismissed,
    completedAt: record.completedAt,
    totalSteps: ONBOARDING_STEPS.length,
    steps: ONBOARDING_STEPS,
  };
}

export async function completeOnboardingStep({
  db,
  userId,
  step,
}: {
  db: DB;
  userId: string;
  step: string;
}) {
  const [existing] = await db
    .select()
    .from(userOnboarding)
    .where(eq(userOnboarding.userId, userId))
    .limit(1);

  const completedSteps = [...((existing?.completedSteps as string[]) ?? [])];
  if (!completedSteps.includes(step)) {
    completedSteps.push(step);
  }

  const allDone = ONBOARDING_STEPS.every((s) => completedSteps.includes(s));

  if (existing) {
    const [updated] = await db
      .update(userOnboarding)
      .set({
        completedSteps,
        completedAt: allDone ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(userOnboarding.userId, userId))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(userOnboarding)
    .values({
      userId,
      completedSteps,
      completedAt: allDone ? new Date() : null,
    })
    .returning();
  return created;
}

export async function skipOnboardingStep({
  db,
  userId,
  step,
}: {
  db: DB;
  userId: string;
  step: string;
}) {
  const [existing] = await db
    .select()
    .from(userOnboarding)
    .where(eq(userOnboarding.userId, userId))
    .limit(1);

  const skippedSteps = [...((existing?.skippedSteps as string[]) ?? [])];
  if (!skippedSteps.includes(step)) {
    skippedSteps.push(step);
  }

  if (existing) {
    const [updated] = await db
      .update(userOnboarding)
      .set({ skippedSteps, updatedAt: new Date() })
      .where(eq(userOnboarding.userId, userId))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(userOnboarding)
    .values({ userId, skippedSteps })
    .returning();
  return created;
}

export async function dismissOnboarding({
  db,
  userId,
}: {
  db: DB;
  userId: string;
}) {
  const [existing] = await db
    .select()
    .from(userOnboarding)
    .where(eq(userOnboarding.userId, userId))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(userOnboarding)
      .set({ dismissed: true, updatedAt: new Date() })
      .where(eq(userOnboarding.userId, userId))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(userOnboarding)
    .values({ userId, dismissed: true })
    .returning();
  return created;
}
