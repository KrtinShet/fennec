import type {
  PluginSlot,
  PluginManifest,
  PluginModule,
  AgentPlugin,
  RuntimePlugin,
  WorkspacePlugin,
  ScmPlugin,
  TrackerPlugin,
  NotifierPlugin,
  KnowledgePlugin,
  VisualPlugin,
} from "./types.js";
import { PluginError } from "./errors.js";

// Map each slot name to its plugin interface.
export interface SlotTypeMap {
  agent: AgentPlugin;
  runtime: RuntimePlugin;
  workspace: WorkspacePlugin;
  scm: ScmPlugin;
  tracker: TrackerPlugin;
  notifier: NotifierPlugin;
  knowledge: KnowledgePlugin;
  visual: VisualPlugin;
}

const REQUIRED_SLOTS: PluginSlot[] = ["agent", "runtime", "workspace"];

interface RegisteredPlugin<T = unknown> {
  manifest: PluginManifest;
  instance: T;
}

export class PluginLoader {
  private plugins = new Map<PluginSlot, RegisteredPlugin>();

  register<S extends PluginSlot>(
    manifest: PluginManifest & { slot: S },
    factory: PluginModule<SlotTypeMap[S]>,
  ): void {
    if (this.plugins.has(manifest.slot)) {
      throw new PluginError(
        manifest.name,
        `Slot "${manifest.slot}" is already filled by "${this.plugins.get(manifest.slot)!.manifest.name}"`,
      );
    }
    const instance = factory.create(undefined);
    this.plugins.set(manifest.slot, { manifest, instance });
  }

  get<S extends PluginSlot>(slot: S): SlotTypeMap[S] {
    const entry = this.plugins.get(slot);
    if (!entry) {
      throw new PluginError("PluginLoader", `Required slot "${slot}" is not filled`);
    }
    return entry.instance as SlotTypeMap[S];
  }

  getOptional<S extends PluginSlot>(slot: S): SlotTypeMap[S] | undefined {
    const entry = this.plugins.get(slot);
    return entry ? (entry.instance as SlotTypeMap[S]) : undefined;
  }

  has(slot: PluginSlot): boolean {
    return this.plugins.has(slot);
  }

  listPlugins(): PluginManifest[] {
    return [...this.plugins.values()].map((p) => p.manifest);
  }

  validate(): { valid: boolean; missing: PluginSlot[] } {
    const missing = REQUIRED_SLOTS.filter((s) => !this.plugins.has(s));
    return { valid: missing.length === 0, missing };
  }
}
