"use client";

import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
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
  done: "#2dd4bf",
  inProgress: "#38bdf8",
  revisit: "#f59e0b",
  notStarted: "#3f3f46",
  easy: "#2dd4bf",
  medium: "#f59e0b",
  hard: "#f43f5e",
  unknown: "#52525b",
  grid: "#1e2a3a",
  axis: "#8b9bb0",
} as const;

const TOOLTIP_STYLE = {
  backgroundColor: "#121a27",
  border: "1px solid #1e2a3a",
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
// Accountability — actual progress vs target and recovery path
// -----------------------------------------------------------------------------
export function AccountabilityProgressChart({
  data,
  total,
  debt,
  requiredPerDay,
}: {
  data: {
    date: string;
    actual: number | null;
    target: number;
    recovery: number | null;
  }[];
  total: number;
  debt: number;
  requiredPerDay: number;
}) {
  if (data.length < 2) return <EmptyChart />;

  return (
    <div
      className="h-full w-full"
      role="img"
      aria-label={`${debt} problems behind the target pace; ${requiredPerDay} per day required to finish on time`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 10, left: -16, bottom: 0 }}
        >
          <CartesianGrid stroke={COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={{ fill: COLORS.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: COLORS.grid }}
            minTickGap={48}
          />
          <YAxis
            domain={[0, total]}
            allowDecimals={false}
            tick={{ fill: COLORS.axis, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={36}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelFormatter={(label) => shortDate(String(label))}
            formatter={(value: number, name) => {
              const labels: Record<string, string> = {
                actual: "Actual",
                target: "Target",
                recovery: "Catch-up path",
              };
              return [`${value} done`, labels[String(name)] ?? String(name)];
            }}
          />
          <Line
            type="monotone"
            dataKey="target"
            stroke={COLORS.revisit}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke={COLORS.done}
            strokeWidth={3}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="recovery"
            stroke={COLORS.inProgress}
            strokeWidth={2}
            strokeDasharray="6 5"
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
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
  if (total === 0) return <EmptyChart />;
  const data = [
    { name: "Done", value: done, color: COLORS.done },
    { name: "In Progress", value: inProgress, color: COLORS.inProgress },
    { name: "Revisit", value: revisit, color: COLORS.revisit },
    { name: "Not Started", value: notStarted, color: COLORS.notStarted },
  ].filter((d) => d.value > 0);
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="none"
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(v: number, n) => [`${v}`, n as string]}
          />
          <Legend
            verticalAlign="bottom"
            height={28}
            iconType="circle"
            formatter={(value) => (
              <span style={{ color: COLORS.axis, fontSize: 11 }}>{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center">
        <div className="text-2xl font-semibold text-zinc-100">{pct}%</div>
        <div className="text-[11px] text-muted">done</div>
      </div>
    </div>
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
  if (total === 0) return <EmptyChart />;
  const colorFor = (d: string) =>
    d === "Easy"
      ? COLORS.easy
      : d === "Medium"
        ? COLORS.medium
        : d === "Hard"
          ? COLORS.hard
          : COLORS.unknown;
  const done = data.reduce((acc, d) => acc + d.done, 0);

  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="difficulty"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="none"
          >
            {data.map((d) => (
              <Cell key={d.difficulty} fill={colorFor(d.difficulty)} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(v: number, n, item) => {
              const row = item?.payload as
                | { done: number; total: number }
                | undefined;
              const suffix = row ? ` · ${row.done}/${row.total} done` : "";
              return [`${v}${suffix}`, n as string];
            }}
          />
          <Legend
            verticalAlign="bottom"
            height={28}
            iconType="circle"
            formatter={(value) => (
              <span style={{ color: COLORS.axis, fontSize: 11 }}>{value}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center">
        <div className="text-2xl font-semibold text-zinc-100">{total}</div>
        <div className="text-[11px] text-muted">{done} done</div>
      </div>
    </div>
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
