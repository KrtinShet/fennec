export { scanProject, type ScanResult } from "./project-scanner.js";
export {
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
  type ClaudeMdInfo,
  type MonorepoInfo,
  type TypeScriptInfo,
} from "./detectors.js";
