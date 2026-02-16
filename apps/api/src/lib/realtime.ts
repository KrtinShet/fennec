import { ChannelManager, createRealtimeHandler } from "@fennec/realtime";
import { createAuth } from "@fennec/auth";
import { thread, workspaceMember } from "@fennec/db";
import { eq, and } from "drizzle-orm";
import { getDb } from "./db";

let _handler: ReturnType<typeof createRealtimeHandler> | null = null;

export function getRealtimeHandler() {
  if (!_handler) {
    _handler = createRealtimeHandler({
      authValidator: async (token) => {
        const auth = createAuth(getDb());
        // Use Better Auth's bearer token validation (from bearer plugin)
        const session = await auth.api.getSession({
          headers: new Headers({ Authorization: `Bearer ${token}` }),
        });
        if (!session) return null;
        return { userId: session.user.id, workspaceId: "" };
      },

      authorizeChannel: async (channel, auth) => {
        const db = getDb();

        if (channel.type === "thread") {
          // Verify the thread belongs to a workspace the user is a member of
          const row = await db
            .select({ workspaceId: thread.workspaceId })
            .from(thread)
            .where(eq(thread.id, channel.id))
            .limit(1)
            .then((rows) => rows[0]);
          if (!row) return false;

          const membership = await db
            .select({ id: workspaceMember.id })
            .from(workspaceMember)
            .where(
              and(
                eq(workspaceMember.workspaceId, row.workspaceId),
                eq(workspaceMember.userId, auth.userId),
              ),
            )
            .limit(1)
            .then((rows) => rows[0]);
          return !!membership;
        }

        if (channel.type === "sandbox") {
          // Sandbox channels use the sandboxId — look up the thread that owns it
          const row = await db
            .select({ workspaceId: thread.workspaceId })
            .from(thread)
            .where(eq(thread.sandboxId, channel.id))
            .limit(1)
            .then((rows) => rows[0]);
          if (!row) return false;

          const membership = await db
            .select({ id: workspaceMember.id })
            .from(workspaceMember)
            .where(
              and(
                eq(workspaceMember.workspaceId, row.workspaceId),
                eq(workspaceMember.userId, auth.userId),
              ),
            )
            .limit(1)
            .then((rows) => rows[0]);
          return !!membership;
        }

        // User channels are pre-authorized (handled by the adapter)
        return true;
      },
    });
  }
  return _handler;
}

/** Convenience accessor for broadcasting from other modules (e.g. daemon-event). */
export function getChannelManager(): ChannelManager {
  return getRealtimeHandler().channelManager;
}
