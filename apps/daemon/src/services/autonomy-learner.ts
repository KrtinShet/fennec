/**
 * AutonomyLearner — adaptive approval automation based on historical patterns.
 *
 * Learns from approval/rejection outcomes to suggest which actions can be
 * safely auto-approved. Tracks patterns by file extension, directory, and
 * gate type, using Exponential Moving Average (EMA) to weight recent
 * decisions more heavily.
 *
 * Suggestions:
 * - Patterns with >= 85% EMA approval rate -> suggest auto_approve
 * - Patterns with < 85% EMA approval rate  -> keep_manual
 * - Patterns with < 5 occurrences          -> needs_more_data
 *
 * The autoWire method subscribes to approval.approved/rejected events
 * to continuously learn from user decisions.
 */

import type { EventBus } from "@fennec/core";
import pino from "pino";
import type { Logger } from "../logger.js";
import type {
  AutonomyPatternStore,
  AutonomyPatternRecord,
  PatternType,
} from "../stores/autonomy-pattern-store.js";

// ── Types ──────────────────────────────────────────────

export interface ApprovalContext {
  filePaths: string[];
  gateType: string;
}

export type SuggestionAction = "auto_approve" | "keep_manual" | "needs_more_data";

export interface PatternSuggestion {
  patternType: PatternType;
  patternValue: string;
  action: SuggestionAction;
  emaApprovalRate: number;
  totalOccurrences: number;
}

export interface AutoApproveSuggestions {
  projectId: string;
  suggestions: PatternSuggestion[];
}

export interface AutonomyLearnerDeps {
  patternStore: AutonomyPatternStore;
  eventBus: EventBus;
  log?: Logger;
}

// ── Thresholds ─────────────────────────────────────────

const AUTO_APPROVE_THRESHOLD = 0.85;
const MIN_OCCURRENCES = 5;

// ── Pattern extraction helpers ─────────────────────────

function extractExtensions(filePaths: string[]): string[] {
  const extensions = new Set<string>();
  for (const fp of filePaths) {
    const lastDot = fp.lastIndexOf(".");
    if (lastDot > 0 && lastDot < fp.length - 1) {
      extensions.add(fp.substring(lastDot));
    }
  }
  return Array.from(extensions);
}

function extractDirectories(filePaths: string[]): string[] {
  const dirs = new Set<string>();
  for (const fp of filePaths) {
    const lastSlash = fp.lastIndexOf("/");
    if (lastSlash > 0) {
      dirs.add(fp.substring(0, lastSlash));
    }
  }
  return Array.from(dirs);
}

function classifySuggestion(record: AutonomyPatternRecord): SuggestionAction {
  if (record.totalOccurrences < MIN_OCCURRENCES) return "needs_more_data";
  if (record.emaApprovalRate >= AUTO_APPROVE_THRESHOLD) return "auto_approve";
  return "keep_manual";
}

// ── AutonomyLearner ────────────────────────────────────

export class AutonomyLearner {
  private log: Logger;
  private deps: AutonomyLearnerDeps;

  constructor(deps: AutonomyLearnerDeps) {
    this.deps = deps;
    this.log = deps.log ?? pino({ name: "autonomy-learner", level: "info" });
  }

  /**
   * Record an approval or rejection outcome for a project.
   * Extracts file extension, directory, and gate type patterns and updates EMA.
   */
  async recordOutcome(
    projectId: string,
    approved: boolean,
    context: ApprovalContext,
  ): Promise<void> {
    const extensions = extractExtensions(context.filePaths);
    const directories = extractDirectories(context.filePaths);

    const upsertPromises: Promise<AutonomyPatternRecord>[] = [];

    for (const ext of extensions) {
      upsertPromises.push(
        this.deps.patternStore.upsert({
          projectId,
          patternType: "file_extension",
          patternValue: ext,
          approved,
        }),
      );
    }

    for (const dir of directories) {
      upsertPromises.push(
        this.deps.patternStore.upsert({
          projectId,
          patternType: "directory",
          patternValue: dir,
          approved,
        }),
      );
    }

    if (context.gateType) {
      upsertPromises.push(
        this.deps.patternStore.upsert({
          projectId,
          patternType: "gate_type",
          patternValue: context.gateType,
          approved,
        }),
      );
    }

    await Promise.all(upsertPromises);

    this.log.info(
      {
        projectId,
        approved,
        extensionCount: extensions.length,
        directoryCount: directories.length,
        gateType: context.gateType,
      },
      "Recorded approval outcome",
    );
  }

  /**
   * Get auto-approve suggestions for a project.
   * Returns all learned patterns with their recommended action.
   */
  async getSuggestions(projectId: string): Promise<AutoApproveSuggestions> {
    const patterns = await this.deps.patternStore.list(projectId);

    const suggestions: PatternSuggestion[] = patterns.map((record) => ({
      patternType: record.patternType,
      patternValue: record.patternValue,
      action: classifySuggestion(record),
      emaApprovalRate: record.emaApprovalRate,
      totalOccurrences: record.totalOccurrences,
    }));

    return { projectId, suggestions };
  }

  /**
   * Check whether all relevant patterns for the given context exceed the
   * auto-approve threshold. Returns true only if every matching pattern
   * has enough data and a high enough approval rate.
   */
  async shouldAutoApprove(
    projectId: string,
    context: ApprovalContext,
  ): Promise<boolean> {
    const extensions = extractExtensions(context.filePaths);
    const directories = extractDirectories(context.filePaths);
    const patternsToCheck: Array<{ type: PatternType; value: string }> = [];

    for (const ext of extensions) {
      patternsToCheck.push({ type: "file_extension", value: ext });
    }
    for (const dir of directories) {
      patternsToCheck.push({ type: "directory", value: dir });
    }
    if (context.gateType) {
      patternsToCheck.push({ type: "gate_type", value: context.gateType });
    }

    if (patternsToCheck.length === 0) return false;

    for (const pattern of patternsToCheck) {
      const record = await this.deps.patternStore.get(
        projectId,
        pattern.type,
        pattern.value,
      );

      // No data for this pattern — cannot auto-approve
      if (!record) return false;

      // Not enough occurrences
      if (record.totalOccurrences < MIN_OCCURRENCES) return false;

      // Below threshold
      if (record.emaApprovalRate < AUTO_APPROVE_THRESHOLD) return false;
    }

    return true;
  }

  /**
   * Subscribe to approval events to continuously learn from user decisions.
   */
  autoWire(): void {
    // The EventBus has a typed EventMap; approval events are not yet in the
    // map, so we cast to subscribe to custom events. When the schema is
    // extended these casts can be removed.
    const bus = this.deps.eventBus as unknown as {
      on(
        event: string,
        handler: (data: {
          projectId: string;
          filePaths: string[];
          gateType: string;
        }) => void,
      ): void;
    };

    bus.on("approval.approved", (data) => {
      void this.recordOutcome(data.projectId, true, {
        filePaths: data.filePaths,
        gateType: data.gateType,
      });
    });

    bus.on("approval.rejected", (data) => {
      void this.recordOutcome(data.projectId, false, {
        filePaths: data.filePaths,
        gateType: data.gateType,
      });
    });

    this.log.info("AutonomyLearner auto-wired to approval events");
  }
}
