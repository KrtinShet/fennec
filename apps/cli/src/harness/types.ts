export interface HarnessInfo {
  id: string;
  name: string;
  command: string;
  version: string | null;
  detected: boolean;
  capabilities: HarnessCapabilities;
}

export interface HarnessCapabilities {
  streaming: boolean;
  sessionResume: boolean;
  mcpSupport: boolean;
  systemPrompt: boolean;
  permissionModes: boolean;
}

export interface HarnessDefinition {
  id: string;
  name: string;
  command: string;
  versionFlag: string;
  versionParser: (output: string) => string | null;
  capabilities: HarnessCapabilities;
}
