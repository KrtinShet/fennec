"use client";

import { useState } from "react";
import { SectionHeader, Tabs } from "@/components/ui";
import { ArchitectureView } from "./architecture-view";
import { DependencyGraph } from "./dependency-graph";
import { ImpactAnalyzer } from "./impact-analyzer";
import { DecisionTrail } from "./decision-trail";
import { KnowledgeExplorer } from "./knowledge-explorer";

interface IntelligenceLayoutProps {
  projectId: string;
}

const TABS = [
  { id: "architecture", label: "Architecture" },
  { id: "dependencies", label: "Dependencies" },
  { id: "impact", label: "Impact" },
  { id: "decisions", label: "Decision Trail" },
  { id: "knowledge", label: "Knowledge" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function IntelligenceLayout({ projectId }: IntelligenceLayoutProps) {
  const [activeTab, setActiveTab] = useState<TabId>("architecture");

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl px-6 py-6">
        <div className="mb-5">
          <SectionHeader title="Intelligence" />
          <p className="mt-1 text-xs text-text-muted">
            Architecture, dependencies, impact analysis, decisions, and agent knowledge.
          </p>
        </div>

        <Tabs
          tabs={TABS.map((t) => ({ id: t.id, label: t.label }))}
          active={activeTab}
          onChange={(id) => setActiveTab(id as TabId)}
        />

        <div className="mt-5">
          {activeTab === "architecture" && (
            <ArchitectureView projectId={projectId} />
          )}
          {activeTab === "dependencies" && (
            <DependencyGraph projectId={projectId} />
          )}
          {activeTab === "impact" && (
            <ImpactAnalyzer projectId={projectId} />
          )}
          {activeTab === "decisions" && (
            <DecisionTrail projectId={projectId} />
          )}
          {activeTab === "knowledge" && (
            <KnowledgeExplorer projectId={projectId} />
          )}
        </div>
      </div>
    </div>
  );
}
