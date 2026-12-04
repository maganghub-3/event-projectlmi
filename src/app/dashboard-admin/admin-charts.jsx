"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
} from "@/components/ui/chart";
import { formatRupiah } from "@/data/admin-dashboard-store";

const TREND_BY_PERIOD = {
  today: [
    { label: "08:00", gmv: 8400000, infaq: 620000 },
    { label: "10:00", gmv: 14200000, infaq: 1150000 },
    { label: "12:00", gmv: 21500000, infaq: 1840000 },
    { label: "14:00", gmv: 18900000, infaq: 1520000 },
    { label: "16:00", gmv: 27800000, infaq: 2310000 },
    { label: "18:00", gmv: 34200000, infaq: 2940000 },
    { label: "20:00", gmv: 31000000, infaq: 2680000 },
  ],
  "7d": [
    { label: "26 Nov", gmv: 42500000, infaq: 3100000 },
    { label: "27 Nov", gmv: 51200000, infaq: 3850000 },
    { label: "28 Nov", gmv: 68900000, infaq: 5400000 },
    { label: "29 Nov", gmv: 74300000, infaq: 6150000 },
    { label: "30 Nov", gmv: 61800000, infaq: 4920000 },
    { label: "01 Des", gmv: 88400000, infaq: 7280000 },
    { label: "02 Des", gmv: 96500000, infaq: 8140000 },
  ],
  "30d": [
    { label: "Minggu 1", gmv: 112000000, infaq: 8200000 },
    { label: "Minggu 2", gmv: 138500000, infaq: 10450000 },
    { label: "Minggu 3", gmv: 149200000, infaq: 11100000 },
    { label: "Minggu 4", gmv: 184800000, infaq: 14600000 },
  ],
  year: [
    { label: "Jul", gmv: 215000000, infaq: 16200000 },
    { label: "Agu", gmv: 268000000, infaq: 21400000 },
    { label: "Sep", gmv: 312000000, infaq: 24900000 },
    { label: "Okt", gmv: 394000000, infaq: 31800000 },
    { label: "Nov", gmv: 486000000, infaq: 38500000 },
    { label: "Des", gmv: 554810000, infaq: 42350000 },
  ],
};

const CHART_MARGIN = { top: 12, right: 8, left: 0, bottom: 0 };
const AXIS_TICK_MUTED = { fill: "#94a3b8", fontSize: 11 };
const AXIS_TICK_SLATE = { fill: "#64748b", fontSize: 11 };
const AXIS_TICK_AMBER = { fill: "#b45309", fontSize: 11 };
const LEGEND_WRAPPER_STYLE = { fontSize: 11, color: "#64748b" };
const ACTIVE_DOT_GMV = { r: 5, fill: "#353aa4" };
const ACTIVE_DOT_INFAQ = { r: 5, fill: "#ffaa23" };
const BAR_RADIUS = [8, 8, 0, 0];

function formatCompactJuta(value) {
  if (value >= 1000000) return `${Math.round(value / 1000000)} jt`;
  if (value >= 1000) return `${Math.round(value / 1000)} rb`;
  return String(value);
}

export function AdminTrendChart({ period = "30d" }) {
  const series = TREND_BY_PERIOD[period] || TREND_BY_PERIOD["30d"];

  return (
    <ChartContainer height={290}>
      <AreaChart data={series} margin={CHART_MARGIN}>
        <defs>
          <linearGradient id="adminGmvGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#353aa4" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#353aa4" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="adminInfaqGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffaa23" stopOpacity={0.38} />
            <stop offset="100%" stopColor="#ffaa23" stopOpacity={0.02} />
          </linearGradient>
        </defs>

        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK_MUTED}
          dy={8}
        />
        <YAxis
          yAxisId="gmv"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK_MUTED}
          tickFormatter={formatCompactJuta}
          width={52}
        />
        <YAxis
          yAxisId="infaq"
          orientation="right"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK_AMBER}
          tickFormatter={formatCompactJuta}
          width={52}
        />

        <ChartTooltip formatter={formatRupiah} />
        <ChartLegend
          verticalAlign="top"
          height={30}
          iconType="circle"
          wrapperStyle={LEGEND_WRAPPER_STYLE}
        />

        <Area
          yAxisId="gmv"
          type="monotone"
          dataKey="gmv"
          name="GMV Tiket"
          stroke="#353aa4"
          strokeWidth={2.5}
          fill="url(#adminGmvGradient)"
          activeDot={ACTIVE_DOT_GMV}
        />
        <Area
          yAxisId="infaq"
          type="monotone"
          dataKey="infaq"
          name="Infaq Kebaikan"
          stroke="#ffaa23"
          strokeWidth={2.5}
          fill="url(#adminInfaqGradient)"
          activeDot={ACTIVE_DOT_INFAQ}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function AdminFundDonutChart({ gmv = 0, infaq = 0, platformFee = 0 }) {
  const netEo = Math.max(0, gmv - platformFee);
  const grandTotal = netEo + infaq + platformFee;

  const slices = useMemo(
    () =>
      [
        { key: "eo", name: "Hak EO (Tiket Bersih)", value: netEo, color: "#353aa4" },
        { key: "infaq", name: "Infaq Kebaikan", value: infaq, color: "#ffaa23" },
        { key: "fee", name: "Biaya Platform", value: platformFee, color: "#10b981" },
      ].filter((item) => item.value > 0),
    [netEo, infaq, platformFee]
  );

  if (grandTotal <= 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400">
        Belum ada arus dana untuk ditampilkan.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full">
        <ChartContainer height={210}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={3}
              cornerRadius={6}
              stroke="none"
            >
              {slices.map((slice) => (
                <Cell key={slice.key} fill={slice.color} />
              ))}
            </Pie>
            <ChartTooltip formatter={formatRupiah} />
          </PieChart>
        </ChartContainer>

        {/* Label Tengah Lubang Donut */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total Arus Dana
          </span>
          <span className="mt-0.5 text-sm font-black text-slate-900">
            {formatCompactJuta(grandTotal)}
          </span>
        </div>
      </div>

      {/* Rincian Persentase & Nominal */}
      <div className="mt-2 w-full space-y-2.5 border-t border-slate-100 pt-3.5 text-xs">
        {slices.map((slice) => {
          const pct = ((slice.value / grandTotal) * 100).toFixed(1);
          return (
            <div key={slice.key} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate font-semibold text-slate-700">
                  {slice.name}
                </span>
              </div>
              <div className="shrink-0 text-right">
                <span className="font-extrabold text-slate-900">
                  {formatRupiah(slice.value)}
                </span>
                <span className="ml-1.5 text-[10px] font-bold text-slate-400">
                  ({pct}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminEventRevenueBarChart({ events = [], platformFeeRate = 3.5 }) {
  const chartData = useMemo(
    () =>
      events
        .filter((ev) => (ev.revenue || 0) > 0 || (ev.infaqCollected || 0) > 0)
        .slice(0, 5)
        .map((ev) => ({
          name: ev.title.length > 20 ? `${ev.title.slice(0, 20)}...` : ev.title,
          biayaPlatform: Math.round((ev.revenue || 0) * (platformFeeRate / 100)),
          infaq: ev.infaqCollected || 0,
        })),
    [events, platformFeeRate]
  );

  if (!chartData.length) {
    return (
      <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400">
        Belum ada data pendapatan &amp; infaq untuk ditampilkan.
      </div>
    );
  }

  return (
    <ChartContainer height={270}>
      <BarChart data={chartData} margin={CHART_MARGIN} barGap={6}>
        <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK_SLATE}
          dy={6}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK_MUTED}
          tickFormatter={formatCompactJuta}
          width={52}
        />
        <ChartTooltip formatter={formatRupiah} />
        <ChartLegend
          verticalAlign="top"
          height={30}
          iconType="circle"
          wrapperStyle={LEGEND_WRAPPER_STYLE}
        />
        <Bar
          dataKey="biayaPlatform"
          name="Biaya Platform"
          fill="#353aa4"
          radius={BAR_RADIUS}
          maxBarSize={36}
        />
        <Bar
          dataKey="infaq"
          name="Infaq Kebaikan"
          fill="#ffaa23"
          radius={BAR_RADIUS}
          maxBarSize={36}
        />
      </BarChart>
    </ChartContainer>
  );
}
