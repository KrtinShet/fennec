import type { WSContext } from "hono/ws";
import type { Logger } from "../logger.js";
import type { PtyManager } from "../services/pty-manager.js";

interface TrackedTerminalClient {
  ws: WSContext;
  sessionIds: Set<string>;
  pingTimer: ReturnType<typeof setInterval> | null;
}

export function createTerminalHandler(ptyManager: PtyManager, log: Logger) {
  const clients = new Map<WSContext, TrackedTerminalClient>();

  function cleanupClient(client: TrackedTerminalClient) {
    if (client.pingTimer) {
      clearInterval(client.pingTimer);
      client.pingTimer = null;
    }
    // Kill all PTY sessions owned by this connection
    for (const sessionId of client.sessionIds) {
      try {
        ptyManager.kill(sessionId);
        log.debug({ sessionId }, "Killed PTY session on WS disconnect");
      } catch {
        // Session may already be dead
      }
    }
    client.sessionIds.clear();
  }

  return {
    onOpen(_evt: unknown, ws: WSContext) {
      const client: TrackedTerminalClient = {
        ws,
        sessionIds: new Set(),
        pingTimer: setInterval(() => {
          try {
            ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
          } catch {
            clients.delete(ws);
            cleanupClient(client);
          }
        }, 30_000),
      };
      clients.set(ws, client);
      log.debug({ clientCount: clients.size }, "Terminal WebSocket client connected");
    },

    onMessage(evt: { data: unknown }, ws: WSContext) {
      const client = clients.get(ws);
      if (!client) return;

      try {
        const raw = typeof evt.data === "string" ? evt.data : String(evt.data);
        const msg = JSON.parse(raw) as Record<string, unknown>;
        const type = msg["type"];

        if (type === "pong") {
          return;
        }

        if (type === "terminal-connect") {
          try {
            const cols = typeof msg["cols"] === "number" ? msg["cols"] : undefined;
            const rows = typeof msg["rows"] === "number" ? msg["rows"] : undefined;
            const cwd = typeof msg["cwd"] === "string" ? msg["cwd"] : undefined;

            const session = ptyManager.create(
              { cols, rows, cwd },
              (data: string) => {
                try {
                  ws.send(JSON.stringify({
                    type: "terminal-output",
                    sessionId: session.id,
                    data,
                  }));
                } catch {
                  // WS may be closed
                }
              },
              (exitCode: number) => {
                client.sessionIds.delete(session.id);
                try {
                  ws.send(JSON.stringify({
                    type: "terminal-exited",
                    sessionId: session.id,
                    exitCode,
                  }));
                } catch {
                  // WS may be closed
                }
                log.debug({ sessionId: session.id, exitCode }, "PTY session exited");
              },
            );

            client.sessionIds.add(session.id);
            ws.send(JSON.stringify({
              type: "terminal-connected",
              sessionId: session.id,
              pid: session.pid,
              shell: session.shell,
            }));
            log.debug({ sessionId: session.id, pid: session.pid }, "PTY session created");
          } catch (err) {
            const message = err instanceof Error ? err.message : "Failed to create PTY session";
            ws.send(JSON.stringify({ type: "error", message }));
            log.error({ err }, "Failed to create PTY session");
          }
          return;
        }

        if (type === "terminal-input") {
          const sessionId = msg["sessionId"];
          const data = msg["data"];
          if (typeof sessionId !== "string" || typeof data !== "string") return;
          try {
            ptyManager.write(sessionId, data);
          } catch (err) {
            const message = err instanceof Error ? err.message : "Failed to write to PTY";
            ws.send(JSON.stringify({ type: "error", message }));
          }
          return;
        }

        if (type === "terminal-resize") {
          const sessionId = msg["sessionId"];
          const cols = msg["cols"];
          const rows = msg["rows"];
          if (
            typeof sessionId !== "string" ||
            typeof cols !== "number" ||
            typeof rows !== "number"
          ) return;
          try {
            ptyManager.resize(sessionId, cols, rows);
          } catch (err) {
            const message = err instanceof Error ? err.message : "Failed to resize PTY";
            ws.send(JSON.stringify({ type: "error", message }));
          }
          return;
        }

        if (type === "terminal-disconnect") {
          const sessionId = msg["sessionId"];
          if (typeof sessionId !== "string") return;
          client.sessionIds.delete(sessionId);
          ptyManager.kill(sessionId);
          log.debug({ sessionId }, "PTY session disconnected by client");
          return;
        }
      } catch {
        // Ignore malformed messages
      }
    },

    onClose(_evt: unknown, ws: WSContext) {
      const client = clients.get(ws);
      if (client) {
        cleanupClient(client);
      }
      clients.delete(ws);
      log.debug({ clientCount: clients.size }, "Terminal WebSocket client disconnected");
    },
  };
}
