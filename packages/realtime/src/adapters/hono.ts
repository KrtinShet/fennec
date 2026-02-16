import { WebSocketServer } from "ws";
import type { ChannelId, ParsedChannel } from "../types";
import { parseChannelId } from "../types";
import { ChannelManager, type RealtimeSocket } from "../channel-manager";
import { recordPtyActivity, updatePtySize } from "../channels/sandbox-channel";

/**
 * Options for creating a realtime WebSocket handler.
 *
 * @property channelManager - Optional pre-configured ChannelManager instance.
 *   If omitted, a new ChannelManager is created automatically.
 * @property authValidator - Async function that validates a session token and
 *   returns the authenticated user's ID and workspace ID, or null if invalid.
 * @property authorizeChannel - Optional async function that checks whether the
 *   authenticated user is allowed to subscribe to the given channel. Called with
 *   the parsed channel info and the user's auth context. Return `true` to allow,
 *   `false` to reject with close code 4003. If omitted, all channels are allowed
 *   (user channels are always allowed regardless).
 */
export interface RealtimeHandlerOptions {
  channelManager?: ChannelManager;
  authValidator: (
    token: string,
  ) => Promise<{ userId: string; workspaceId: string } | null>;
  authorizeChannel?: (
    channel: ParsedChannel,
    auth: { userId: string; workspaceId: string },
  ) => Promise<boolean>;
}

export interface RealtimeHandler {
  channelManager: ChannelManager;
  /** Attach the WebSocket upgrade handler to a Node.js HTTP server. */
  injectWebSocket: (server: unknown) => void;
}

/**
 * Parses the URL path to determine which channel to join.
 * Paths:
 *   /ws/thread/:threadId                → thread:<threadId>
 *   /ws/user                            → user:<userId>
 *   /ws/sandbox/:sandboxId/:provider    → sandbox:<sandboxId>:<provider>
 */
function resolveChannel(pathname: string, userId: string): ChannelId | null {
  // Strip /api prefix if present (basePath)
  const path = pathname.replace(/^\/api/, "");

  const threadMatch = path.match(/^\/ws\/thread\/([^/]+)$/);
  if (threadMatch) return `thread:${threadMatch[1]}` as ChannelId;

  if (path === "/ws/user") return `user:${userId}` as ChannelId;

  const sandboxMatch = path.match(/^\/ws\/sandbox\/([^/]+)\/([^/]+)$/);
  if (sandboxMatch)
    return `sandbox:${sandboxMatch[1]}:${sandboxMatch[2]}` as ChannelId;

  return null;
}

/**
 * Creates a realtime WebSocket handler that upgrades HTTP connections,
 * authenticates clients, and routes them to the appropriate channel.
 *
 * Usage:
 * ```ts
 * const rt = createRealtimeHandler({
 *   authValidator: async (token) => {
 *     const session = await validateSession(token);
 *     return session ? { userId: session.userId, workspaceId: session.workspaceId } : null;
 *   },
 * });
 * rt.injectWebSocket(server);
 * ```
 *
 * Supported channel paths:
 * - `/ws/thread/:threadId` — subscribe to thread events
 * - `/ws/user` — subscribe to user-level events
 * - `/ws/sandbox/:sandboxId/:provider` — subscribe to sandbox events
 *
 * Close codes:
 * - `4001` — Unauthorized (missing, invalid, or expired token)
 * - `4002` — Invalid channel (unrecognized path)
 * - `4003` — Forbidden (user not authorized for this channel)
 */
export function createRealtimeHandler(
  options: RealtimeHandlerOptions,
): RealtimeHandler {
  const channelManager = options.channelManager ?? new ChannelManager();
  const wss = new WebSocketServer({ noServer: true });

  return {
    channelManager,
    injectWebSocket(server) {
      const nodeServer = server as import("http").Server;

      nodeServer.on("upgrade", async (req, socket, head) => {
        const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
        const pathname = url.pathname;

        // Only handle /api/ws/* paths
        const wsPath = pathname.replace(/^\/api/, "");
        if (!wsPath.startsWith("/ws/") && wsPath !== "/ws/user") {
          socket.destroy();
          return;
        }

        // Auth: extract token from query param
        const token = url.searchParams.get("token");
        if (!token) {
          wss.handleUpgrade(req, socket, head, (ws) => {
            ws.close(4001, "Unauthorized");
          });
          return;
        }

        const authResult = await options.authValidator(token);
        if (!authResult) {
          wss.handleUpgrade(req, socket, head, (ws) => {
            ws.close(4001, "Unauthorized");
          });
          return;
        }

        // Resolve channel from path
        const channelId = resolveChannel(pathname, authResult.userId);
        if (!channelId) {
          wss.handleUpgrade(req, socket, head, (ws) => {
            ws.close(4002, "Invalid channel");
          });
          return;
        }

        // Authorize channel access — user channels are always allowed (scoped
        // to the authenticated user's own ID). For thread/sandbox channels,
        // delegate to the authorizeChannel callback to verify workspace ownership.
        const parsed = parseChannelId(channelId);
        if (parsed && parsed.type !== "user" && options.authorizeChannel) {
          const allowed = await options.authorizeChannel(parsed, authResult);
          if (!allowed) {
            wss.handleUpgrade(req, socket, head, (ws) => {
              ws.close(4003, "Forbidden");
            });
            return;
          }
        }

        wss.handleUpgrade(req, socket, head, (ws) => {
          const realtimeSocket: RealtimeSocket = {
            send: (data: string) => ws.send(data),
            close: () => ws.close(),
            get readyState() {
              return ws.readyState;
            },
            ping: () => ws.ping(),
          };

          channelManager.join(channelId, realtimeSocket);

          ws.on("pong", () => {
            channelManager.recordPong(realtimeSocket);
          });

          ws.on("message", (data) => {
            try {
              const msg = JSON.parse(data.toString());
              if (msg.type === "pong") {
                channelManager.recordPong(realtimeSocket);
                return;
              }

              // Handle sandbox PTY client messages
              const parsed = parseChannelId(channelId);
              if (parsed?.type === "sandbox") {
                const sandboxId = parsed.id;
                const provider = parsed.subId!;

                if (
                  msg.type === "sandbox_pty_input" &&
                  typeof msg.data === "string"
                ) {
                  recordPtyActivity(channelManager, sandboxId, provider);
                  // TODO: Forward msg.data to the sandbox PTY stdin
                  // once provider-level PTY I/O proxy is implemented
                }

                if (
                  msg.type === "sandbox_pty_resize" &&
                  typeof msg.cols === "number" &&
                  typeof msg.rows === "number"
                ) {
                  updatePtySize(sandboxId, msg.cols, msg.rows);
                  // TODO: Forward resize to the sandbox PTY
                  // once provider-level PTY resize is implemented
                }
              }
            } catch {
              // Ignore non-JSON messages
            }
          });

          ws.on("close", () => {
            channelManager.leaveAll(realtimeSocket);
          });

          ws.on("error", (err) => {
            console.error("[realtime] ws error:", err.message);
            channelManager.leaveAll(realtimeSocket);
          });
        });
      });
    },
  };
}
