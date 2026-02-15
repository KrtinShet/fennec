"use client";

import { DollarSign } from "lucide-react";
import Link from "next/link";
import { useGetCreditBalance } from "@/api/billing";
import { cn } from "@/lib/utils";

export function CreditWarningBanner() {
  const { balance, creditBalanceLoading } = useGetCreditBalance();

  if (creditBalanceLoading || balance > 10) return null;

  const isZero = balance <= 0;

  return (
    <div
      className={cn(
        "flex items-center gap-2 px-4 py-2 text-xs",
        isZero
          ? "bg-red-500/15 border-b border-red-500/20 text-red-400"
          : "bg-amber-500/10 border-b border-amber-500/20 text-amber-400",
      )}
    >
      <DollarSign className="h-3.5 w-3.5 shrink-0" />
      <span>
        {isZero
          ? "No credits remaining. Task execution is blocked."
          : `Low credits (${balance.toFixed(1)} remaining).`}
      </span>
      <Link
        href="/settings?tab=billing"
        className="ml-auto text-xs font-medium underline underline-offset-2 hover:opacity-80"
      >
        {isZero ? "Purchase credits" : "Top up"}
      </Link>
    </div>
  );
}
