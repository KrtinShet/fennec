"use client";

import { useState } from "react";
import {
  ChevronDown,
  Globe,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Version } from "@/lib/mock-versions";

// Gradient palettes per version to visually differentiate versions
const VERSION_GRADIENTS: string[] = [
  "from-violet-600/20 via-indigo-500/15 to-blue-600/20",
  "from-emerald-600/20 via-teal-500/15 to-cyan-600/20",
  "from-orange-600/20 via-amber-500/15 to-yellow-600/20",
  "from-rose-600/20 via-pink-500/15 to-fuchsia-600/20",
  "from-blue-600/20 via-sky-500/15 to-cyan-600/20",
];

// Mock UI elements rendered inside the preview
function MockPreviewContent({
  gradient,
  version,
}: {
  gradient: string;
  version: Version;
}) {
  return (
    <div
      className={cn(
        "w-full h-full bg-gradient-to-br rounded-b-lg p-4 flex flex-col gap-3",
        gradient
      )}
    >
      {/* Mock navbar */}
      <div className="flex items-center gap-2 pb-2 border-b border-white/5">
        <div className="h-2.5 w-16 rounded bg-white/10" />
        <div className="flex-1" />
        <div className="h-2 w-8 rounded bg-white/8" />
        <div className="h-2 w-8 rounded bg-white/8" />
        <div className="h-2 w-8 rounded bg-white/8" />
      </div>
      {/* Mock content grid */}
      <div className="flex-1 grid grid-cols-3 gap-2">
        <div className="col-span-2 space-y-2">
          <div className="h-3 w-3/4 rounded bg-white/10" />
          <div className="h-2 w-full rounded bg-white/5" />
          <div className="h-2 w-5/6 rounded bg-white/5" />
          <div className="h-2 w-2/3 rounded bg-white/5" />
          <div className="mt-3 h-16 rounded bg-white/5" />
        </div>
        <div className="space-y-2">
          <div className="h-20 rounded bg-white/5" />
          <div className="h-2 w-full rounded bg-white/8" />
          <div className="h-2 w-3/4 rounded bg-white/5" />
        </div>
      </div>
      {/* Version watermark */}
      <div className="flex items-center justify-center pt-2 border-t border-white/5">
        <span className="text-[9px] font-mono text-white/20">
          {version.number} -- {version.previewUrl ?? "fennec.dev"}
        </span>
      </div>
    </div>
  );
}

type CompareMode = "single" | "side-by-side";

interface VisualPreviewProps {
  versions: Version[];
  className?: string;
}

export function VisualPreview({ versions, className }: VisualPreviewProps) {
  const deployedVersions = versions.filter(
    (v) => v.status === "deployed" || v.status === "building"
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [compareIdx, setCompareIdx] = useState(
    deployedVersions.length > 1 ? 1 : 0
  );
  const [mode, setMode] = useState<CompareMode>("single");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [compareDropdownOpen, setCompareDropdownOpen] = useState(false);

  if (deployedVersions.length === 0) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
        No preview available
      </div>
    );
  }

  const selectedVersion = deployedVersions[selectedIdx];
  const compareVersion = deployedVersions[compareIdx];

  const getGradient = (idx: number) =>
    VERSION_GRADIENTS[idx % VERSION_GRADIENTS.length];

  return (
    <div className={cn("space-y-3", className)}>
      {/* Controls bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Version selector */}
        <div className="relative">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1.5 font-mono"
            onClick={() => {
              setDropdownOpen(!dropdownOpen);
              setCompareDropdownOpen(false);
            }}
          >
            {selectedVersion.number}
            <ChevronDown className="h-3 w-3" />
          </Button>
          {dropdownOpen && (
            <div className="absolute top-full left-0 mt-1 z-20 rounded-lg border border-border/50 bg-card shadow-lg py-1 min-w-[160px]">
              {deployedVersions.map((v, i) => (
                <button
                  key={v.id}
                  type="button"
                  className={cn(
                    "w-full text-left px-3 py-1.5 text-xs hover:bg-muted/30 transition-colors flex items-center gap-2",
                    i === selectedIdx && "bg-muted/20 text-foreground"
                  )}
                  onClick={() => {
                    setSelectedIdx(i);
                    setDropdownOpen(false);
                  }}
                >
                  <span className="font-mono font-semibold">{v.number}</span>
                  <span className="text-muted-foreground truncate flex-1">
                    {v.description}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Compare toggle */}
        {deployedVersions.length > 1 && (
          <>
            <Button
              variant={mode === "side-by-side" ? "default" : "outline"}
              size="sm"
              className="h-7 text-[10px]"
              onClick={() =>
                setMode(mode === "single" ? "side-by-side" : "single")
              }
            >
              {mode === "single" ? "Compare" : "Single"}
            </Button>
            {mode === "side-by-side" && (
              <div className="relative">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1.5 font-mono"
                  onClick={() => {
                    setCompareDropdownOpen(!compareDropdownOpen);
                    setDropdownOpen(false);
                  }}
                >
                  vs {compareVersion.number}
                  <ChevronDown className="h-3 w-3" />
                </Button>
                {compareDropdownOpen && (
                  <div className="absolute top-full left-0 mt-1 z-20 rounded-lg border border-border/50 bg-card shadow-lg py-1 min-w-[160px]">
                    {deployedVersions.map((v, i) => (
                      <button
                        key={v.id}
                        type="button"
                        className={cn(
                          "w-full text-left px-3 py-1.5 text-xs hover:bg-muted/30 transition-colors flex items-center gap-2",
                          i === compareIdx && "bg-muted/20 text-foreground"
                        )}
                        onClick={() => {
                          setCompareIdx(i);
                          setCompareDropdownOpen(false);
                        }}
                      >
                        <span className="font-mono font-semibold">
                          {v.number}
                        </span>
                        <span className="text-muted-foreground truncate flex-1">
                          {v.description}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex-1" />

        {/* Platform badges */}
        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className="text-[9px] gap-1 px-1.5 py-0 border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          >
            <Globe className="h-2.5 w-2.5" />
            Web
          </Badge>
          <Badge
            variant="outline"
            className="text-[9px] gap-1 px-1.5 py-0 opacity-40 cursor-not-allowed"
          >
            <Smartphone className="h-2.5 w-2.5" />
            iOS
          </Badge>
          <Badge
            variant="outline"
            className="text-[9px] gap-1 px-1.5 py-0 opacity-40 cursor-not-allowed"
          >
            <Tablet className="h-2.5 w-2.5" />
            Android
          </Badge>
        </div>
      </div>

      {/* Preview frame(s) */}
      <div
        className={cn(
          "grid gap-3",
          mode === "side-by-side" ? "grid-cols-2" : "grid-cols-1"
        )}
      >
        {/* Main preview */}
        <BrowserFrame
          version={selectedVersion}
          gradient={getGradient(selectedIdx)}
        />

        {/* Compare preview */}
        {mode === "side-by-side" && (
          <BrowserFrame
            version={compareVersion}
            gradient={getGradient(compareIdx)}
          />
        )}
      </div>
    </div>
  );
}

function BrowserFrame({
  version,
  gradient,
}: {
  version: Version;
  gradient: string;
}) {
  return (
    <div className="rounded-lg border border-border/30 overflow-hidden bg-background">
      {/* Title bar */}
      <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 border-b border-border/20">
        {/* Traffic lights */}
        <div className="flex items-center gap-1.5">
          <div className="h-2.5 w-2.5 rounded-full bg-red-500/60" />
          <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/60" />
          <div className="h-2.5 w-2.5 rounded-full bg-green-500/60" />
        </div>

        {/* Address bar */}
        <div className="flex-1 flex items-center gap-1.5 mx-3 px-2.5 py-1 rounded-md bg-background border border-border/20">
          <Monitor className="h-2.5 w-2.5 text-muted-foreground/40" />
          <span className="text-[10px] font-mono text-muted-foreground/60 truncate">
            {version.previewUrl ?? "https://preview.fennec.dev"}
          </span>
        </div>

        {/* Version badge */}
        <Badge
          variant="outline"
          className="text-[9px] font-mono px-1.5 py-0 shrink-0"
        >
          {version.number}
        </Badge>
      </div>

      {/* Preview content */}
      <div className="aspect-[16/10]">
        <MockPreviewContent gradient={gradient} version={version} />
      </div>
    </div>
  );
}
