import { readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

// --- Helpers ---

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function readJsonFile(path: string): Promise<Record<string, unknown> | null> {
  try {
    const content = await readFile(path, "utf-8");
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function readTextFile(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf-8");
  } catch {
    return null;
  }
}

// --- Package Manager Detection ---

export type PackageManager = "pnpm" | "yarn" | "bun" | "npm";

export async function detectPackageManager(projectPath: string): Promise<PackageManager | undefined> {
  if (await fileExists(join(projectPath, "pnpm-lock.yaml"))) return "pnpm";
  if (await fileExists(join(projectPath, "yarn.lock"))) return "yarn";
  if (await fileExists(join(projectPath, "bun.lockb"))) return "bun";
  if (await fileExists(join(projectPath, "bun.lock"))) return "bun";
  if (await fileExists(join(projectPath, "package-lock.json"))) return "npm";
  return undefined;
}

// --- Framework Detection ---

const FRAMEWORK_MAP: Record<string, string> = {
  react: "react",
  "react-dom": "react",
  next: "nextjs",
  nuxt: "nuxt",
  vue: "vue",
  svelte: "svelte",
  "@sveltejs/kit": "sveltekit",
  angular: "angular",
  "@angular/core": "angular",
  hono: "hono",
  express: "express",
  fastify: "fastify",
  koa: "koa",
  nestjs: "nestjs",
  "@nestjs/core": "nestjs",
  tailwindcss: "tailwindcss",
  "@tailwindcss/vite": "tailwindcss",
  "drizzle-orm": "drizzle",
  prisma: "prisma",
  "@prisma/client": "prisma",
  typeorm: "typeorm",
  mongoose: "mongoose",
  "socket.io": "socket.io",
  trpc: "trpc",
  "@trpc/server": "trpc",
  graphql: "graphql",
  "apollo-server": "apollo",
  "@apollo/server": "apollo",
  electron: "electron",
  "react-native": "react-native",
  expo: "expo",
  astro: "astro",
  remix: "remix",
  "@remix-run/node": "remix",
  gatsby: "gatsby",
  solid: "solid",
  "solid-js": "solid",
};

export async function detectFrameworks(projectPath: string): Promise<string[]> {
  const pkg = await readJsonFile(join(projectPath, "package.json"));
  if (!pkg) return [];

  const allDeps = new Set<string>();
  const deps = pkg["dependencies"];
  const devDeps = pkg["devDependencies"];

  if (deps && typeof deps === "object") {
    for (const key of Object.keys(deps)) allDeps.add(key);
  }
  if (devDeps && typeof devDeps === "object") {
    for (const key of Object.keys(devDeps)) allDeps.add(key);
  }

  const frameworks = new Set<string>();
  for (const dep of allDeps) {
    const mapped = FRAMEWORK_MAP[dep];
    if (mapped) frameworks.add(mapped);
  }

  return [...frameworks].sort();
}

// --- Build Tool Detection ---

const BUILD_TOOL_CONFIGS: Array<{ files: string[]; tool: string }> = [
  { files: ["vite.config.ts", "vite.config.js", "vite.config.mts", "vite.config.mjs"], tool: "vite" },
  { files: ["turbo.json"], tool: "turbo" },
  { files: ["webpack.config.js", "webpack.config.ts", "webpack.config.mjs"], tool: "webpack" },
  { files: ["rollup.config.js", "rollup.config.ts", "rollup.config.mjs"], tool: "rollup" },
  { files: ["esbuild.config.js", "esbuild.config.ts"], tool: "esbuild" },
  { files: ["tsup.config.ts", "tsup.config.js"], tool: "tsup" },
  { files: ["next.config.js", "next.config.ts", "next.config.mjs"], tool: "next" },
  { files: ["astro.config.ts", "astro.config.mjs"], tool: "astro" },
  { files: ["nuxt.config.ts", "nuxt.config.js"], tool: "nuxt" },
  { files: ["svelte.config.js"], tool: "svelte-kit" },
];

export async function detectBuildTools(projectPath: string): Promise<string[]> {
  const tools: string[] = [];

  for (const { files, tool } of BUILD_TOOL_CONFIGS) {
    for (const file of files) {
      if (await fileExists(join(projectPath, file))) {
        tools.push(tool);
        break;
      }
    }
  }

  // Check for tsc via tsconfig.json
  if (await fileExists(join(projectPath, "tsconfig.json"))) {
    tools.push("tsc");
  }

  return tools.sort();
}

// --- Linter/Formatter Detection ---

const LINTER_CONFIGS: Array<{ files: string[]; tool: string }> = [
  {
    files: [
      ".eslintrc", ".eslintrc.js", ".eslintrc.cjs", ".eslintrc.json", ".eslintrc.yml",
      "eslint.config.js", "eslint.config.mjs", "eslint.config.ts",
    ],
    tool: "eslint",
  },
  {
    files: [".prettierrc", ".prettierrc.js", ".prettierrc.json", ".prettierrc.yml", "prettier.config.js", "prettier.config.mjs"],
    tool: "prettier",
  },
  { files: ["biome.json", "biome.jsonc"], tool: "biome" },
  { files: [".stylelintrc", ".stylelintrc.json", "stylelint.config.js"], tool: "stylelint" },
];

export async function detectLinters(projectPath: string): Promise<string[]> {
  const linters: string[] = [];

  for (const { files, tool } of LINTER_CONFIGS) {
    for (const file of files) {
      if (await fileExists(join(projectPath, file))) {
        linters.push(tool);
        break;
      }
    }
  }

  return linters.sort();
}

// --- Test Framework Detection ---

const TEST_FRAMEWORK_MAP: Record<string, string> = {
  vitest: "vitest",
  jest: "jest",
  mocha: "mocha",
  ava: "ava",
  "node:test": "node:test",
  playwright: "playwright",
  "@playwright/test": "playwright",
  cypress: "cypress",
};

export async function detectTestFramework(projectPath: string): Promise<string | undefined> {
  const pkg = await readJsonFile(join(projectPath, "package.json"));
  if (!pkg) return undefined;

  const allDeps = new Set<string>();
  const deps = pkg["dependencies"];
  const devDeps = pkg["devDependencies"];

  if (deps && typeof deps === "object") {
    for (const key of Object.keys(deps)) allDeps.add(key);
  }
  if (devDeps && typeof devDeps === "object") {
    for (const key of Object.keys(devDeps)) allDeps.add(key);
  }

  for (const dep of allDeps) {
    const mapped = TEST_FRAMEWORK_MAP[dep];
    if (mapped) return mapped;
  }

  return undefined;
}

// --- Git Remote Detection ---

export interface GitRemote {
  url: string;
  owner: string;
  repo: string;
}

export async function detectGitRemote(projectPath: string): Promise<GitRemote | undefined> {
  try {
    const { stdout } = await execFileAsync("git", ["remote", "-v"], { cwd: projectPath });
    const lines = stdout.trim().split("\n");
    for (const line of lines) {
      const match = line.match(/^origin\s+(.+?)\s+\(fetch\)/);
      if (!match?.[1]) continue;
      const url = match[1];

      // Parse GitHub URL (SSH or HTTPS)
      const sshMatch = url.match(/git@github\.com:(.+?)\/(.+?)(?:\.git)?$/);
      if (sshMatch?.[1] && sshMatch[2]) {
        return { url, owner: sshMatch[1], repo: sshMatch[2].replace(/\.git$/, "") };
      }

      const httpsMatch = url.match(/https:\/\/github\.com\/(.+?)\/(.+?)(?:\.git)?$/);
      if (httpsMatch?.[1] && httpsMatch[2]) {
        return { url, owner: httpsMatch[1], repo: httpsMatch[2].replace(/\.git$/, "") };
      }

      // Non-GitHub remote — return the URL without owner/repo parsing
      return { url, owner: "", repo: "" };
    }
  } catch {
    // Not a git repo or git not available
  }
  return undefined;
}

// --- CLAUDE.md Detection ---

export interface ClaudeMdInfo {
  path: string;
  content: string;
}

const MAX_CLAUDE_MD_SIZE = 50_000; // 50KB truncation limit

export async function detectClaudeMd(projectPath: string): Promise<ClaudeMdInfo | undefined> {
  const claudePath = join(projectPath, "CLAUDE.md");
  const content = await readTextFile(claudePath);
  if (content === null) return undefined;

  return {
    path: claudePath,
    content: content.length > MAX_CLAUDE_MD_SIZE
      ? content.slice(0, MAX_CLAUDE_MD_SIZE) + "\n...(truncated)"
      : content,
  };
}

// --- Monorepo Detection ---

export interface MonorepoInfo {
  type: string;
  packages: string[];
}

export async function detectMonorepo(projectPath: string): Promise<MonorepoInfo | undefined> {
  // pnpm workspace
  const pnpmWorkspace = await readTextFile(join(projectPath, "pnpm-workspace.yaml"));
  if (pnpmWorkspace !== null) {
    const packages: string[] = [];
    // Simple YAML parsing for packages array — avoids a YAML dependency in detectors
    const lines = pnpmWorkspace.split("\n");
    let inPackages = false;
    for (const line of lines) {
      if (/^packages:/.test(line)) {
        inPackages = true;
        continue;
      }
      if (inPackages) {
        const match = line.match(/^\s+-\s+['"]?(.+?)['"]?\s*$/);
        if (match?.[1]) {
          packages.push(match[1]);
        } else if (/^\S/.test(line)) {
          break; // New top-level key
        }
      }
    }
    return { type: "pnpm", packages };
  }

  // Lerna
  const lernaJson = await readJsonFile(join(projectPath, "lerna.json"));
  if (lernaJson) {
    const pkgs = lernaJson["packages"];
    return {
      type: "lerna",
      packages: Array.isArray(pkgs) ? pkgs.filter((p): p is string => typeof p === "string") : [],
    };
  }

  // Nx
  if (await fileExists(join(projectPath, "nx.json"))) {
    // Nx can use packages field in package.json workspaces
    const pkg = await readJsonFile(join(projectPath, "package.json"));
    const workspaces = pkg?.["workspaces"];
    return {
      type: "nx",
      packages: Array.isArray(workspaces) ? workspaces.filter((w): w is string => typeof w === "string") : [],
    };
  }

  // npm/yarn workspaces (package.json workspaces field)
  const pkg = await readJsonFile(join(projectPath, "package.json"));
  if (pkg) {
    const workspaces = pkg["workspaces"];
    if (Array.isArray(workspaces) && workspaces.length > 0) {
      return {
        type: "npm-workspaces",
        packages: workspaces.filter((w): w is string => typeof w === "string"),
      };
    }
  }

  return undefined;
}

// --- TypeScript Detection ---

export interface TypeScriptInfo {
  strict: boolean;
  target?: string;
}

export async function detectTypeScript(projectPath: string): Promise<TypeScriptInfo | undefined> {
  const tsconfig = await readJsonFile(join(projectPath, "tsconfig.json"));
  if (!tsconfig) return undefined;

  const compilerOptions = tsconfig["compilerOptions"];
  if (!compilerOptions || typeof compilerOptions !== "object") {
    return { strict: false };
  }

  const opts = compilerOptions as Record<string, unknown>;
  return {
    strict: opts["strict"] === true,
    target: typeof opts["target"] === "string" ? opts["target"] : undefined,
  };
}
