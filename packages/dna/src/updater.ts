import type {
  ProjectDNA,
  DNAUpdate,
  DecisionRecord,
  Milestone,
} from './types.js';

/**
 * Apply a sequence of updates to an existing ProjectDNA, returning a new
 * immutable copy with the modifications applied.
 */
export function updateProjectDNA(
  current: ProjectDNA,
  updates: DNAUpdate[],
): ProjectDNA {
  let dna: ProjectDNA = structuredClone(current);

  for (const update of updates) {
    dna = applySingleUpdate(dna, update);
  }

  dna.updatedAt = new Date().toISOString();
  return dna;
}

// ---------------------------------------------------------------------------
// Dispatch
// ---------------------------------------------------------------------------

function applySingleUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  switch (update.type) {
    case 'decision':
      return applyDecisionUpdate(dna, update);
    case 'convention':
      return applyConventionUpdate(dna, update);
    case 'roadmap':
      return applyRoadmapUpdate(dna, update);
    case 'guardrail':
      return applyGuardrailUpdate(dna, update);
    case 'architecture':
      return applyArchitectureUpdate(dna, update);
    case 'dependency':
      return applyDependencyUpdate(dna, update);
  }
}

// ---------------------------------------------------------------------------
// Decision updates
// ---------------------------------------------------------------------------

function applyDecisionUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;

  switch (action) {
    case 'add': {
      const record: DecisionRecord = {
        id: (data['id'] as string | undefined) ?? crypto.randomUUID(),
        date: (data['date'] as string | undefined) ?? new Date().toISOString(),
        title: (data['title'] as string | undefined) ?? '',
        context: (data['context'] as string | undefined) ?? '',
        decision: (data['decision'] as string | undefined) ?? '',
        consequences: (data['consequences'] as string[] | undefined) ?? [],
        pinned: (data['pinned'] as boolean | undefined) ?? false,
        relevanceScore: (data['relevanceScore'] as number | undefined) ?? 1.0,
      };
      return { ...dna, decisions: [...dna.decisions, record] };
    }

    case 'update': {
      const id = data['id'] as string | undefined;
      if (!id) return dna;
      return {
        ...dna,
        decisions: dna.decisions.map((d) =>
          d.id === id ? { ...d, ...stripUndefined(data) } : d,
        ),
      };
    }

    case 'remove': {
      const id = data['id'] as string | undefined;
      if (!id) return dna;
      return {
        ...dna,
        decisions: dna.decisions.filter((d) => d.id !== id),
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Convention updates
// ---------------------------------------------------------------------------

function applyConventionUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;

  if (action === 'update') {
    return {
      ...dna,
      conventions: { ...dna.conventions, ...stripUndefined(data) },
    };
  }

  if (action === 'add' && data['namingConvention']) {
    const convention = data['namingConvention'] as string;
    if (!dna.conventions.namingConventions.includes(convention)) {
      return {
        ...dna,
        conventions: {
          ...dna.conventions,
          namingConventions: [...dna.conventions.namingConventions, convention],
        },
      };
    }
  }

  if (action === 'remove' && data['namingConvention']) {
    const convention = data['namingConvention'] as string;
    return {
      ...dna,
      conventions: {
        ...dna.conventions,
        namingConventions: dna.conventions.namingConventions.filter(
          (nc) => nc !== convention,
        ),
      },
    };
  }

  return dna;
}

// ---------------------------------------------------------------------------
// Roadmap updates
// ---------------------------------------------------------------------------

function applyRoadmapUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;

  if (action === 'add') {
    if (data['milestone']) {
      const milestone = data['milestone'] as Milestone;
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          milestones: [...dna.roadmap.milestones, milestone],
        },
      };
    }
    if (data['feature']) {
      const feature = data['feature'] as string;
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          upcomingFeatures: [...dna.roadmap.upcomingFeatures, feature],
        },
      };
    }
    if (data['currentPhase']) {
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          currentPhase: data['currentPhase'] as string,
        },
      };
    }
  }

  if (action === 'update') {
    if (data['currentPhase']) {
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          currentPhase: data['currentPhase'] as string,
        },
      };
    }
    if (data['milestoneTitle'] && data['updates']) {
      const title = data['milestoneTitle'] as string;
      const milestoneUpdates = data['updates'] as Partial<Milestone>;
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          milestones: dna.roadmap.milestones.map((m) =>
            m.title === title ? { ...m, ...milestoneUpdates } : m,
          ),
        },
      };
    }
  }

  if (action === 'remove') {
    if (data['milestoneTitle']) {
      const title = data['milestoneTitle'] as string;
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          milestones: dna.roadmap.milestones.filter((m) => m.title !== title),
        },
      };
    }
    if (data['feature']) {
      const feature = data['feature'] as string;
      return {
        ...dna,
        roadmap: {
          ...dna.roadmap,
          upcomingFeatures: dna.roadmap.upcomingFeatures.filter((f) => f !== feature),
        },
      };
    }
  }

  return dna;
}

// ---------------------------------------------------------------------------
// Guardrail updates
// ---------------------------------------------------------------------------

function applyGuardrailUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;

  if (action === 'add' && data['protectedPath']) {
    const path = data['protectedPath'] as string;
    if (!dna.guardrails.protectedPaths.includes(path)) {
      return {
        ...dna,
        guardrails: {
          ...dna.guardrails,
          protectedPaths: [...dna.guardrails.protectedPaths, path],
        },
      };
    }
  }

  if (action === 'update') {
    return {
      ...dna,
      guardrails: { ...dna.guardrails, ...stripUndefined(data) },
    };
  }

  if (action === 'remove' && data['protectedPath']) {
    const path = data['protectedPath'] as string;
    return {
      ...dna,
      guardrails: {
        ...dna.guardrails,
        protectedPaths: dna.guardrails.protectedPaths.filter((p) => p !== path),
      },
    };
  }

  return dna;
}

// ---------------------------------------------------------------------------
// Architecture updates
// ---------------------------------------------------------------------------

function applyArchitectureUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;

  if (action === 'update') {
    return {
      ...dna,
      architecture: { ...dna.architecture, ...stripUndefined(data) },
    };
  }

  if (action === 'add' && data['pattern']) {
    const pattern = data['pattern'] as string;
    if (!dna.architecture.patterns.includes(pattern)) {
      return {
        ...dna,
        architecture: {
          ...dna.architecture,
          patterns: [...dna.architecture.patterns, pattern],
        },
      };
    }
  }

  if (action === 'remove' && data['pattern']) {
    const pattern = data['pattern'] as string;
    return {
      ...dna,
      architecture: {
        ...dna.architecture,
        patterns: dna.architecture.patterns.filter((p) => p !== pattern),
      },
    };
  }

  return dna;
}

// ---------------------------------------------------------------------------
// Dependency updates
// ---------------------------------------------------------------------------

function applyDependencyUpdate(dna: ProjectDNA, update: DNAUpdate): ProjectDNA {
  const { action, data } = update;
  const field = data['field'] as keyof ProjectDNA['dependencies'] | undefined;
  const value = data['value'] as string | undefined;

  if (!field || !value) return dna;

  if (action === 'add') {
    const current = dna.dependencies[field];
    if (!current.includes(value)) {
      return {
        ...dna,
        dependencies: {
          ...dna.dependencies,
          [field]: [...current, value],
        },
      };
    }
  }

  if (action === 'remove') {
    return {
      ...dna,
      dependencies: {
        ...dna.dependencies,
        [field]: dna.dependencies[field].filter((v) => v !== value),
      },
    };
  }

  return dna;
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}
