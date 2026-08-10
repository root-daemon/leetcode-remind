import { auth } from "@/lib/auth";
import { getCalendarData, type DailyActivity } from "@/lib/streak/calendar";

export const dynamic = "force-dynamic";

export default async function CalendarPage() {
  const session = await auth();
  if (!session?.user) return null;
  const cal = await getCalendarData(session.user.id);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-medium uppercase tracking-[0.18em] text-accent">Progress</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Calendar</h1>
        <p className="mt-1.5 text-sm text-muted">
          Activity by day in{" "}
          <span className="text-zinc-300">{cal.timezone}</span>. Each day shows
          how many problems you completed; brighter = more problems done.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Current streak"
          value={`🔥 ${cal.currentStreak}`}
          sub="days"
          accent="#f59e0b"
        />
        <Stat
          label="Longest streak"
          value={cal.longestStreak.toString()}
          sub="days"
          accent="#2dd4bf"
        />
        <Stat
          label="Active days"
          value={cal.totalActiveDays.toString()}
          sub={`of ${cal.days.length}`}
        />
        <Stat
          label="Problems completed"
          value={cal.totalProblemsDone.toString()}
          sub="in the last year"
        />
      </section>

      <section className="rounded-2xl border border-border bg-panel p-4 sm:p-5 overflow-x-auto">
        <Heatmap days={cal.days} today={cal.today} />
        <Legend />
      </section>

      <RecentMonths days={cal.days} today={cal.today} />
    </div>
  );
}

function Stat({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-panel p-4">
      <div className="text-xs text-muted">{label}</div>
      <div
        className="text-2xl font-semibold mt-1"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-muted mt-0.5">{sub}</div>}
    </div>
  );
}

function intensity(count: number): string {
  if (count === 0) return "bg-white/[0.04]";
  if (count === 1) return "bg-teal-900/70";
  if (count <= 3) return "bg-teal-700/80";
  if (count <= 6) return "bg-teal-500/90";
  return "bg-accent";
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function dayOfWeek(iso: string): number {
  // 0 = Sun, 6 = Sat
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

function monthOf(iso: string): number {
  return Number(iso.slice(5, 7)) - 1;
}

function Heatmap({ days, today }: { days: DailyActivity[]; today: string }) {
  if (days.length === 0) return null;

  // Pad the front so columns align to weeks starting Sun.
  const firstDow = dayOfWeek(days[0].date);
  const padded: (DailyActivity | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...days,
  ];

  const columns: (DailyActivity | null)[][] = [];
  for (let i = 0; i < padded.length; i += 7) {
    columns.push(padded.slice(i, i + 7));
  }

  // Compute month labels — show on the first column where the month changes.
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = -1;
  columns.forEach((col, ci) => {
    const firstReal = col.find(Boolean);
    if (!firstReal) return;
    const m = monthOf(firstReal.date);
    if (m !== lastMonth) {
      monthLabels.push({ col: ci, label: MONTH_NAMES[m] });
      lastMonth = m;
    }
  });

  return (
    <div className="flex gap-2 text-xs">
      <div className="flex flex-col gap-[3px] mt-5 text-muted text-[10px] shrink-0">
        <span className="h-3" />
        <span className="h-3">Mon</span>
        <span className="h-3" />
        <span className="h-3">Wed</span>
        <span className="h-3" />
        <span className="h-3">Fri</span>
        <span className="h-3" />
      </div>
      <div className="min-w-0 overflow-x-auto">
        <div
          className="grid grid-flow-col grid-rows-[14px_repeat(7,12px)] gap-x-[3px] gap-y-[3px]"
          style={{ gridTemplateColumns: `repeat(${columns.length}, 12px)` }}
        >
          {columns.map((col, ci) => {
            const label = monthLabels.find((l) => l.col === ci)?.label;
            return (
              <div
                key={ci}
                className="text-[10px] text-muted h-[14px] leading-none whitespace-nowrap"
                style={{ gridColumn: ci + 1, gridRow: 1 }}
              >
                {label ?? ""}
              </div>
            );
          })}
          {columns.flatMap((col, ci) =>
            col.map((cell, ri) => {
              const key = `${ci}-${ri}`;
              if (!cell) {
                return (
                  <div
                    key={key}
                    style={{ gridColumn: ci + 1, gridRow: ri + 2 }}
                  />
                );
              }
              const isToday = cell.date === today;
              return (
                <div
                  key={key}
                  title={doneLabel(cell)}
                  className={`w-3 h-3 rounded-[2px] ${intensity(cell.done)} ${
                    isToday ? "ring-1 ring-accent" : ""
                  }`}
                  style={{ gridColumn: ci + 1, gridRow: ri + 2 }}
                />
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}

function Legend() {
  const samples = [0, 1, 2, 4, 7];
  return (
    <div className="flex items-center gap-2 mt-4 text-[10px] text-muted">
      <span>Less</span>
      {samples.map((n) => (
        <span
          key={n}
          className={`w-3 h-3 rounded-[2px] ${intensity(n)}`}
          aria-label={`${n} problems done`}
        />
      ))}
      <span>More</span>
    </div>
  );
}

function RecentMonths({
  days,
  today,
}: {
  days: DailyActivity[];
  today: string;
}) {
  // Group by YYYY-MM, take last 3 months.
  const byMonth = new Map<string, DailyActivity[]>();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key)!.push(d);
  }
  const monthKeys = [...byMonth.keys()].slice(-3);

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {monthKeys.map((k) => (
        <MonthCard
          key={k}
          monthKey={k}
          days={byMonth.get(k)!}
          today={today}
        />
      ))}
    </section>
  );
}

function MonthCard({
  monthKey,
  days,
  today,
}: {
  monthKey: string;
  days: DailyActivity[];
  today: string;
}) {
  const [y, m] = monthKey.split("-").map(Number);
  const title = `${MONTH_NAMES[m - 1]} ${y}`;
  const active = days.filter((d) => d.done > 0).length;
  const completed = days.reduce((acc, d) => acc + d.done, 0);

  // Build a calendar grid starting on the 1st of the month (pad leading dow).
  const firstIso = `${monthKey}-01`;
  const firstDow = dayOfWeek(firstIso);
  // Determine days in month from the days array (since we may have a partial slice).
  const allKeysInMonth = new Set(days.map((d) => d.date));
  // Days in month — use the last day in `days` for the current month, else compute end of month.
  const lastIsoInArr = days[days.length - 1].date;
  const daysInMonth =
    lastIsoInArr.startsWith(monthKey) && monthKey === today.slice(0, 7)
      ? Number(today.slice(8, 10))
      : daysInCalendarMonth(y, m);

  const cells: (DailyActivity | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
  ];
  for (let i = 1; i <= daysInMonth; i++) {
    const iso = `${monthKey}-${String(i).padStart(2, "0")}`;
    const d = allKeysInMonth.has(iso)
      ? days.find((x) => x.date === iso)!
      : { date: iso, count: 0 };
    cells.push(d);
  }
  // Pad to fill the last week
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="rounded-2xl border border-border bg-panel p-4">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="font-medium text-sm">{title}</h3>
        <span className="text-xs text-muted">
          {active}d · {completed} done
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-[10px] text-muted text-center mb-1">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, i) => {
          if (!cell) return <div key={i} className="aspect-square" />;
          const isToday = cell.date === today;
          return (
            <div
              key={i}
              title={doneLabel(cell)}
              className={`aspect-square rounded-sm flex flex-col items-center justify-center text-[10px] ${
                intensity(cell.done)
              } ${isToday ? "ring-1 ring-accent" : ""}`}
            >
              <span className={cell.done > 0 ? "text-zinc-900/70" : "text-muted"}>
                {Number(cell.date.slice(8, 10))}
              </span>
              {cell.done > 0 && (
                <span className="font-semibold leading-none text-zinc-950">
                  ✓{cell.done}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function doneLabel(cell: DailyActivity): string {
  return `${cell.date} · ${cell.done} problem${cell.done === 1 ? "" : "s"} done`;
}

function daysInCalendarMonth(year: number, month: number): number {
  // month is 1-12
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
