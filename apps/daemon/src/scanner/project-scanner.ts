import {
  detectPackageManager,
  detectFrameworks,
  detectBuildTools,
  detectLinters,
  detectTestFramework,
  detectGitRemote,
  detectClaudeMd,
  detectMonorepo,
  detectTypeScript,
  type PackageManager,
  type GitRemote,
  type MonorepoInfo,
  type TypeScriptInfo,
} from "./detectors.js";

export interface ScanResult {
  packageManager?: PackageManager;
  frameworks: string[];
  buildTools: string[];
  linters: string[];
  testFramework?: string;
  gitRemote?: GitRemote;
  claudeMdPath?: string;
  claudeMdContent?: string;
  monorepo?: MonorepoInfo;
  typescript?: TypeScriptInfo;
  scannedAt: string;
}

export async function scanProject(projectPath: string): Promise<ScanResult> {
  const [
    packageManager,
    frameworks,
    buildTools,
    linters,
    testFramework,
    gitRemote,
    claudeMd,
    monorepo,
    typescript,
  ] = await Promise.all([
    detectPackageManager(projectPath),
    detectFrameworks(projectPath),
    detectBuildTools(projectPath),
    detectLinters(projectPath),
    detectTestFramework(projectPath),
    detectGitRemote(projectPath),
    detectClaudeMd(projectPath),
    detectMonorepo(projectPath),
    detectTypeScript(projectPath),
  ]);

  const result: ScanResult = {
    frameworks,
    buildTools,
    linters,
    scannedAt: new Date().toISOString(),
  };

  if (packageManager) result.packageManager = packageManager;
  if (testFramework) result.testFramework = testFramework;
  if (gitRemote) result.gitRemote = gitRemote;
  if (claudeMd) {
    result.claudeMdPath = claudeMd.path;
    result.claudeMdContent = claudeMd.content;
  }
  if (monorepo) result.monorepo = monorepo;
  if (typescript) result.typescript = typescript;

  return result;
}
