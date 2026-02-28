"use client";

import { Badge, CollapsibleBlock } from "@/components/ui";

interface ValidationResultData {
  passed: boolean;
  buildOutput?: string;
  testOutput?: string;
  errors?: string[];
  warnings?: string[];
}

interface ValidationResultProps {
  result: ValidationResultData;
}

export function ValidationResult({ result }: ValidationResultProps) {
  const hasErrors = result.errors && result.errors.length > 0;
  const hasWarnings = result.warnings && result.warnings.length > 0;

  return (
    <div className="space-y-3">
      {/* Passed / Failed badge */}
      <Badge variant={result.passed ? "teal" : "red"} size="md" dot>
        {result.passed ? "Passed" : "Failed"}
      </Badge>

      {/* Errors */}
      {hasErrors && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-medium uppercase tracking-wider text-fennec-red-400">
            Errors ({result.errors!.length})
          </h4>
          <ul className="space-y-1">
            {result.errors!.map((err, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-md bg-fennec-red-900/20 border border-fennec-red-700/15 px-3 py-1.5"
              >
                <span className="mt-0.5 shrink-0 text-[10px] text-fennec-red-400">\u2717</span>
                <span className="text-xs text-fennec-red-300 break-all">{err}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Warnings */}
      {hasWarnings && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-medium uppercase tracking-wider text-cream-400">
            Warnings ({result.warnings!.length})
          </h4>
          <ul className="space-y-1">
            {result.warnings!.map((warn, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-md bg-charcoal-50/20 border border-charcoal-50/15 px-3 py-1.5"
              >
                <span className="mt-0.5 shrink-0 text-[10px] text-cream-400">\u26a0</span>
                <span className="text-xs text-cream-400 break-all">{warn}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Build output */}
      {result.buildOutput && (
        <CollapsibleBlock title="Build Output">
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-charcoal-300 p-3 font-mono text-[11px] text-cream-400 leading-relaxed">
            {result.buildOutput}
          </pre>
        </CollapsibleBlock>
      )}

      {/* Test output */}
      {result.testOutput && (
        <CollapsibleBlock title="Test Output">
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-charcoal-300 p-3 font-mono text-[11px] text-cream-400 leading-relaxed">
            {result.testOutput}
          </pre>
        </CollapsibleBlock>
      )}
    </div>
  );
}
