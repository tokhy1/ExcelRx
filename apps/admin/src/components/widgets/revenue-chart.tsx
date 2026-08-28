"use client";

import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatCurrency } from "@excelrx/utils/client";

interface ChartDataPoint {
  day: string;
  revenue: number;
  orders: number;
}

interface RevenueChartProps {
  data?: ChartDataPoint[];
  className?: string;
}

const defaultChartData: ChartDataPoint[] = [
  { day: "Mon", revenue: 840, orders: 8 },
  { day: "Tue", revenue: 990, orders: 11 },
  { day: "Wed", revenue: 1120, orders: 14 },
  { day: "Thu", revenue: 950, orders: 10 },
  { day: "Fri", revenue: 1350, orders: 16 },
  { day: "Sat", revenue: 1480, orders: 18 },
  { day: "Sun", revenue: 1248, orders: 12 },
];

export function RevenueChart({ data = defaultChartData, className = "" }: RevenueChartProps) {
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");

  return (
    <div className={`rounded-3xl border border-slate-200 bg-surface-light p-6 sm:p-8 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="text-lg font-extrabold text-ink-primary">Performance Overview</h3>
          <p className="text-xs text-ink-muted mt-0.5">7-day revenue and order volume tracking</p>
        </div>
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setMetric("revenue")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              metric === "revenue"
                ? "bg-surface-light text-ink-primary shadow-sm"
                : "text-ink-muted hover:text-ink-primary"
            }`}
          >
            Revenue (£)
          </button>
          <button
            type="button"
            onClick={() => setMetric("orders")}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
              metric === "orders"
                ? "bg-surface-light text-ink-primary shadow-sm"
                : "text-ink-muted hover:text-ink-primary"
            }`}
          >
            Orders Count
          </button>
        </div>
      </div>

      <div className="h-64 sm:h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#28c2c2" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#28c2c2" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#002a54" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#002a54" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#6b7280", fontSize: 12, fontWeight: 600 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: "#6b7280", fontSize: 12 }}
              tickFormatter={(v) => (metric === "revenue" ? `£${v}` : `${v}`)}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const first = payload[0];
                  if (!first) return null;
                  const point = first.payload as ChartDataPoint;
                  return (
                    <div className="rounded-xl border border-slate-200 bg-surface-light p-3 shadow-xl text-xs">
                      <p className="font-bold text-ink-primary mb-1">{label}</p>
                      <p className="text-accent-brand font-semibold">
                        Revenue: {formatCurrency(point.revenue)}
                      </p>
                      <p className="text-ink-muted">
                        Orders: {point.orders}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area
              type="monotone"
              dataKey={metric}
              stroke={metric === "revenue" ? "#28c2c2" : "#002a54"}
              strokeWidth={3}
              fillOpacity={1}
              fill={metric === "revenue" ? "url(#colorRevenue)" : "url(#colorOrders)"}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default RevenueChart;
