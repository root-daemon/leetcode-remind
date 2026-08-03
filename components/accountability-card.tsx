"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { AccountabilityProgressChart } from "@/components/charts";
import type {
  AccountabilityChartPoint,
  AccountabilitySummary,
} from "@/lib/accountability";

export function AccountabilityCard({
  summary,
  chartData,
}: {
  summary: AccountabilitySummary;
  chartData: AccountabilityChartPoint[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [targetDate, setTargetDate] = useState(summary.targetDate);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setTargetDate(summary.targetDate);
  }, [summary.targetDate]);

  const tone =
    summary.status === "ON TRACK"
      ? "border-accent/40 text-accent"
      : summary.status === "DEADLINE MISSED"
        ? "border-danger/50 text-danger"
        : "border-warn/50 text-warn";
  const gap =
    summary.inactivityDays == null
      ? "No Done activity in the last 30 days"
      : summary.inactivityDays === 0
        ? "Done activity logged today"
        : `${summary.inactivityDays} day${summary.inactivityDays === 1 ? "" : "s"} since last Done`;
  const dirty = targetDate !== summary.targetDate;

  function saveGoal() {
    setError(null);
    setSavedAt(null);
    startTransition(async () => {
      try {
        const response = await fetch("/api/today", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "goal", targetDate }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            payload.error === "target_date_in_past"
              ? "Pick a date on or after today"
              : (payload.error ?? "Could not update goal"),
          );
        }
        setSavedAt(targetDate);
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not update goal");
      }
    });
  }

  return (
    <div className={`rounded-2xl border bg-panel/90 p-4 sm:p-5 ${tone}`}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider">
            {summary.status}
          </div>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100 sm:text-xl">
            Finish all {summary.total} by {formatDate(summary.targetDate)}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {summary.unfinished} unfinished · {summary.daysLeft} days left ·{" "}
            {summary.requiredPerDay}/day required
          </p>
        </div>
        <div className="grid min-w-full grid-cols-3 gap-2 text-center sm:min-w-[22rem]">
          <Metric label="Done" value={`${summary.done}/${summary.total}`} />
          <Metric
            label="Behind"
            value={summary.debt > 0 ? summary.debt.toString() : "0"}
          />
          <Metric label="Today left" value={summary.todayRemaining.toString()} />
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-border bg-bg/70 p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="block text-xs text-muted">
            Goal date
            <input
              type="date"
              value={targetDate}
              min={summary.today}
              onChange={(event) => {
                setTargetDate(event.target.value);
                setError(null);
                setSavedAt(null);
              }}
              className="mt-1 block w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-zinc-100 sm:w-56"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pending || !dirty || !targetDate}
              onClick={saveGoal}
              className="rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 disabled:opacity-40"
            >
              {pending ? "Saving…" : "Update goal"}
            </button>
            {dirty && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setTargetDate(summary.targetDate);
                  setError(null);
                  setSavedAt(null);
                }}
                className="rounded-lg border border-border px-3 py-2 text-xs text-zinc-200"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          Stretching the date recalculates pace across Overview, Today, and email
          reminders.
        </p>
        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
        {savedAt && !dirty && !error && (
          <p className="mt-2 text-xs text-accent">Goal updated to {formatDate(savedAt)}.</p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
        <AccountabilityLine label="Gap" value={gap} />
        <AccountabilityLine
          label="Expected now"
          value={`${summary.expectedDoneByToday}/${summary.total}`}
        />
        <AccountabilityLine
          label="Today"
          value={`${summary.todayDone} Done · ${summary.todayRemaining} left`}
        />
      </div>
      <div className="mt-5 border-t border-border pt-4 text-zinc-100">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium">Progress vs target</h3>
          <span className="text-xs text-muted">
            {summary.debt} behind · {summary.requiredPerDay}/day to catch up
          </span>
        </div>
        <div className="mt-3 h-52 sm:h-60">
          <AccountabilityProgressChart
            data={chartData}
            total={summary.total}
            debt={summary.debt}
            requiredPerDay={summary.requiredPerDay}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          <span><span className="text-accent">━</span> Actual</span>
          <span><span className="text-warn">━</span> Original target</span>
          <span><span className="text-info">┄</span> Catch-up path</span>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg px-3 py-2">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-lg font-semibold text-zinc-100">{value}</div>
    </div>
  );
}

function AccountabilityLine({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg bg-bg/70 px-3 py-2">
      <span className="text-muted">{label}: </span>
      <span className="text-zinc-100">{value}</span>
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
