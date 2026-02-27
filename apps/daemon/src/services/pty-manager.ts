import * as pty from "node-pty";
import crypto from "node:crypto";

const MAX_SESSIONS = 10;

export interface PtySessionOpts {
  shell?: string;
  cols?: number;
  rows?: number;
  cwd?: string;
}

export interface PtySession {
  id: string;
  pid: number;
  shell: string;
  cwd: string;
  createdAt: Date;
  process: pty.IPty;
}

export class PtyManager {
  private sessions = new Map<string, PtySession>();

  create(
    opts: PtySessionOpts,
    onData: (data: string) => void,
    onExit: (code: number) => void,
  ): PtySession {
    if (this.sessions.size >= MAX_SESSIONS) {
      throw new Error(`Maximum concurrent PTY sessions (${String(MAX_SESSIONS)}) exceeded`);
    }

    const id = crypto.randomUUID();
    const shell = opts.shell ?? process.env["SHELL"] ?? "/bin/bash";
    const cols = opts.cols ?? 80;
    const rows = opts.rows ?? 24;
    const cwd = opts.cwd ?? process.env["HOME"] ?? "/tmp";

    // Filter out undefined env values — node-pty requires Record<string, string>
    const cleanEnv: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) {
      if (v !== undefined) cleanEnv[k] = v;
    }

    const proc = pty.spawn(shell, [], {
      name: "xterm-256color",
      cols,
      rows,
      cwd,
      env: cleanEnv,
    });

    const session: PtySession = {
      id,
      pid: proc.pid,
      shell,
      cwd,
      createdAt: new Date(),
      process: proc,
    };

    proc.onData(onData);
    proc.onExit(({ exitCode }) => {
      this.sessions.delete(id);
      onExit(exitCode);
    });

    this.sessions.set(id, session);
    return session;
  }

  write(sessionId: string, data: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`PTY session not found: ${sessionId}`);
    }
    session.process.write(data);
  }

  resize(sessionId: string, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`PTY session not found: ${sessionId}`);
    }
    session.process.resize(cols, rows);
  }

  kill(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;
    session.process.kill();
    this.sessions.delete(sessionId);
  }

  get(sessionId: string): PtySession | undefined {
    return this.sessions.get(sessionId);
  }

  listSessions(): PtySession[] {
    return Array.from(this.sessions.values());
  }

  shutdown(): void {
    for (const [id, session] of this.sessions) {
      session.process.kill();
      this.sessions.delete(id);
    }
  }
}
