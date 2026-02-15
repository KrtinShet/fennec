import { Hono } from "hono";
import type { AuthEnv } from "../middleware/auth";
import { getDb } from "../lib/db";
import { handleError } from "../middleware/error-handler";
import * as onboardingService from "../services/onboarding";

const onboardingRoutes = new Hono<AuthEnv>();

onboardingRoutes.get("/onboarding/status", async (c) => {
  try {
    const db = getDb();
    const userId = c.get("userId");
    const data = await onboardingService.getOnboardingStatus({ db, userId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

onboardingRoutes.post("/onboarding/complete-step", async (c) => {
  try {
    const db = getDb();
    const userId = c.get("userId");
    const { step } = await c.req.json<{ step: string }>();
    const data = await onboardingService.completeOnboardingStep({
      db,
      userId,
      step,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

onboardingRoutes.post("/onboarding/skip-step", async (c) => {
  try {
    const db = getDb();
    const userId = c.get("userId");
    const { step } = await c.req.json<{ step: string }>();
    const data = await onboardingService.skipOnboardingStep({
      db,
      userId,
      step,
    });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

onboardingRoutes.post("/onboarding/dismiss", async (c) => {
  try {
    const db = getDb();
    const userId = c.get("userId");
    const data = await onboardingService.dismissOnboarding({ db, userId });
    return c.json({ data });
  } catch (err) {
    return handleError(err as Error, c);
  }
});

export { onboardingRoutes };
