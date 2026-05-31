"use client";

import { useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Theme palette — recharts renders SVG, so colors must be hex literals
// (Tailwind classes don't reach chart internals). Mirrors tailwind.config.ts.
const COLORS = {
  done: "#22c55e",
  inProgress: "#3b82f6",
  revisit: "#f59e0b",
  notStarted: "#3f3f46",
  easy: "#22c55e",
  medium: "#f59e0b",
  hard: "#ef4444",
  unknown: "#52525b",
  grid: "#1e1e22",
  axis: "#7a7a82",
} as const;

const TOOLTIP_STYLE = {
  backgroundColor: "#111114",
  border: "1px solid #1e1e22",
  borderRadius: 8,
  fontSize: 12,
  color: "#e4e4e7",
} as const;

function EmptyChart({ children }: { children?: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center text-sm text-muted">
      {children ?? "Not enough data yet."}
    </div>
  );
}

function shortDate(iso: string): string {
  // iso = YYYY-MM-DD → "May 31"
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// -----------------------------------------------------------------------------
// Progress over time — cumulative solved (area/line)
// -----------------------------------------------------------------------------
export function ProgressLineChart({
  data,
}: {
  data: { date: string; solved: number }[];
}) {
  if (data.length < 2) return <EmptyChart />;
  const max = Math.max(...data.map((d) => d.solved));
  const flat = max === Math.min(...data.map((d) => d.solved));
  if (flat && max === 0) return <EmptyChart />;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={COLORS.done} stopOpacity={0.35} />
            <stop offset="100%" stopColor={COLORS.done} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={shortDate}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: COLORS.grid }}
          minTickGap={40}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelFormatter={(l) => shortDate(String(l))}
          formatter={(v: number) => [`${v} solved`, "Done"]}
        />
        <Area
          type="monotone"
          dataKey="solved"
          stroke={COLORS.done}
          strokeWidth={2}
          fill="url(#progressFill)"
          dot={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// -----------------------------------------------------------------------------
// Shared donut — touch-friendly. Hover (desktop) or tap (mobile) a slice or a
// legend row to highlight it; the center + always-visible legend show counts so
// the breakdown is readable with no hover at all.
// -----------------------------------------------------------------------------
type DonutSlice = { name: string; value: number; color: string; sub?: string };

function Donut({
  slices,
  defaultCenter,
}: {
  slices: DonutSlice[];
  defaultCenter: { main: string; sub: string };
}) {
  const [active, setActive] = useState<number | null>(null);
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total === 0) return <EmptyChart />;

  const cur = active != null ? slices[active] : null;
  const pct = (v: number) => Math.round((v / total) * 100);

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius="60%"
              outerRadius="92%"
              paddingAngle={slices.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onClick={(_, i) => setActive(i)}
            >
              {slices.map((s, i) => (
                <Cell
                  key={s.name}
                  fill={s.color}
                  cursor="pointer"
                  fillOpacity={active === null || active === i ? 1 : 0.35}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              itemStyle={{ color: "#e4e4e7" }}
              labelStyle={{ color: COLORS.axis }}
              formatter={(v: number, n, item) => {
                const row = item?.payload as DonutSlice | undefined;
                const suffix = row?.sub ? ` · ${row.sub}` : "";
                return [`${v} (${pct(v)}%)${suffix}`, n as string];
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {cur ? (
            <>
              <div
                className="text-2xl font-semibold leading-none"
                style={{ color: cur.color }}
              >
                {cur.value}
              </div>
              <div className="mt-1 text-[11px] text-zinc-300">{cur.name}</div>
              <div className="text-[10px] text-muted">
                {pct(cur.value)}%{cur.sub ? ` · ${cur.sub}` : ""}
              </div>
            </>
          ) : (
            <>
              <div className="text-2xl font-semibold leading-none text-zinc-100">
                {defaultCenter.main}
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {defaultCenter.sub}
              </div>
            </>
          )}
        </div>
      </div>

      <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1">
        {slices.map((s, i) => (
          <li key={s.name}>
            <button
              type="button"
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              className={`flex items-center gap-1.5 rounded px-1 text-[11px] transition ${
                active === i ? "text-zinc-100" : "text-muted hover:text-zinc-300"
              }`}
            >
              <span
                className="inline-block h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: s.color }}
              />
              <span>{s.name}</span>
              <span className="text-zinc-400">{s.value}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Status distribution donut
// -----------------------------------------------------------------------------
export function StatusDonut({
  done,
  inProgress,
  revisit,
  notStarted,
}: {
  done: number;
  inProgress: number;
  revisit: number;
  notStarted: number;
}) {
  const total = done + inProgress + revisit + notStarted;
  const slices: DonutSlice[] = [
    { name: "Done", value: done, color: COLORS.done },
    { name: "In Progress", value: inProgress, color: COLORS.inProgress },
    { name: "Revisit", value: revisit, color: COLORS.revisit },
    { name: "Not Started", value: notStarted, color: COLORS.notStarted },
  ].filter((d) => d.value > 0);
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <Donut slices={slices} defaultCenter={{ main: `${pct}%`, sub: "done" }} />
  );
}

// -----------------------------------------------------------------------------
// Difficulty breakdown donut (total by difficulty)
// -----------------------------------------------------------------------------
export function DifficultyDonut({
  data,
}: {
  data: { difficulty: string; total: number; done: number }[];
}) {
  const total = data.reduce((acc, d) => acc + d.total, 0);
  const done = data.reduce((acc, d) => acc + d.done, 0);
  const colorFor = (d: string) =>
    d === "Easy"
      ? COLORS.easy
      : d === "Medium"
        ? COLORS.medium
        : d === "Hard"
          ? COLORS.hard
          : COLORS.unknown;
  const slices: DonutSlice[] = data
    .filter((d) => d.total > 0)
    .map((d) => ({
      name: d.difficulty,
      value: d.total,
      color: colorFor(d.difficulty),
      sub: `${d.done}/${d.total} done`,
    }));

  return (
    <Donut
      slices={slices}
      defaultCenter={{ main: `${total}`, sub: `${done} done` }}
    />
  );
}

// -----------------------------------------------------------------------------
// Daily solving activity (bar)
// -----------------------------------------------------------------------------
export function ActivityBarChart({
  days,
}: {
  days: { date: string; count: number }[];
}) {
  if (days.every((d) => d.count === 0)) return <EmptyChart />;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={days} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={shortDate}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: COLORS.grid }}
          minTickGap={24}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={28}
        />
        <Tooltip
          cursor={{ fill: "#ffffff10" }}
          contentStyle={TOOLTIP_STYLE}
          labelFormatter={(l) => shortDate(String(l))}
          formatter={(v: number) => [`${v}`, "actions"]}
        />
        <Bar dataKey="count" fill={COLORS.done} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// -----------------------------------------------------------------------------
// Per-topic stacked status bars (horizontal)
// -----------------------------------------------------------------------------
export function TopicStatusBars({
  topics,
}: {
  topics: {
    topic: string;
    done: number;
    inProgress: number;
    revisit: number;
    notStarted: number;
  }[];
}) {
  if (topics.length === 0) return <EmptyChart />;
  // Truncate long topic labels for the axis.
  const data = topics.map((t) => ({
    ...t,
    label: t.topic.length > 18 ? `${t.topic.slice(0, 17)}…` : t.topic,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
        barCategoryGap={6}
      >
        <CartesianGrid stroke={COLORS.grid} horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: COLORS.grid }}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={120}
          tick={{ fill: COLORS.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: "#ffffff10" }}
          contentStyle={TOOLTIP_STYLE}
        />
        <Legend
          verticalAlign="top"
          height={28}
          iconType="circle"
          formatter={(value) => (
            <span style={{ color: COLORS.axis, fontSize: 11 }}>{value}</span>
          )}
        />
        <Bar dataKey="done" name="Done" stackId="s" fill={COLORS.done} />
        <Bar
          dataKey="inProgress"
          name="In Progress"
          stackId="s"
          fill={COLORS.inProgress}
        />
        <Bar dataKey="revisit" name="Revisit" stackId="s" fill={COLORS.revisit} />
        <Bar
          dataKey="notStarted"
          name="Not Started"
          stackId="s"
          fill={COLORS.notStarted}
          radius={[0, 2, 2, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
