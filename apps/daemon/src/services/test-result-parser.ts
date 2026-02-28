/**
 * TestResultParser — parses test runner output and detects regressions.
 *
 * Supports Vitest, Jest, and generic TAP format.
 * Compares test results across milestones to detect regressions
 * (tests that passed in one milestone but fail in the next).
 */

// ── Types ────────────────────────────────────────────────

export type TestStatus = "pass" | "fail" | "skip";

export interface TestResult {
  name: string;
  suite: string;
  status: TestStatus;
  duration: number; // ms
  error?: string;
}

export interface RegressionReport {
  regressions: Array<{
    testName: string;
    suite: string;
    error?: string;
  }>;
  fixes: Array<{
    testName: string;
    suite: string;
  }>;
  newTests: string[];
  removedTests: string[];
  summary: string;
}

// ── Helpers ──────────────────────────────────────────────

function parseDuration(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  // Handle "123ms", "1.2s", "1.2 s", "123 ms"
  const msMatch = trimmed.match(/^([\d.]+)\s*ms$/);
  if (msMatch?.[1]) return Math.round(parseFloat(msMatch[1]));

  const sMatch = trimmed.match(/^([\d.]+)\s*s$/);
  if (sMatch?.[1]) return Math.round(parseFloat(sMatch[1]) * 1000);

  return 0;
}

function makeKey(suite: string, name: string): string {
  return `${suite}::${name}`;
}

// ── TestResultParser ─────────────────────────────────────

export class TestResultParser {
  /**
   * Parse Vitest output format.
   *
   * Looks for lines like:
   *   ✓ test name (Xms)
   *   × test name (Xms) or ✗ test name
   *   ○ test name (skipped)
   *
   * Extracts suite from file path lines like:
   *   ✓ src/foo.test.ts > suite name > test name
   *   FAIL src/foo.test.ts > suite name > test name
   */
  static parseVitestOutput(output: string): TestResult[] {
    const results: TestResult[] = [];
    const lines = output.split("\n");
    let currentSuite = "default";

    try {
      for (const line of lines) {
        const trimmed = line.trim();

        // Suite header: "  ✓ src/foo.test.ts (5 tests)" or " FAIL  src/bar.test.ts"
        // Also detect "stdout | src/foo.test.ts" lines for suite context
        const suiteMatch = trimmed.match(/^(?:[✓✗×○]|PASS|FAIL|RUN)\s+(.+\.(?:test|spec)\.[tj]sx?)/);
        if (suiteMatch?.[1]) {
          // Only update suite if this is a suite header (has test count or no ">")
          if (!trimmed.includes(">")) {
            currentSuite = suiteMatch[1];
            continue;
          }
        }

        // Test with suite path: " ✓ src/foo.test.ts > suite > test name (Xms)"
        const fullPathMatch = trimmed.match(
          /^([✓✗×○])\s+(.+\.(?:test|spec)\.[tj]sx?)\s+>\s+(.+?)(?:\s+\((\d+[\d.]*\s*m?s)\))?$/,
        );
        if (fullPathMatch) {
          const [, symbol, filePath, rest, duration] = fullPathMatch;
          if (!symbol || !filePath || !rest) continue;

          const parts = rest.split(" > ");
          const testName = parts[parts.length - 1]?.trim() ?? rest;
          const suiteParts = parts.slice(0, -1);
          const suite = suiteParts.length > 0
            ? `${filePath} > ${suiteParts.join(" > ")}`
            : filePath;

          const status: TestStatus =
            symbol === "✓" ? "pass" :
            symbol === "○" ? "skip" :
            "fail";

          results.push({
            name: testName,
            suite,
            status,
            duration: parseDuration(duration),
          });
          continue;
        }

        // Simple test line: " ✓ test name (Xms)" without file path
        const simpleMatch = trimmed.match(
          /^([✓✗×○])\s+(.+?)(?:\s+\((\d+[\d.]*\s*m?s)\))?$/,
        );
        if (simpleMatch) {
          const [, symbol, name, duration] = simpleMatch;
          if (!symbol || !name) continue;

          // Skip if this looks like a file path summary (ends with test count)
          if (/\(\d+\s+tests?\)/.test(name)) continue;

          const status: TestStatus =
            symbol === "✓" ? "pass" :
            symbol === "○" ? "skip" :
            "fail";

          results.push({
            name: name.trim(),
            suite: currentSuite,
            status,
            duration: parseDuration(duration),
          });
        }
      }
    } catch {
      // Parsing failure: return whatever we've collected so far
    }

    return results;
  }

  /**
   * Parse Jest output format.
   *
   * Looks for lines like:
   *   ✓ test name (Xms)
   *   ✕ test name (Xms)
   *
   * Suite from "PASS path/to/test.ts" or "FAIL path/to/test.ts"
   */
  static parseJestOutput(output: string): TestResult[] {
    const results: TestResult[] = [];
    const lines = output.split("\n");
    let currentSuite = "default";

    try {
      for (const line of lines) {
        const trimmed = line.trim();

        // Suite header: "PASS ./src/foo.test.ts" or "FAIL ./src/bar.test.ts"
        const suiteMatch = trimmed.match(/^(PASS|FAIL)\s+(.+\.(?:test|spec)\.[tj]sx?)$/);
        if (suiteMatch?.[2]) {
          currentSuite = suiteMatch[2];
          continue;
        }

        // Describe block: "  describe name" — Jest indents tests under describe blocks
        // We detect "● describe name" for describe-level errors but don't change suite

        // Pass: "✓ test name (Xms)" or "✓ test name"
        const passMatch = trimmed.match(/^[✓✔]\s+(.+?)(?:\s+\((\d+[\d.]*\s*m?s)\))?$/);
        if (passMatch?.[1]) {
          results.push({
            name: passMatch[1].trim(),
            suite: currentSuite,
            status: "pass",
            duration: parseDuration(passMatch[2]),
          });
          continue;
        }

        // Fail: "✕ test name (Xms)" or "✕ test name" or "× test name"
        const failMatch = trimmed.match(/^[✕×✗]\s+(.+?)(?:\s+\((\d+[\d.]*\s*m?s)\))?$/);
        if (failMatch?.[1]) {
          results.push({
            name: failMatch[1].trim(),
            suite: currentSuite,
            status: "fail",
            duration: parseDuration(failMatch[2]),
          });
          continue;
        }

        // Skip: "○ test name" or "- test name" (Jest skip marker)
        const skipMatch = trimmed.match(/^[○-]\s+(.+?)$/);
        if (skipMatch?.[1]) {
          // Filter out lines that are clearly not test names
          const name = skipMatch[1].trim();
          if (name.length > 0 && !name.startsWith("//")) {
            results.push({
              name,
              suite: currentSuite,
              status: "skip",
              duration: 0,
            });
          }
        }
      }
    } catch {
      // Parsing failure: return whatever we've collected so far
    }

    return results;
  }

  /**
   * Parse TAP (Test Anything Protocol) output.
   *
   * Looks for lines like:
   *   ok 1 - test name
   *   not ok 2 - test name
   *   ok 3 - test name # SKIP reason
   *   ok 4 - test name # TODO reason
   */
  static parseTapOutput(output: string): TestResult[] {
    const results: TestResult[] = [];
    const lines = output.split("\n");

    try {
      for (const line of lines) {
        const trimmed = line.trim();

        // TAP test line: "ok N - description" or "not ok N - description"
        const tapMatch = trimmed.match(/^(not ok|ok)\s+\d+\s*(?:-\s+(.*))?$/);
        if (!tapMatch) continue;

        const [, verdict, rawDescription] = tapMatch;
        if (!verdict) continue;

        const description = rawDescription?.trim() ?? `test ${results.length + 1}`;

        // Check for directives: # SKIP, # TODO
        const skipDirective = description.match(/^(.+?)\s+#\s+(?:SKIP|skip)(?:\s+.*)?$/);
        if (skipDirective?.[1]) {
          results.push({
            name: skipDirective[1].trim(),
            suite: "default",
            status: "skip",
            duration: 0,
          });
          continue;
        }

        const todoDirective = description.match(/^(.+?)\s+#\s+(?:TODO|todo)(?:\s+.*)?$/);
        const testName = todoDirective?.[1]?.trim() ?? description;

        results.push({
          name: testName,
          suite: "default",
          status: verdict === "ok" ? "pass" : "fail",
          duration: 0,
        });
      }
    } catch {
      // Parsing failure: return whatever we've collected so far
    }

    return results;
  }

  /**
   * Auto-detect the test framework from output and parse accordingly.
   *
   * Detection order:
   *   1. Vitest — look for "Vitest" or vitest-specific patterns
   *   2. Jest — look for "PASS" or "FAIL" followed by test file paths
   *   3. TAP — look for "TAP version" or "ok"/"not ok" patterns
   *
   * Returns empty array if the output cannot be parsed.
   */
  static autoDetectAndParse(output: string): TestResult[] {
    if (!output || typeof output !== "string") return [];

    try {
      // 1. Try Vitest
      if (/vitest/i.test(output) || /\s[✓✗×○]\s+.+\.(?:test|spec)\.[tj]sx?\s+>/i.test(output)) {
        const results = TestResultParser.parseVitestOutput(output);
        if (results.length > 0) return results;
      }

      // 2. Try Jest
      if (/^(?:PASS|FAIL)\s+.+\.(?:test|spec)\.[tj]sx?/m.test(output)) {
        const results = TestResultParser.parseJestOutput(output);
        if (results.length > 0) return results;
      }

      // 3. Try TAP
      if (/^TAP version/m.test(output) || /^(?:not )?ok\s+\d+/m.test(output)) {
        const results = TestResultParser.parseTapOutput(output);
        if (results.length > 0) return results;
      }
    } catch {
      // Auto-detection failure: return empty
    }

    return [];
  }

  /**
   * Compare test results between a baseline and current run.
   *
   * Identifies:
   *   - Regressions: tests that passed in baseline but fail in current
   *   - Fixes: tests that failed in baseline but pass in current
   *   - New tests: tests in current but not in baseline
   *   - Removed tests: tests in baseline but not in current
   */
  static compareResults(baseline: TestResult[], current: TestResult[]): RegressionReport {
    const baselineMap = new Map<string, TestResult>();
    for (const result of baseline) {
      baselineMap.set(makeKey(result.suite, result.name), result);
    }

    const currentMap = new Map<string, TestResult>();
    for (const result of current) {
      currentMap.set(makeKey(result.suite, result.name), result);
    }

    const regressions: RegressionReport["regressions"] = [];
    const fixes: RegressionReport["fixes"] = [];
    const newTests: string[] = [];
    const removedTests: string[] = [];

    // Check current tests against baseline
    for (const [key, currentResult] of currentMap) {
      const baselineResult = baselineMap.get(key);

      if (!baselineResult) {
        // New test: exists in current but not in baseline
        newTests.push(currentResult.name);
        continue;
      }

      // Regression: passed (or skipped) in baseline, fails in current
      if (baselineResult.status === "pass" && currentResult.status === "fail") {
        regressions.push({
          testName: currentResult.name,
          suite: currentResult.suite,
          error: currentResult.error,
        });
      }

      // Fix: failed in baseline, passes in current
      if (baselineResult.status === "fail" && currentResult.status === "pass") {
        fixes.push({
          testName: currentResult.name,
          suite: currentResult.suite,
        });
      }
    }

    // Check for removed tests (in baseline but not in current)
    for (const [key, baselineResult] of baselineMap) {
      if (!currentMap.has(key)) {
        removedTests.push(baselineResult.name);
      }
    }

    const parts: string[] = [];
    if (regressions.length > 0) parts.push(`${regressions.length} regression${regressions.length === 1 ? "" : "s"}`);
    if (fixes.length > 0) parts.push(`${fixes.length} fix${fixes.length === 1 ? "" : "es"}`);
    if (newTests.length > 0) parts.push(`${newTests.length} new test${newTests.length === 1 ? "" : "s"}`);
    if (removedTests.length > 0) parts.push(`${removedTests.length} removed test${removedTests.length === 1 ? "" : "s"}`);

    const summary = parts.length > 0 ? parts.join(", ") : "no changes";

    return {
      regressions,
      fixes,
      newTests,
      removedTests,
      summary,
    };
  }
}
