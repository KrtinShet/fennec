"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui";

/* ─── Types ───────────────────────────────────────────── */

interface InterventionDialogProps {
  missionId: string;
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { type: string; description: string }) => void;
}

const INTERVENTION_TYPES = [
  { value: "direction_change", label: "Direction Change", description: "Change the overall approach or strategy" },
  { value: "add_scope", label: "Add Scope", description: "Add new requirements or tasks" },
  { value: "remove_scope", label: "Remove Scope", description: "Remove or deprioritize existing tasks" },
  { value: "reprioritize", label: "Reprioritize", description: "Change the order or priority of tasks" },
] as const;

/* ─── InterventionDialog ──────────────────────────────── */

export function InterventionDialog({ missionId, open, onClose, onSubmit }: InterventionDialogProps) {
  const [type, setType] = useState<string>("direction_change");
  const [description, setDescription] = useState("");

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setType("direction_change");
      setDescription("");
    }
  }, [open]);

  // Handle escape key
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleSubmit = useCallback(() => {
    if (!description.trim()) return;
    onSubmit({ type, description: description.trim() });
    onClose();
  }, [type, description, onSubmit, onClose]);

  if (!open) return null;

  // Consume missionId for future use — currently the dialog is stateless regarding mission
  void missionId;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-bg-page/60 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="w-full max-w-md rounded-xl border border-border-default bg-bg-surface shadow-2xl animate-fade-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
            <h2 className="text-sm font-semibold text-text-primary">Intervene in Mission</h2>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg p-1.5 text-text-muted hover:text-text-primary hover:bg-bg-sunken transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="space-y-4 px-5 py-4">
            {/* Intervention type radio buttons */}
            <div>
              <label className="mb-2 block text-xs font-medium text-text-secondary">
                Intervention Type
              </label>
              <div className="space-y-1.5">
                {INTERVENTION_TYPES.map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                      type === opt.value
                        ? "border-teal-500/40 bg-teal-900/20"
                        : "border-border-default bg-bg-surface hover:border-border-default"
                    }`}
                  >
                    <input
                      type="radio"
                      name="intervention-type"
                      value={opt.value}
                      checked={type === opt.value}
                      onChange={() => setType(opt.value)}
                      className="mt-0.5 h-3.5 w-3.5 accent-teal-400"
                    />
                    <div className="flex-1 min-w-0">
                      <span className={`block text-xs font-medium ${
                        type === opt.value ? "text-teal-300" : "text-text-secondary"
                      }`}>
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-text-muted/60 mt-0.5">
                        {opt.description}
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Description textarea */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the change you want to make..."
                rows={4}
                className="w-full rounded-lg border border-border-default bg-bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/40 focus:border-teal-500/50 focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-3">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!description.trim()}
              onClick={handleSubmit}
            >
              Submit Intervention
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
