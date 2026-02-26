export class FennecError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "FennecError";
  }
}

export class PluginError extends FennecError {
  constructor(plugin: string, message: string, cause?: unknown) {
    super(`[${plugin}] ${message}`, "PLUGIN_ERROR", cause);
    this.name = "PluginError";
  }
}
