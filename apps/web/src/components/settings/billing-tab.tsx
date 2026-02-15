"use client";

import { useState } from "react";
import { CreditCard, DollarSign, Loader2, RefreshCw, Zap } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  useGetCreditBalance,
  usePurchaseCredits,
  useUpdateAutoReload,
} from "@/api/billing";
import { CREDIT_PACKAGES, TOKENS_PER_CREDIT } from "@fennec/types";

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCredits(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const TYPE_LABELS: Record<string, { label: string; color: string }> = {
  signup_bonus: { label: "Bonus", color: "text-emerald-400" },
  purchase: { label: "Purchase", color: "text-blue-400" },
  auto_reload: { label: "Auto-reload", color: "text-amber-400" },
  deduction: { label: "Usage", color: "text-red-400" },
  refund: { label: "Refund", color: "text-purple-400" },
};

// ─── Component ──────────────────────────────────────────────────────────────

export function BillingTab() {
  const {
    balance,
    autoReloadEnabled,
    autoReloadThreshold,
    autoReloadAmount,
    recentTransactions,
    creditBalanceLoading,
  } = useGetCreditBalance();

  const purchaseMutation = usePurchaseCredits();
  const autoReloadMutation = useUpdateAutoReload();
  const [purchasingId, setPurchasingId] = useState<string | null>(null);

  const handlePurchase = async (packageId: string) => {
    setPurchasingId(packageId);
    try {
      const result = await purchaseMutation.mutateAsync(packageId);
      if (result.url) {
        window.location.href = result.url;
      }
    } finally {
      setPurchasingId(null);
    }
  };

  const handleToggleAutoReload = async (enabled: boolean) => {
    await autoReloadMutation.mutateAsync({ enabled });
  };

  if (creditBalanceLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const isLowBalance = balance <= autoReloadThreshold;

  return (
    <div className="space-y-6">
      {/* Credit Balance */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Credit Balance</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              1 credit = {TOKENS_PER_CREDIT.toLocaleString()} tokens
            </p>
          </div>
          <div
            className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-2",
              isLowBalance ? "bg-red-500/10" : "bg-emerald-500/10",
            )}
          >
            <Zap
              className={cn(
                "h-5 w-5",
                isLowBalance ? "text-red-400" : "text-emerald-400",
              )}
            />
            <span
              className={cn(
                "text-2xl font-bold tabular-nums",
                isLowBalance ? "text-red-400" : "text-emerald-400",
              )}
            >
              {formatCredits(balance)}
            </span>
          </div>
        </div>

        {isLowBalance && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2">
            <DollarSign className="h-4 w-4 text-red-400 shrink-0" />
            <p className="text-xs text-red-400">
              Low balance! Purchase credits to continue running tasks.
            </p>
          </div>
        )}
      </div>

      {/* Purchase Credits */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold">Purchase Credits</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Select a package to top up your balance via Stripe.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {CREDIT_PACKAGES.map((pkg) => (
            <button
              key={pkg.id}
              onClick={() => handlePurchase(pkg.id)}
              disabled={purchasingId !== null}
              className={cn(
                "relative flex flex-col items-center gap-2 rounded-xl border border-border/50 p-5",
                "hover:border-[#FF6B2B]/40 hover:bg-[#FF6B2B]/5 transition-all cursor-pointer",
                "disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {purchasingId === pkg.id && (
                <Loader2 className="absolute top-2 right-2 h-4 w-4 animate-spin text-muted-foreground" />
              )}
              <CreditCard className="h-6 w-6 text-muted-foreground" />
              <span className="text-lg font-bold">{pkg.label}</span>
              <span className="text-sm font-medium text-[#FF6B2B]">
                ${pkg.priceUsd}
              </span>
              <span className="text-[10px] text-muted-foreground">
                ${((pkg.priceUsd / pkg.amount) * 1000).toFixed(0)}/1K tokens
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Auto-Reload */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Auto-Reload</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Automatically reload credits when balance drops below{" "}
              {formatCredits(autoReloadThreshold)} credits.
            </p>
          </div>
          <Switch
            checked={autoReloadEnabled}
            onCheckedChange={handleToggleAutoReload}
            disabled={autoReloadMutation.isPending}
          />
        </div>

        {autoReloadEnabled && (
          <div className="flex items-center gap-2 rounded-lg bg-muted/30 px-3 py-2">
            <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
            <p className="text-xs text-muted-foreground">
              Will reload {formatCredits(autoReloadAmount)} credits when balance
              falls below {formatCredits(autoReloadThreshold)}.
            </p>
          </div>
        )}
      </div>

      {/* Recent Transactions */}
      <div className="rounded-lg border border-border/50 bg-card p-5 space-y-4">
        <h3 className="text-sm font-semibold">Recent Transactions</h3>

        {recentTransactions.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No transactions yet.
          </p>
        ) : (
          <div className="space-y-1">
            {recentTransactions.map((tx) => {
              const typeInfo = TYPE_LABELS[tx.type] ?? {
                label: tx.type,
                color: "text-muted-foreground",
              };
              const isPositive = tx.amount > 0;

              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 py-0 shrink-0",
                        typeInfo.color,
                      )}
                    >
                      {typeInfo.label}
                    </Badge>
                    <span className="text-xs text-muted-foreground truncate">
                      {tx.description ?? "--"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={cn(
                        "text-xs font-mono font-medium tabular-nums",
                        isPositive ? "text-emerald-400" : "text-red-400",
                      )}
                    >
                      {isPositive ? "+" : ""}
                      {formatCredits(tx.amount)}
                    </span>
                    <span className="text-[10px] text-muted-foreground/50 w-24 text-right">
                      {formatDate(tx.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
