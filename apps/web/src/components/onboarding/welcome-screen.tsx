"use client";

import { useState } from "react";
import { Briefcase, Rocket, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Types ───────────────────────────────────────────────────────────────────

type WorkspaceType = "product" | "service" | "demo";

interface QuickStartCard {
  type: WorkspaceType;
  icon: typeof Rocket;
  title: string;
  description: string;
}

interface WelcomeScreenProps {
  onSelect?: (type: WorkspaceType) => void;
}

// ─── Data ────────────────────────────────────────────────────────────────────

const QUICK_START_CARDS: QuickStartCard[] = [
  {
    type: "product",
    icon: Rocket,
    title: "Build a Product",
    description: "Start building your SaaS, tool, or project",
  },
  {
    type: "service",
    icon: Briefcase,
    title: "Manage a Client",
    description: "Set up a client workspace for service delivery",
  },
  {
    type: "demo",
    icon: Sparkles,
    title: "Explore Demo",
    description: "See Fennec in action with pre-populated data",
  },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function WelcomeScreen({ onSelect }: WelcomeScreenProps) {
  const [hoveredCard, setHoveredCard] = useState<WorkspaceType | null>(null);

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      {/* Background gradient */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[800px] rounded-full bg-[var(--fennec-orange)] opacity-[0.03] blur-[120px]" />
        <div className="absolute right-1/4 bottom-1/4 h-[400px] w-[400px] rounded-full bg-[var(--fennec-blue)] opacity-[0.02] blur-[100px]" />
      </div>

      <div className="relative z-10 w-full max-w-2xl space-y-10 animate-fade-in">
        {/* Branding */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-card/50 px-4 py-1.5 backdrop-blur-sm">
            <div className="h-2 w-2 rounded-full bg-[var(--fennec-orange)]" />
            <span className="text-xs font-medium text-muted-foreground">
              Getting Started
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome to{" "}
            <span className="text-[var(--fennec-orange)]">Fennec</span>
          </h1>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            The AI-Native Development Operating System
          </p>
        </div>

        {/* Quick-start cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 stagger-list">
          {QUICK_START_CARDS.map((card) => {
            const Icon = card.icon;
            const isHovered = hoveredCard === card.type;
            return (
              <button
                key={card.type}
                onClick={() => onSelect?.(card.type)}
                onMouseEnter={() => setHoveredCard(card.type)}
                onMouseLeave={() => setHoveredCard(null)}
                className={cn(
                  "group relative flex flex-col items-center gap-4 rounded-xl border p-6 text-center",
                  "bg-white/[0.03] backdrop-blur-md",
                  "border-border/50 hover:border-[var(--fennec-orange)]/40",
                  "transition-all duration-300 ease-out",
                  "hover:bg-white/[0.06] hover:shadow-lg hover:shadow-[var(--fennec-orange)]/5",
                  "hover:-translate-y-0.5",
                  "animate-slide-up",
                )}
              >
                {/* Icon container */}
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-lg transition-all duration-300",
                    isHovered
                      ? "bg-[var(--fennec-orange)]/15 text-[var(--fennec-orange)]"
                      : "bg-muted/50 text-muted-foreground",
                  )}
                >
                  <Icon className="h-6 w-6" />
                </div>

                {/* Text */}
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold tracking-tight">
                    {card.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                </div>

                {/* Hover glow effect */}
                <div
                  className={cn(
                    "absolute inset-0 rounded-xl transition-opacity duration-300",
                    "bg-gradient-to-b from-[var(--fennec-orange)]/[0.02] to-transparent",
                    isHovered ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            );
          })}
        </div>

        {/* Footer hint */}
        <p className="text-center text-[11px] text-muted-foreground/50">
          You can always change your workspace type later in Settings
        </p>
      </div>
    </div>
  );
}
