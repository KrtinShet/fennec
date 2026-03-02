"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DecompositionPlan, DecompositionStrategy } from "@/lib/types";
import { useDecompositionStream } from "@/hooks/use-decomposition-stream";
import { useToast } from "@/hooks/use-toast";
import { IntentForm } from "@/components/views/decompose/intent-form";
import { ExplorationView } from "@/components/views/decompose/exploration-view";
import { PlanReview } from "@/components/views/decompose/plan-review";
import { WorkflowBreadcrumb } from "@/components/workflow-breadcrumb";
import { Button } from "@/components/ui";
import { usePermissions } from "@/hooks/use-auth";

type Phase = "input" | "exploring" | "review";

export default function DecomposePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const prefillIntent = searchParams.get("intent") ?? "";
  const proposalId = searchParams.get("proposalId") ?? undefined;

  const [phase, setPhase] = useState<Phase>("input");
  const [planId, setPlanId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [finalPlan, setFinalPlan] = useState<DecompositionPlan | null>(null);
  const { allowed: canDecompose, reason: decomposeReason } = usePermissions("developer");

  const stream = useDecompositionStream(
    phase === "exploring" ? id : null,
    phase === "exploring" ? planId : null,
  );

  // Transition from exploring -> review when stream completes with a plan
  useEffect(() => {
    if (phase === "exploring" && stream.isDone && stream.plan && !finalPlan) {
      setFinalPlan(stream.plan);
      setPhase("review");
    }
  }, [phase, stream.isDone, stream.plan, finalPlan]);

  const handleSubmit = useCallback(async (intent: string, strategy: DecompositionStrategy) => {
    setSubmitting(true);
    try {
      const result = await api.decompose.start(id, { intent, strategy, proposalId });
      setPlanId(result.planId);
      setPhase("exploring");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start decomposition");
    } finally {
      setSubmitting(false);
    }
  }, [id, proposalId, toast]);

  const handleApprove = useCallback(async () => {
    if (!planId) return;
    setApproving(true);
    try {
      const result = await api.decompose.approve(id, planId);
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["task-groups"] });
      void queryClient.invalidateQueries({ queryKey: ["decisions"] });
      toast.success(`Created ${result.tasks.length} tasks`);
      router.push(`/projects/${id}/groups/${result.groupId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setApproving(false);
    }
  }, [id, planId, queryClient, toast, router]);

  const handleStartOver = useCallback(() => {
    setPlanId(null);
    setFinalPlan(null);
    setPhase("input");
  }, []);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-6 py-6">
        <div className="mb-4">
          <WorkflowBreadcrumb
            currentStage="decompose"
            projectId={id}
            proposalId={proposalId}
          />
        </div>

        {phase === "input" && (
          canDecompose ? (
            <IntentForm onSubmit={handleSubmit} loading={submitting} defaultIntent={prefillIntent} />
          ) : (
            <div className="mx-auto max-w-2xl text-center py-12">
              <p className="text-sm text-text-muted">{decomposeReason}</p>
            </div>
          )
        )}

        {phase === "exploring" && (
          <div className="space-y-4">
            <ExplorationView
              messages={stream.messages}
              stage={stream.stage}
              elapsed={stream.elapsed}
              isConnected={stream.isConnected}
              error={stream.error}
            />
            <div className="flex justify-center">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleStartOver}
              >
                &larr; Cancel, start over
              </Button>
            </div>
          </div>
        )}

        {phase === "review" && finalPlan && (
          <PlanReview
            plan={finalPlan}
            onApprove={handleApprove}
            onStartOver={handleStartOver}
            approving={approving}
          />
        )}
      </div>
    </div>
  );
}
