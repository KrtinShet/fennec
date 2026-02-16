import { getSandboxProvider } from "./provider.js";
import type {
  ISandboxSession,
  SandboxOrchestrationOptions,
  SandboxProvider,
  SandboxStatus,
} from "./types.js";

/**
 * High-level orchestration: get or create a sandbox, returning a ready session.
 * Checks for existing sandbox first, resumes if hibernated, creates new if needed.
 */
export async function getOrCreateSandbox(
  options: SandboxOrchestrationOptions,
): Promise<ISandboxSession> {
  const provider = await getSandboxProvider(options.provider);

  const emitStatus = (status: SandboxStatus, message?: string) => {
    options.onStatusUpdate?.({
      sandboxId: options.sandboxId ?? "pending",
      status,
      message,
      timestamp: new Date(),
    });
  };

  // Try to resume existing sandbox
  if (options.sandboxId) {
    emitStatus("booting", "Checking for existing sandbox...");
    const existing = await provider.getSandboxOrNull(options.sandboxId);
    if (existing) {
      emitStatus("running", "Resumed existing sandbox");
      return existing;
    }
  }

  // Create new sandbox
  emitStatus("provisioning", "Creating new sandbox...");
  const session = await provider.getOrCreateSandbox(options.sandboxId ?? null, {
    provider: options.provider,
    templateId: options.templateId,
    envVars: options.envVars,
    metadata: options.metadata,
    timeoutMs: options.timeoutMs,
    size: options.size,
  });

  emitStatus("running", "Sandbox ready");
  return session;
}

/** Hibernate a sandbox by provider and ID. */
export async function hibernateSandbox(opts: {
  sandboxProvider: SandboxProvider;
  sandboxId: string;
}): Promise<void> {
  const provider = await getSandboxProvider(opts.sandboxProvider);
  await provider.hibernateById(opts.sandboxId);
}

/** Extend the life of a running sandbox. */
export async function extendSandboxLife(opts: {
  sandboxProvider: SandboxProvider;
  sandboxId: string;
}): Promise<void> {
  const provider = await getSandboxProvider(opts.sandboxProvider);
  await provider.extendLife(opts.sandboxId);
}
