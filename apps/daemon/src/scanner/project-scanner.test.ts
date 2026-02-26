import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { scanProject } from "./project-scanner.js";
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
} from "./detectors.js";

const execFileAsync = promisify(execFile);

let tempDir: string;

beforeEach(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "fennec-scanner-"));
});

afterEach(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// --- Package Manager ---

describe("detectPackageManager", () => {
  it("detects pnpm", async () => {
    await writeFile(join(tempDir, "pnpm-lock.yaml"), "");
    expect(await detectPackageManager(tempDir)).toBe("pnpm");
  });

  it("detects yarn", async () => {
    await writeFile(join(tempDir, "yarn.lock"), "");
    expect(await detectPackageManager(tempDir)).toBe("yarn");
  });

  it("detects bun", async () => {
    await writeFile(join(tempDir, "bun.lockb"), "");
    expect(await detectPackageManager(tempDir)).toBe("bun");
  });

  it("detects npm", async () => {
    await writeFile(join(tempDir, "package-lock.json"), "{}");
    expect(await detectPackageManager(tempDir)).toBe("npm");
  });

  it("returns undefined when no lock file", async () => {
    expect(await detectPackageManager(tempDir)).toBeUndefined();
  });

  it("prefers pnpm over npm", async () => {
    await writeFile(join(tempDir, "pnpm-lock.yaml"), "");
    await writeFile(join(tempDir, "package-lock.json"), "{}");
    expect(await detectPackageManager(tempDir)).toBe("pnpm");
  });
});

// --- Framework Detection ---

describe("detectFrameworks", () => {
  it("detects react and hono from dependencies", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0", hono: "^4.0.0" },
      }),
    );
    const frameworks = await detectFrameworks(tempDir);
    expect(frameworks).toContain("react");
    expect(frameworks).toContain("hono");
  });

  it("detects tailwindcss from devDependencies", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({
        devDependencies: { tailwindcss: "^4.0.0" },
      }),
    );
    expect(await detectFrameworks(tempDir)).toContain("tailwindcss");
  });

  it("returns empty array when no package.json", async () => {
    expect(await detectFrameworks(tempDir)).toEqual([]);
  });

  it("deduplicates framework entries", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({
        dependencies: { react: "^19.0.0", "react-dom": "^19.0.0" },
      }),
    );
    const frameworks = await detectFrameworks(tempDir);
    const reactCount = frameworks.filter((f) => f === "react").length;
    expect(reactCount).toBe(1);
  });
});

// --- Build Tool Detection ---

describe("detectBuildTools", () => {
  it("detects vite from config file", async () => {
    await writeFile(join(tempDir, "vite.config.ts"), "export default {}");
    expect(await detectBuildTools(tempDir)).toContain("vite");
  });

  it("detects turbo from turbo.json", async () => {
    await writeFile(join(tempDir, "turbo.json"), "{}");
    expect(await detectBuildTools(tempDir)).toContain("turbo");
  });

  it("detects tsc from tsconfig.json", async () => {
    await writeFile(join(tempDir, "tsconfig.json"), "{}");
    expect(await detectBuildTools(tempDir)).toContain("tsc");
  });

  it("detects multiple build tools", async () => {
    await writeFile(join(tempDir, "vite.config.ts"), "");
    await writeFile(join(tempDir, "turbo.json"), "{}");
    await writeFile(join(tempDir, "tsconfig.json"), "{}");
    const tools = await detectBuildTools(tempDir);
    expect(tools).toContain("vite");
    expect(tools).toContain("turbo");
    expect(tools).toContain("tsc");
  });
});

// --- Linter Detection ---

describe("detectLinters", () => {
  it("detects eslint from flat config", async () => {
    await writeFile(join(tempDir, "eslint.config.js"), "");
    expect(await detectLinters(tempDir)).toContain("eslint");
  });

  it("detects prettier from .prettierrc", async () => {
    await writeFile(join(tempDir, ".prettierrc"), "{}");
    expect(await detectLinters(tempDir)).toContain("prettier");
  });

  it("detects biome from biome.json", async () => {
    await writeFile(join(tempDir, "biome.json"), "{}");
    expect(await detectLinters(tempDir)).toContain("biome");
  });

  it("returns empty when no linter config", async () => {
    expect(await detectLinters(tempDir)).toEqual([]);
  });
});

// --- Test Framework Detection ---

describe("detectTestFramework", () => {
  it("detects vitest", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ devDependencies: { vitest: "^4.0.0" } }),
    );
    expect(await detectTestFramework(tempDir)).toBe("vitest");
  });

  it("detects jest", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ devDependencies: { jest: "^29.0.0" } }),
    );
    expect(await detectTestFramework(tempDir)).toBe("jest");
  });

  it("returns undefined when no test framework", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ dependencies: { express: "^4.0.0" } }),
    );
    expect(await detectTestFramework(tempDir)).toBeUndefined();
  });
});

// --- Git Remote Detection ---

describe("detectGitRemote", () => {
  it("detects github HTTPS remote", async () => {
    await execFileAsync("git", ["init"], { cwd: tempDir });
    await execFileAsync("git", ["remote", "add", "origin", "https://github.com/acme/myapp.git"], { cwd: tempDir });
    const remote = await detectGitRemote(tempDir);
    expect(remote).toBeDefined();
    expect(remote!.owner).toBe("acme");
    expect(remote!.repo).toBe("myapp");
  });

  it("detects github SSH remote", async () => {
    await execFileAsync("git", ["init"], { cwd: tempDir });
    await execFileAsync("git", ["remote", "add", "origin", "git@github.com:acme/myapp.git"], { cwd: tempDir });
    const remote = await detectGitRemote(tempDir);
    expect(remote).toBeDefined();
    expect(remote!.owner).toBe("acme");
    expect(remote!.repo).toBe("myapp");
  });

  it("returns undefined when no git repo", async () => {
    expect(await detectGitRemote(tempDir)).toBeUndefined();
  });
});

// --- CLAUDE.md Detection ---

describe("detectClaudeMd", () => {
  it("reads CLAUDE.md content", async () => {
    await writeFile(join(tempDir, "CLAUDE.md"), "# My Project\nSome instructions");
    const result = await detectClaudeMd(tempDir);
    expect(result).toBeDefined();
    expect(result!.content).toContain("# My Project");
    expect(result!.path).toBe(join(tempDir, "CLAUDE.md"));
  });

  it("returns undefined when no CLAUDE.md", async () => {
    expect(await detectClaudeMd(tempDir)).toBeUndefined();
  });
});

// --- Monorepo Detection ---

describe("detectMonorepo", () => {
  it("detects pnpm workspace", async () => {
    await writeFile(
      join(tempDir, "pnpm-workspace.yaml"),
      "packages:\n  - 'packages/*'\n  - 'apps/*'\n",
    );
    const result = await detectMonorepo(tempDir);
    expect(result).toBeDefined();
    expect(result!.type).toBe("pnpm");
    expect(result!.packages).toEqual(["packages/*", "apps/*"]);
  });

  it("detects lerna", async () => {
    await writeFile(
      join(tempDir, "lerna.json"),
      JSON.stringify({ packages: ["packages/*"] }),
    );
    const result = await detectMonorepo(tempDir);
    expect(result).toBeDefined();
    expect(result!.type).toBe("lerna");
    expect(result!.packages).toEqual(["packages/*"]);
  });

  it("detects nx", async () => {
    await writeFile(join(tempDir, "nx.json"), "{}");
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ workspaces: ["packages/*", "libs/*"] }),
    );
    const result = await detectMonorepo(tempDir);
    expect(result).toBeDefined();
    expect(result!.type).toBe("nx");
    expect(result!.packages).toEqual(["packages/*", "libs/*"]);
  });

  it("detects npm workspaces", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ workspaces: ["packages/*"] }),
    );
    const result = await detectMonorepo(tempDir);
    expect(result).toBeDefined();
    expect(result!.type).toBe("npm-workspaces");
  });

  it("returns undefined for non-monorepo", async () => {
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({ name: "my-app" }),
    );
    expect(await detectMonorepo(tempDir)).toBeUndefined();
  });
});

// --- TypeScript Detection ---

describe("detectTypeScript", () => {
  it("detects strict mode and target", async () => {
    await writeFile(
      join(tempDir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, target: "ES2024" } }),
    );
    const result = await detectTypeScript(tempDir);
    expect(result).toBeDefined();
    expect(result!.strict).toBe(true);
    expect(result!.target).toBe("ES2024");
  });

  it("detects non-strict mode", async () => {
    await writeFile(
      join(tempDir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: false } }),
    );
    const result = await detectTypeScript(tempDir);
    expect(result).toBeDefined();
    expect(result!.strict).toBe(false);
  });

  it("returns undefined when no tsconfig", async () => {
    expect(await detectTypeScript(tempDir)).toBeUndefined();
  });
});

// --- Full Scanner ---

describe("scanProject", () => {
  it("scans a typical project", async () => {
    // Set up a mock project structure
    await writeFile(join(tempDir, "pnpm-lock.yaml"), "");
    await writeFile(
      join(tempDir, "package.json"),
      JSON.stringify({
        dependencies: { react: "^19.0.0", hono: "^4.0.0" },
        devDependencies: { vitest: "^4.0.0", tailwindcss: "^4.0.0" },
      }),
    );
    await writeFile(join(tempDir, "vite.config.ts"), "");
    await writeFile(join(tempDir, "turbo.json"), "{}");
    await writeFile(
      join(tempDir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, target: "ES2024" } }),
    );
    await writeFile(join(tempDir, "eslint.config.js"), "");
    await writeFile(join(tempDir, "CLAUDE.md"), "# Project\nInstructions here");
    await writeFile(
      join(tempDir, "pnpm-workspace.yaml"),
      "packages:\n  - 'packages/*'\n  - 'apps/*'\n",
    );

    const result = await scanProject(tempDir);

    expect(result.packageManager).toBe("pnpm");
    expect(result.frameworks).toContain("react");
    expect(result.frameworks).toContain("hono");
    expect(result.frameworks).toContain("tailwindcss");
    expect(result.buildTools).toContain("vite");
    expect(result.buildTools).toContain("turbo");
    expect(result.buildTools).toContain("tsc");
    expect(result.linters).toContain("eslint");
    expect(result.testFramework).toBe("vitest");
    expect(result.claudeMdPath).toBe(join(tempDir, "CLAUDE.md"));
    expect(result.claudeMdContent).toContain("# Project");
    expect(result.monorepo?.type).toBe("pnpm");
    expect(result.monorepo?.packages).toEqual(["packages/*", "apps/*"]);
    expect(result.typescript?.strict).toBe(true);
    expect(result.typescript?.target).toBe("ES2024");
    expect(result.scannedAt).toBeDefined();
  });

  it("handles empty project directory", async () => {
    const result = await scanProject(tempDir);

    expect(result.frameworks).toEqual([]);
    expect(result.buildTools).toEqual([]);
    expect(result.linters).toEqual([]);
    expect(result.packageManager).toBeUndefined();
    expect(result.testFramework).toBeUndefined();
    expect(result.gitRemote).toBeUndefined();
    expect(result.claudeMdPath).toBeUndefined();
    expect(result.monorepo).toBeUndefined();
    expect(result.typescript).toBeUndefined();
    expect(result.scannedAt).toBeDefined();
  });
});
