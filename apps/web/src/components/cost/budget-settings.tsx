"use client";

import { useState, useMemo, useEffect } from "react";
import {
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Save,
  TrendingDown,
} from "lucide-react";
import { useGetBudget, useUpdateBudget } from "@/api/budget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ─── Types ──────────────────────────────────────────────────────────────────

interface BudgetSettingsProps {
  workspaceId: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCurrency(value: number): string {
  return `$${value.toFixed(2)}`;
}

function getBudgetColor(
  warningLevel: "ok" | "warning" | "critical" | "exceeded",
): string {
  switch (warningLevel) {
    case "ok":
      return "text-emerald-400";
    case "warning":
      return "text-amber-400";
    case "critical":
    case "exceeded":
      return "text-red-400";
  }
}

function getWarningIcon(
  warningLevel: "ok" | "warning" | "critical" | "exceeded",
) {
  switch (warningLevel) {
    case "ok":
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    case "warning":
      return <AlertTriangle className="h-4 w-4 text-amber-400" />;
    case "critical":
      return <AlertCircle className="h-4 w-4 text-red-400" />;
    case "exceeded":
      return <XCircle className="h-4 w-4 text-red-400" />;
  }
}

function getWarningBadge(
  warningLevel: "ok" | "warning" | "critical" | "exceeded",
) {
  switch (warningLevel) {
    case "ok":
      return (
        <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30 text-[10px] font-semibold uppercase tracking-wide">
          OK
        </Badge>
      );
    case "warning":
      return (
        <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px] font-semibold uppercase tracking-wide">
          Warning
        </Badge>
      );
    case "critical":
      return (
        <Badge className="bg-red-500/15 text-red-300 border-red-500/30 text-[10px] font-semibold uppercase tracking-wide">
          Critical
        </Badge>
      );
    case "exceeded":
      return (
        <Badge className="bg-red-500/20 text-red-300 border-red-500/40 text-[10px] font-semibold uppercase tracking-wide">
          Exceeded
        </Badge>
      );
  }
}

// ─── Budget Progress Bar ────────────────────────────────────────────────────

function BudgetProgressBar({
  spent,
  limit,
  percent,
  label,
}: {
  spent: number;
  limit: number | null;
  percent: number;
  label: string;
}) {
  const barColor = useMemo(() => {
    if (percent >= 100) return "bg-red-500";
    if (percent >= 90) return "bg-red-400";
    if (percent >= 80) return "bg-amber-400";
    return "bg-emerald-500";
  }, [percent]);

  const barBg = useMemo(() => {
    if (percent >= 100) return "bg-red-500/10";
    if (percent >= 90) return "bg-red-400/10";
    if (percent >= 80) return "bg-amber-400/10";
    return "bg-emerald-500/10";
  }, [percent]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-medium tabular-nums">
            {formatCurrency(spent)}
          </span>
          {limit !== null && (
            <>
              <span className="text-[10px] text-muted-foreground/60">/</span>
              <span className="text-xs font-mono text-muted-foreground/80 tabular-nums">
                {formatCurrency(limit)}
              </span>
            </>
          )}
        </div>
      </div>
      {limit !== null ? (
        <div className={cn("h-2 rounded-full overflow-hidden", barBg)}>
          <div
            className={cn(
              "h-full transition-all duration-700 ease-out",
              barColor,
            )}
            style={{
              width: `${Math.min(percent, 100)}%`,
              boxShadow: percent >= 80 ? `0 0 8px ${barColor}40` : undefined,
            }}
          />
        </div>
      ) : (
        <div className="h-2 rounded-full bg-zinc-800/50 flex items-center justify-center">
          <span className="text-[9px] text-muted-foreground/50 font-medium">
            No limit set
          </span>
        </div>
      )}
      {limit !== null && (
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-muted-foreground/60">
            {percent >= 100 ? "Exceeded" : `${percent}% used`}
          </span>
          <span className="text-[10px] text-muted-foreground/60 font-mono tabular-nums">
            {formatCurrency(Math.max(0, limit - spent))} remaining
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export function BudgetSettings({ workspaceId }: BudgetSettingsProps) {
  const { budget, budgetLoading, budgetError } = useGetBudget(workspaceId);
  const updateBudget = useUpdateBudget();

  // Local state for editing
  const [dailyLimit, setDailyLimit] = useState<string>("");
  const [weeklyLimit, setWeeklyLimit] = useState<string>("");
  const [monthlyLimit, setMonthlyLimit] = useState<string>("");
  const [hardStop, setHardStop] = useState(false);
  const [autoDowngrade, setAutoDowngrade] = useState(false);

  // Initialize form state from budget data
  useEffect(() => {
    if (budget) {
      setDailyLimit(
        budget.daily.limit !== null ? budget.daily.limit.toString() : "",
      );
      setWeeklyLimit(
        budget.weekly.limit !== null ? budget.weekly.limit.toString() : "",
      );
      setMonthlyLimit(
        budget.monthly.limit !== null ? budget.monthly.limit.toString() : "",
      );
      // Note: hardStop and autoDowngrade are not in budget response, only utilization
      // They would need to be added to the API response or fetched separately
    }
  }, [budget]);

  const hasChanges = useMemo(() => {
    if (!budget) return false;
    const dailyChanged =
      (dailyLimit === "" && budget.daily.limit !== null) ||
      (dailyLimit !== "" && Number(dailyLimit) !== budget.daily.limit);
    const weeklyChanged =
      (weeklyLimit === "" && budget.weekly.limit !== null) ||
      (weeklyLimit !== "" && Number(weeklyLimit) !== budget.weekly.limit);
    const monthlyChanged =
      (monthlyLimit === "" && budget.monthly.limit !== null) ||
      (monthlyLimit !== "" && Number(monthlyLimit) !== budget.monthly.limit);
    return dailyChanged || weeklyChanged || monthlyChanged;
  }, [budget, dailyLimit, weeklyLimit, monthlyLimit]);

  const handleSave = async () => {
    if (!workspaceId) return;

    await updateBudget.mutateAsync({
      workspaceId,
      budgetDailyUsd: dailyLimit ? Number(dailyLimit) : null,
      budgetWeeklyUsd: weeklyLimit ? Number(weeklyLimit) : null,
      budgetMonthlyUsd: monthlyLimit ? Number(monthlyLimit) : null,
      budgetHardStop: hardStop,
      budgetAutoDowngrade: autoDowngrade,
    });
  };

  if (budgetLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold tracking-tight">
            Budget Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="h-24 bg-muted/30 rounded-lg animate-pulse" />
          <div className="h-24 bg-muted/30 rounded-lg animate-pulse" />
          <div className="h-24 bg-muted/30 rounded-lg animate-pulse" />
        </CardContent>
      </Card>
    );
  }

  if (budgetError || !budget) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold tracking-tight">
            Budget Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-red-400 text-sm">
            <XCircle className="h-4 w-4" />
            <span>Failed to load budget data</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="group hover:border-border transition-colors duration-200">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10">
              <DollarSign className="h-4 w-4 text-blue-400" />
            </div>
            <CardTitle className="text-sm font-semibold tracking-tight">
              Budget Settings
            </CardTitle>
          </div>
          {getWarningBadge(budget.warningLevel)}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Status Overview */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {getWarningIcon(budget.warningLevel)}
            <span
              className={cn(
                "text-xs font-medium",
                getBudgetColor(budget.warningLevel),
              )}
            >
              {budget.warningLevel === "ok" && "All budgets within limits"}
              {budget.warningLevel === "warning" &&
                "Budget approaching limit (80%+)"}
              {budget.warningLevel === "critical" && "Budget critical (90%+)"}
              {budget.warningLevel === "exceeded" && "Budget limit exceeded"}
            </span>
          </div>
          {budget.isExceeded && (
            <div className="flex items-center gap-1.5 mt-1 px-2 py-1.5 rounded-md bg-red-500/10 border border-red-500/20">
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
              <span className="text-[11px] text-red-300 font-medium">
                One or more budget limits have been exceeded
              </span>
            </div>
          )}
        </div>

        {/* Budget Progress Bars */}
        <div className="space-y-5">
          <BudgetProgressBar
            spent={budget.daily.spent}
            limit={budget.daily.limit}
            percent={budget.daily.percent}
            label="Daily"
          />
          <BudgetProgressBar
            spent={budget.weekly.spent}
            limit={budget.weekly.limit}
            percent={budget.weekly.percent}
            label="Weekly"
          />
          <BudgetProgressBar
            spent={budget.monthly.spent}
            limit={budget.monthly.limit}
            percent={budget.monthly.percent}
            label="Monthly"
          />
        </div>

        {/* Edit Budget Limits */}
        <div className="space-y-4 pt-2 border-t border-border/50">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Budget Limits
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] text-muted-foreground/80 font-medium">
                Daily Limit
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  placeholder="No limit"
                  className="pl-6 h-8 text-xs font-mono"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-muted-foreground/80 font-medium">
                Weekly Limit
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={weeklyLimit}
                  onChange={(e) => setWeeklyLimit(e.target.value)}
                  placeholder="No limit"
                  className="pl-6 h-8 text-xs font-mono"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] text-muted-foreground/80 font-medium">
                Monthly Limit
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={monthlyLimit}
                  onChange={(e) => setMonthlyLimit(e.target.value)}
                  placeholder="No limit"
                  className="pl-6 h-8 text-xs font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Budget Controls */}
        <div className="space-y-4 pt-2 border-t border-border/50">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
            Controls
          </p>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 hover:bg-muted/30 transition-colors">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <XCircle className="h-3.5 w-3.5 text-red-400" />
                  <span className="text-xs font-medium">Hard Stop</span>
                </div>
                <p className="text-[10px] text-muted-foreground/70">
                  Pause all execution when budget limit is exceeded
                </p>
              </div>
              <Switch checked={hardStop} onCheckedChange={setHardStop} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 hover:bg-muted/30 transition-colors">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <TrendingDown className="h-3.5 w-3.5 text-amber-400" />
                  <span className="text-xs font-medium">Auto-Downgrade</span>
                </div>
                <p className="text-[10px] text-muted-foreground/70">
                  Automatically downgrade model when approaching budget limit
                </p>
              </div>
              <Switch
                checked={autoDowngrade}
                onCheckedChange={setAutoDowngrade}
              />
            </div>
          </div>
        </div>

        {/* Save Button */}
        {hasChanges && (
          <div className="pt-2">
            <Button
              onClick={handleSave}
              disabled={updateBudget.isPending}
              className="w-full h-9 bg-[#FF6B2B] hover:bg-[#FF6B2B]/90 text-white text-xs font-medium"
            >
              <Save className="h-3.5 w-3.5 mr-1.5" />
              {updateBudget.isPending ? "Saving..." : "Save Budget Settings"}
            </Button>
          </div>
        )}

        {/* Success/Error Messages */}
        {updateBudget.isSuccess && (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="text-[11px] text-emerald-300 font-medium">
              Budget settings saved successfully
            </span>
          </div>
        )}
        {updateBudget.isError && (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-md bg-red-500/10 border border-red-500/20">
            <XCircle className="h-3.5 w-3.5 text-red-400" />
            <span className="text-[11px] text-red-300 font-medium">
              Failed to save budget settings
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
