import { Card, CardContent } from "@/components/ui/card";

interface CostCardProps {
  label: string;
  value: number;
  format?: "currency" | "number";
  trend?: number;
}

export function CostCard({
  label,
  value,
  format = "currency",
  trend,
}: CostCardProps) {
  const formatted =
    format === "currency" ? `$${value.toFixed(2)}` : value.toLocaleString();

  return (
    <Card className="border-border/50 animate-fade-in">
      <CardContent className="p-4">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
          {label}
        </p>
        <div className="text-xl font-semibold tracking-tight tabular-nums">
          {formatted}
        </div>
        {trend !== undefined && (
          <p
            className={`text-[11px] mt-1 tabular-nums ${trend > 0 ? "text-primary" : "text-muted-foreground"}`}
          >
            {trend > 0 ? "+" : ""}
            {trend.toFixed(1)}% from previous period
          </p>
        )}
      </CardContent>
    </Card>
  );
}
