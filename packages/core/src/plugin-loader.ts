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
  private plugins = new Map<PluginSlot, Map<string, RegisteredPlugin>>();
  private defaults = new Map<PluginSlot, string>();

  register<S extends PluginSlot>(
    manifest: PluginManifest & { slot: S },
    factory: PluginModule<SlotTypeMap[S]>,
  ): void {
    let slotMap = this.plugins.get(manifest.slot);
    if (!slotMap) {
      slotMap = new Map<string, RegisteredPlugin>();
      this.plugins.set(manifest.slot, slotMap);
    }

    if (slotMap.has(manifest.name)) {
      throw new PluginError(
        manifest.name,
        `Plugin "${manifest.name}" is already registered in slot "${manifest.slot}"`,
      );
    }

    const instance = factory.create(undefined);
    slotMap.set(manifest.name, { manifest, instance });

    // First registered plugin in a slot becomes the default
    if (!this.defaults.has(manifest.slot)) {
      this.defaults.set(manifest.slot, manifest.name);
    }
  }

  get<S extends PluginSlot>(slot: S): SlotTypeMap[S] {
    const slotMap = this.plugins.get(slot);
    const defaultName = this.defaults.get(slot);
    if (!slotMap || !defaultName) {
      throw new PluginError("PluginLoader", `Required slot "${slot}" is not filled`);
    }
    const entry = slotMap.get(defaultName);
    if (!entry) {
      throw new PluginError("PluginLoader", `Default plugin "${defaultName}" not found in slot "${slot}"`);
    }
    return entry.instance as SlotTypeMap[S];
  }

  getOptional<S extends PluginSlot>(slot: S): SlotTypeMap[S] | undefined {
    const slotMap = this.plugins.get(slot);
    const defaultName = this.defaults.get(slot);
    if (!slotMap || !defaultName) return undefined;
    const entry = slotMap.get(defaultName);
    return entry ? (entry.instance as SlotTypeMap[S]) : undefined;
  }

  getByName<S extends PluginSlot>(slot: S, name: string): SlotTypeMap[S] {
    const slotMap = this.plugins.get(slot);
    if (!slotMap) {
      throw new PluginError("PluginLoader", `No plugins registered for slot "${slot}"`);
    }
    const entry = slotMap.get(name);
    if (!entry) {
      throw new PluginError("PluginLoader", `Plugin "${name}" not found in slot "${slot}"`);
    }
    return entry.instance as SlotTypeMap[S];
  }

  getByNameOptional<S extends PluginSlot>(slot: S, name: string): SlotTypeMap[S] | undefined {
    const slotMap = this.plugins.get(slot);
    if (!slotMap) return undefined;
    const entry = slotMap.get(name);
    return entry ? (entry.instance as SlotTypeMap[S]) : undefined;
  }

  getAll<S extends PluginSlot>(slot: S): Map<string, SlotTypeMap[S]> {
    const slotMap = this.plugins.get(slot);
    if (!slotMap) return new Map();
    const result = new Map<string, SlotTypeMap[S]>();
    for (const [name, entry] of slotMap) {
      result.set(name, entry.instance as SlotTypeMap[S]);
    }
    return result;
  }

  setDefault(slot: PluginSlot, name: string): void {
    const slotMap = this.plugins.get(slot);
    if (!slotMap || !slotMap.has(name)) {
      throw new PluginError(
        "PluginLoader",
        `Plugin "${name}" is not registered in slot "${slot}"`,
      );
    }
    this.defaults.set(slot, name);
  }

  has(slot: PluginSlot): boolean {
    const slotMap = this.plugins.get(slot);
    return slotMap !== undefined && slotMap.size > 0;
  }

  listPlugins(): PluginManifest[] {
    const manifests: PluginManifest[] = [];
    for (const slotMap of this.plugins.values()) {
      for (const entry of slotMap.values()) {
        manifests.push(entry.manifest);
      }
    }
    return manifests;
  }

  validate(): { valid: boolean; missing: PluginSlot[] } {
    const missing = REQUIRED_SLOTS.filter((s) => !this.has(s));
    return { valid: missing.length === 0, missing };
  }
}
