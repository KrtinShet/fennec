import { ChannelManager, createRealtimeHandler } from "@fennec/realtime";
import { createAuth } from "@fennec/auth";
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
        // For workspace-scoped channels, we'd need to resolve workspaceId.
        // For now, return a placeholder — the user channel doesn't need it,
        // and thread/sandbox channels will be authorized per-channel later.
        return { userId: session.user.id, workspaceId: "" };
      },
    });
  }
  return _handler;
}

/** Convenience accessor for broadcasting from other modules (e.g. daemon-event). */
export function getChannelManager(): ChannelManager {
  return getRealtimeHandler().channelManager;
}
