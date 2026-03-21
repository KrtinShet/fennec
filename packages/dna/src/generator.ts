import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import type {
  ProjectDNA,
  ArchitectureType,
  StackSpec,
  ConventionSpec,
  GuardrailSpec,
} from './types.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function readJsonSafe(filePath: string): Record<string, unknown> | undefined {
  try {
    const raw = readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function readTextSafe(filePath: string): string | undefined {
  try {
    return readFileSync(filePath, 'utf-8');
  } catch {
    return undefined;
  }
}

function listTopLevelDirs(repoPath: string): string[] {
  try {
    return readdirSync(repoPath, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.') && d.name !== 'node_modules')
      .map((d) => d.name);
  } catch {
    return [];
  }
}

function detectDefaultBranch(repoPath: string): string {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      cwd: repoPath,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
  } catch {
    return 'main';
  }
}

// ---------------------------------------------------------------------------
// Stack detection
// ---------------------------------------------------------------------------

interface DetectedStack {
  languages: string[];
  frameworks: string[];
  databases: string[];
  infrastructure: string[];
  buildTools: string[];
  testFrameworks: string[];
}

function detectStackFromPackageJson(
  pkg: Record<string, unknown>,
): Partial<DetectedStack> {
  const languages: string[] = ['TypeScript'];
  const frameworks: string[] = [];
  const buildTools: string[] = [];
  const testFrameworks: string[] = [];
  const databases: string[] = [];
  const infrastructure: string[] = [];

  const allDeps: Record<string, string> = {
    ...((pkg['dependencies'] as Record<string, string> | undefined) ?? {}),
    ...((pkg['devDependencies'] as Record<string, string> | undefined) ?? {}),
  };

  // Frameworks
  if ('react' in allDeps) frameworks.push('React');
  if ('next' in allDeps) frameworks.push('Next.js');
  if ('vue' in allDeps) frameworks.push('Vue');
  if ('nuxt' in allDeps) frameworks.push('Nuxt');
  if ('express' in allDeps) frameworks.push('Express');
  if ('fastify' in allDeps) frameworks.push('Fastify');
  if ('nestjs' in allDeps || '@nestjs/core' in allDeps) frameworks.push('NestJS');
  if ('svelte' in allDeps) frameworks.push('Svelte');
  if ('hono' in allDeps) frameworks.push('Hono');

  // Build tools
  if ('vite' in allDeps) buildTools.push('Vite');
  if ('webpack' in allDeps) buildTools.push('Webpack');
  if ('esbuild' in allDeps) buildTools.push('esbuild');
  if ('rollup' in allDeps) buildTools.push('Rollup');
  if ('tsup' in allDeps) buildTools.push('tsup');
  if ('turbo' in allDeps || 'turborepo' in allDeps) buildTools.push('Turborepo');
  if ('typescript' in allDeps) buildTools.push('TypeScript Compiler');

  // Test frameworks
  if ('vitest' in allDeps) testFrameworks.push('Vitest');
  if ('jest' in allDeps) testFrameworks.push('Jest');
  if ('mocha' in allDeps) testFrameworks.push('Mocha');
  if ('playwright' in allDeps || '@playwright/test' in allDeps)
    testFrameworks.push('Playwright');
  if ('cypress' in allDeps) testFrameworks.push('Cypress');

  // Databases
  if ('prisma' in allDeps || '@prisma/client' in allDeps) databases.push('Prisma');
  if ('drizzle-orm' in allDeps) databases.push('Drizzle');
  if ('pg' in allDeps) databases.push('PostgreSQL');
  if ('mysql2' in allDeps) databases.push('MySQL');
  if ('mongodb' in allDeps || 'mongoose' in allDeps) databases.push('MongoDB');
  if ('redis' in allDeps || 'ioredis' in allDeps) databases.push('Redis');

  // Infrastructure
  if ('docker-compose' in allDeps) infrastructure.push('Docker');
  if ('aws-sdk' in allDeps || '@aws-sdk/client-s3' in allDeps) infrastructure.push('AWS');

  // Check if JavaScript-only (no typescript)
  if (!('typescript' in allDeps)) {
    const idx = languages.indexOf('TypeScript');
    if (idx !== -1) {
      languages[idx] = 'JavaScript';
    }
  }

  return { languages, frameworks, buildTools, testFrameworks, databases, infrastructure };
}

function detectStackFromFiles(repoPath: string): Partial<DetectedStack> {
  const languages: string[] = [];
  const buildTools: string[] = [];

  if (existsSync(join(repoPath, 'pyproject.toml')) || existsSync(join(repoPath, 'setup.py'))) {
    languages.push('Python');
  }
  if (existsSync(join(repoPath, 'Cargo.toml'))) {
    languages.push('Rust');
    buildTools.push('Cargo');
  }
  if (existsSync(join(repoPath, 'go.mod'))) {
    languages.push('Go');
  }
  if (existsSync(join(repoPath, 'pom.xml')) || existsSync(join(repoPath, 'build.gradle'))) {
    languages.push('Java');
  }
  if (existsSync(join(repoPath, 'Dockerfile'))) {
    // We don't push a language, but note infrastructure if not already tracked.
  }

  return { languages, buildTools };
}

function mergeStacks(...partials: Partial<DetectedStack>[]): StackSpec {
  const merged: StackSpec = {
    languages: [],
    frameworks: [],
    databases: [],
    infrastructure: [],
    buildTools: [],
    testFrameworks: [],
  };

  for (const p of partials) {
    for (const key of Object.keys(merged) as (keyof StackSpec)[]) {
      const values = p[key];
      if (values) {
        for (const v of values) {
          if (!merged[key].includes(v)) {
            merged[key].push(v);
          }
        }
      }
    }
  }

  return merged;
}

// ---------------------------------------------------------------------------
// Architecture type heuristic
// ---------------------------------------------------------------------------

function detectArchitectureType(
  repoPath: string,
  dirs: string[],
  pkg: Record<string, unknown> | undefined,
): ArchitectureType {
  // Monorepo indicators
  if (
    dirs.includes('packages') ||
    dirs.includes('apps') ||
    (pkg && 'workspaces' in pkg) ||
    existsSync(join(repoPath, 'pnpm-workspace.yaml')) ||
    existsSync(join(repoPath, 'lerna.json'))
  ) {
    return 'monorepo';
  }

  // CLI indicators
  if (pkg) {
    const bin = pkg['bin'];
    if (bin !== undefined) return 'cli';
  }

  // Library indicators
  if (pkg) {
    const main = pkg['main'] as string | undefined;
    const exports = pkg['exports'];
    if ((main || exports) && !dirs.includes('pages') && !dirs.includes('app')) {
      return 'library';
    }
  }

  // Microservice indicators
  if (existsSync(join(repoPath, 'docker-compose.yml')) || dirs.includes('services')) {
    return 'microservice';
  }

  return 'monolith';
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

function detectEntryPoints(repoPath: string): string[] {
  const candidates = [
    'src/index.ts',
    'src/index.js',
    'src/main.ts',
    'src/main.js',
    'main.py',
    'app.py',
    'src/main.rs',
    'main.go',
    'cmd/main.go',
    'index.ts',
    'index.js',
  ];

  return candidates.filter((c) => existsSync(join(repoPath, c)));
}

// ---------------------------------------------------------------------------
// Conventions
// ---------------------------------------------------------------------------

function detectConventions(
  repoPath: string,
  pkg: Record<string, unknown> | undefined,
): ConventionSpec {
  const scripts = (pkg?.['scripts'] as Record<string, string> | undefined) ?? {};

  let codeStyle = 'unknown';
  const allDeps: Record<string, string> = {
    ...((pkg?.['dependencies'] as Record<string, string> | undefined) ?? {}),
    ...((pkg?.['devDependencies'] as Record<string, string> | undefined) ?? {}),
  };

  if ('prettier' in allDeps || existsSync(join(repoPath, '.prettierrc'))) {
    codeStyle = 'Prettier';
  }
  if ('eslint' in allDeps || existsSync(join(repoPath, '.eslintrc.json'))) {
    codeStyle = codeStyle === 'Prettier' ? 'ESLint + Prettier' : 'ESLint';
  }
  if ('biome' in allDeps || '@biomejs/biome' in allDeps) {
    codeStyle = 'Biome';
  }

  const testingStrategy = scripts['test']
    ? `Automated (${scripts['test']})`
    : 'unknown';

  const commitConvention = existsSync(join(repoPath, '.commitlintrc.json'))
    ? 'Conventional Commits'
    : 'unknown';

  const branchingStrategy = 'unknown';

  const namingConventions: string[] = [];
  const claudeMd = readTextSafe(join(repoPath, 'CLAUDE.md'));
  if (claudeMd) {
    // Extract naming hints if present
    if (/camelCase/i.test(claudeMd)) namingConventions.push('camelCase');
    if (/PascalCase/i.test(claudeMd)) namingConventions.push('PascalCase');
    if (/snake_case/i.test(claudeMd)) namingConventions.push('snake_case');
    if (/kebab-case/i.test(claudeMd)) namingConventions.push('kebab-case');
  }

  return {
    codeStyle,
    namingConventions,
    testingStrategy,
    testCommand: scripts['test'] ?? '',
    buildCommand: scripts['build'] ?? '',
    lintCommand: scripts['lint'] ?? scripts['typecheck'] ?? '',
    branchingStrategy,
    commitConvention,
  };
}

// ---------------------------------------------------------------------------
// Guardrails
// ---------------------------------------------------------------------------

function defaultGuardrails(): GuardrailSpec {
  return {
    protectedPaths: [
      '**/*.test.*',
      '**/*.spec.*',
      '**/auth/**',
      '**/.env*',
      '**/migrations/**',
    ],
    autonomyLevel: 'supervised',
    requiredReviewers: [],
    testIntegrity: {
      testPaths: ['**/*.test.*', '**/*.spec.*'],
      requireTestPass: true,
      lockTestFiles: false,
    },
    securityPaths: [
      '**/.env*',
      '**/auth/**',
      '**/secrets/**',
      '**/credentials/**',
    ],
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface GenerateOptions {
  repoPath: string;
  projectName?: string;
  description?: string;
}

export async function generateProjectDNA(options: GenerateOptions): Promise<ProjectDNA> {
  const { repoPath } = options;
  const now = new Date().toISOString();

  let status: ProjectDNA['status'] = 'complete';

  // Read project manifests
  const pkg = readJsonSafe(join(repoPath, 'package.json'));
  const readme = readTextSafe(join(repoPath, 'README.md'));

  // Detect top-level dirs
  const topDirs = listTopLevelDirs(repoPath);

  // Detect stack
  const stackFromPkg = pkg ? detectStackFromPackageJson(pkg) : {};
  const stackFromFiles = detectStackFromFiles(repoPath);
  const stack = mergeStacks(stackFromPkg, stackFromFiles);

  if (stack.languages.length === 0) {
    status = 'partial';
  }

  // Detect architecture type
  const archType = detectArchitectureType(repoPath, topDirs, pkg);

  // Detect entry points
  const entryPoints = detectEntryPoints(repoPath);

  // Detect key directories
  const keyDirectories = topDirs.filter((d) =>
    ['src', 'lib', 'packages', 'apps', 'services', 'tests', 'scripts', 'docs', 'config'].includes(d),
  );

  // Detect conventions
  const conventions = detectConventions(repoPath, pkg);

  // Default branch
  const defaultBranch = detectDefaultBranch(repoPath);

  // Project name
  const projectName =
    options.projectName ??
    (pkg?.['name'] as string | undefined) ??
    basename(repoPath);

  // Description
  const description =
    options.description ??
    (pkg?.['description'] as string | undefined) ??
    extractDescriptionFromReadme(readme) ??
    '';

  // Detect patterns
  const patterns: string[] = [];
  if (existsSync(join(repoPath, 'packages'))) patterns.push('monorepo-workspace');
  if (existsSync(join(repoPath, 'src', 'middleware'))) patterns.push('middleware');
  if (existsSync(join(repoPath, 'src', 'hooks'))) patterns.push('hooks');
  if (existsSync(join(repoPath, 'src', 'composables'))) patterns.push('composables');

  // Repository URL
  let repository = '';
  if (pkg?.['repository']) {
    const repo = pkg['repository'];
    if (typeof repo === 'string') {
      repository = repo;
    } else if (typeof repo === 'object' && repo !== null && 'url' in repo) {
      repository = (repo as Record<string, string>)['url'] ?? '';
    }
  }

  // Frameworks from stack
  const frameworks = stack.frameworks;
  const languages = stack.languages;

  return {
    version: '1.0.0',
    status,
    project: {
      name: projectName,
      description,
      repository,
      repoPath,
      defaultBranch,
      languages,
      frameworks,
    },
    architecture: {
      type: archType,
      stack,
      entryPoints,
      keyDirectories,
      patterns,
    },
    conventions,
    decisions: [],
    roadmap: {
      currentPhase: 'unknown',
      milestones: [],
      upcomingFeatures: [],
    },
    dependencies: {
      dependsOn: [],
      dependedOnBy: [],
      sharedLibraries: [],
      externalApis: [],
    },
    guardrails: defaultGuardrails(),
    metadata: {},
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function extractDescriptionFromReadme(readme: string | undefined): string | undefined {
  if (!readme) return undefined;

  // Grab the first paragraph after the title
  const lines = readme.split('\n');
  let pastTitle = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      pastTitle = true;
      continue;
    }
    if (pastTitle && trimmed.length > 0) {
      return trimmed;
    }
  }

  return undefined;
}
