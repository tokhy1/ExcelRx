import type { ReactNode } from "react";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";

export interface StatisticsCardProps {
  icon: ReactNode;
  value: string | number;
  title: string;
  change?: string;
  percentage?: string;
  trend?: "up" | "down" | "neutral";
  subtext?: string;
  accent?: string;
  className?: string;
}

export function StatisticsCard({
  icon,
  value,
  title,
  change,
  percentage,
  trend,
  subtext,
  accent = "bg-accent-brand/10 text-accent-brand border-accent-brand/20",
  className = "",
}: StatisticsCardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-surface-light p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-sm font-semibold text-ink-secondary">{title}</span>
        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${accent}`}
        >
          {icon}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl sm:text-3xl font-extrabold text-ink-primary tracking-tight">
          {value}
        </span>
        {percentage && (
          <span
            className={`inline-flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${
              trend === "up"
                ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                : trend === "down"
                ? "bg-rose-50 text-rose-600 border border-rose-100"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {trend === "up" && <ArrowUpRight className="size-3 mr-0.5" />}
            {trend === "down" && <ArrowDownRight className="size-3 mr-0.5" />}
            {percentage}
          </span>
        )}
      </div>

      {(subtext || change) && (
        <p className="mt-2 text-xs text-ink-muted">
          {change && <span className="font-semibold text-ink-secondary mr-1">{change}</span>}
          {subtext}
        </p>
      )}
    </div>
  );
}

export default StatisticsCard;
