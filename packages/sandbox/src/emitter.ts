import type {
  ISandboxSession,
  SandboxStatus,
  StatusUpdateCallback,
} from "./types.js";

/** Create a status emitter bound to a sandbox session. */
export function makeEmitter(
  session: ISandboxSession,
  cb?: StatusUpdateCallback,
) {
  return (status: SandboxStatus, message: string) => {
    cb?.({
      sandboxId: session.sandboxId,
      status,
      message,
      timestamp: new Date(),
    });
  };
}
