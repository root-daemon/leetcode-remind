"use client";

import { useState, useTransition } from "react";
import { CompanionSceneLoader } from "@/components/companion-scene-loader";

type TodayData = {
  today: string;
  sheetTitle: string | null;
  assignment: {
    id: number;
    rerollUsed: boolean;
    complete: boolean;
    completedRequired: number;
    requiredCount: number;
  };
  items: Array<{
    id: number;
    problemId: number;
    kind: "new" | "review" | "bonus";
    required: boolean;
    state: string;
    question: string;
    topic: string | null;
    difficulty: string | null;
    leetcodeSlug: string | null;
  }>;
  progress: {
    total: number;
    covered: number;
    remaining: number;
    percent: number;
    targetDate: string;
    realisticDate: string;
    dailyNewTarget: number;
    maxDailyNew: number;
    deadlineAggressive: boolean;
  };
  streak: {
    current: number;
    best: number;
    nextReward: { days: number; label: string } | null;
  };
  companion: {
    name: string;
    coat: "cream" | "black-tan" | "charcoal";
    mood: string;
    bondPoints: number;
    bondLevel: number;
    bondWithinLevel: number;
    treats: number;
    inventory: Array<{ itemKey: string; equipped: boolean }>;
    catalog: ReadonlyArray<{ key: string; name: string; category: string; price: number }>;
    achievements: Array<{ key: string; label: string; detail: string; unlocked: boolean }>;
  };
};

async function mutate(body: Record<string, unknown>) {
  const response = await fetch("/api/today", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "Something went wrong");
  return payload.data as TodayData;
}

export function TodayClient({ initial }: { initial: TodayData }) {
  const [data, setData] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(initial.companion.name);
  const [targetDate, setTargetDate] = useState(initial.progress.targetDate);
  const [pace, setPace] = useState(initial.progress.dailyNewTarget);
  const [cap, setCap] = useState(initial.progress.maxDailyNew);
  const [celebrate, setCelebrate] = useState(0);

  function run(body: Record<string, unknown>) {
    setError(null);
    startTransition(async () => {
      try {
        const next = await mutate(body);
        setData(next);
        setName(next.companion.name);
        setTargetDate(next.progress.targetDate);
        setPace(next.progress.dailyNewTarget);
        setCap(next.progress.maxDailyNew);
        if (body.action === "complete") setCelebrate((value) => value + 1);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Something went wrong");
      }
    });
  }

  const required = data.items.filter((item) => item.required);
  const bonus = data.items.filter((item) => !item.required);

  return (
    <div className="max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-300">Today · {data.today}</div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Your daily trail</h1>
          <p className="mt-1 text-sm text-muted">Finish the core set to protect your streak.</p>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 text-xs sm:w-auto">
          <Pill value={`🔥 ${data.streak.current}`} label="streak" />
          <Pill value={`Lv ${data.companion.bondLevel}`} label="bond" />
          <Pill value={`🦴 ${data.companion.treats}`} label="treats" />
        </div>
      </header>

      {error && <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(19rem,.75fr)]">
        <section className="rounded-2xl border border-border bg-panel p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-medium">Core problems</h2>
              <p className="text-xs text-muted">{data.assignment.completedRequired}/{data.assignment.requiredCount} complete</p>
            </div>
            <div className="h-2 w-28 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-emerald-400 transition-all" style={{ width: `${data.assignment.requiredCount ? (data.assignment.completedRequired / data.assignment.requiredCount) * 100 : 100}%` }} />
            </div>
          </div>
          {required.length ? (
            <div className="space-y-2.5">
              {required.map((item) => (
                <ProblemQuest key={item.id} item={item} pending={pending} rerollAvailable={!data.assignment.rerollUsed} run={run} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center">
              <div className="text-2xl">✓</div>
              <p className="mt-2 font-medium">Trail clear</p>
              <p className="text-sm text-muted">There are no required problems today.</p>
            </div>
          )}
        </section>

        <aside className="rounded-2xl border border-border bg-panel p-3">
          <CompanionSceneLoader coat={data.companion.coat} mood={data.companion.mood} celebrate={celebrate} />
          <div className="px-2 pb-2 pt-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{data.companion.name}</div>
                <div className="text-xs capitalize text-muted">{data.companion.mood} · Bond level {data.companion.bondLevel}</div>
              </div>
              <span className="text-lg">{data.companion.mood === "happy" ? "💚" : "🌧️"}</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border">
              <div className="h-full bg-violet-400" style={{ width: `${data.companion.bondWithinLevel}%` }} />
            </div>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-muted hover:text-zinc-200">Customize companion</summary>
              <div className="mt-3 space-y-3">
                <div className="flex gap-2">
                  <input value={name} onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1 rounded-md border border-border bg-bg px-2 py-1.5" />
                  <button disabled={pending} onClick={() => run({ action: "companion", name })} className="rounded-md bg-white px-2.5 py-1 text-black">Save</button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["cream", "black-tan", "charcoal"] as const).map((coat) => (
                    <button key={coat} onClick={() => run({ action: "companion", coat })} className={`rounded-md border px-2 py-1.5 capitalize ${data.companion.coat === coat ? "border-emerald-400 text-emerald-300" : "border-border text-muted"}`}>{coat.replace("-", " ")}</button>
                  ))}
                </div>
              </div>
            </details>
          </div>
        </aside>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <ProgressCard title="Roadmap coverage" value={`${data.progress.covered}/${data.progress.total}`} sub={`${data.progress.percent.toFixed(1)}% covered`} percent={data.progress.percent} />
        <ProgressCard title="Estimated finish" value={formatDate(data.progress.realisticDate)} sub={data.progress.deadlineAggressive ? "Goal exceeds your daily cap" : `${data.progress.dailyNewTarget} new per day`} />
        <ProgressCard title="Next streak reward" value={data.streak.nextReward ? `${data.streak.nextReward.days} days` : "Legend tier"} sub={data.streak.nextReward?.label ?? `Best streak ${data.streak.best}`} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-panel p-4 sm:p-5">
          <h2 className="font-medium">Bonus reviews</h2>
          <p className="mb-3 text-xs text-muted">Extra memory work that does not affect today’s streak.</p>
          {bonus.length ? <div className="space-y-2">{bonus.map((item) => <ProblemQuest key={item.id} item={item} pending={pending} rerollAvailable={false} run={run} />)}</div> : <p className="text-sm text-muted">No extra reviews are due.</p>}
        </div>
        <div className="rounded-2xl border border-border bg-panel p-4 sm:p-5">
          <h2 className="font-medium">Completion goal</h2>
          <p className="text-xs text-muted">Changing pace recalculates the date. The cap prevents impossible days.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-muted">Target date<input type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-zinc-100" /></label>
            <label className="text-xs text-muted">New problems per day<input type="number" min={1} max={data.progress.maxDailyNew} value={pace} onChange={(event) => setPace(Number(event.target.value))} className="mt-1 block w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-zinc-100" /></label>
            <label className="text-xs text-muted">Daily maximum<input type="number" min={1} max={20} value={cap} onChange={(event) => setCap(Number(event.target.value))} className="mt-1 block w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-zinc-100" /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={pending} onClick={() => run({ action: "goal", targetDate })} className="rounded-md bg-white px-3 py-2 text-xs font-medium text-black">Use target date</button>
            <button disabled={pending} onClick={() => run({ action: "goal", dailyNewTarget: pace })} className="rounded-md border border-border px-3 py-2 text-xs text-zinc-200">Use daily pace</button>
            <button disabled={pending} onClick={() => run({ action: "goal", maxDailyNew: cap })} className="rounded-md border border-border px-3 py-2 text-xs text-zinc-200">Save maximum</button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <RewardShelf data={data} run={run} pending={pending} />
        <div className="rounded-2xl border border-border bg-panel p-4 sm:p-5">
          <h2 className="font-medium">Achievements</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.companion.achievements.map((achievement) => (
              <div key={achievement.key} className={`rounded-lg border p-3 ${achievement.unlocked ? "border-amber-400/30 bg-amber-400/5" : "border-border opacity-50"}`}>
                <div className="text-sm font-medium">{achievement.unlocked ? "✦ " : "○ "}{achievement.label}</div>
                <div className="mt-0.5 text-xs text-muted">{achievement.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function ProblemQuest({ item, pending, rerollAvailable, run }: { item: TodayData["items"][number]; pending: boolean; rerollAvailable: boolean; run: (body: Record<string, unknown>) => void }) {
  const done = item.state === "completed";
  return (
    <div className={`rounded-xl border p-3.5 transition ${done ? "border-emerald-500/20 bg-emerald-500/5" : "border-border bg-bg/50"}`}>
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${done ? "bg-emerald-400 text-black" : "border border-border text-muted"}`}>{done ? "✓" : item.kind === "new" ? "→" : "↻"}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <a href={`https://leetcode.com/problems/${item.leetcodeSlug ?? ""}/`} target="_blank" rel="noreferrer" className="min-w-0 max-w-full truncate font-medium text-zinc-100 hover:text-sky-300 hover:underline">{item.question}</a>
            <span className="rounded-full border border-border px-2 py-0.5 text-[10px] uppercase text-muted">{item.kind}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted">{item.topic ?? "Uncategorized"} · {item.difficulty ?? "—"}</p>
          {!done && (item.kind === "review" || item.kind === "bonus") && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(["again", "hard", "good"] as const).map((rating) => <button key={rating} disabled={pending} onClick={() => run({ action: "complete", itemId: item.id, rating })} className="rounded-md border border-border px-2.5 py-1 text-xs capitalize text-zinc-200 hover:border-zinc-500">{rating}</button>)}
            </div>
          )}
          {!done && item.kind === "new" && (
            <div className="mt-3 flex gap-2">
              <button disabled={pending} onClick={() => run({ action: "complete", itemId: item.id })} className="rounded-md bg-emerald-400 px-3 py-1.5 text-xs font-medium text-emerald-950">Mark done</button>
              {rerollAvailable && <button disabled={pending} onClick={() => run({ action: "reroll", itemId: item.id, reason: "Not a good fit today" })} className="rounded-md border border-border px-3 py-1.5 text-xs text-muted hover:text-zinc-200">Reroll once</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Pill({ value, label }: { value: string; label: string }) { return <div className="min-w-0 rounded-lg border border-border bg-panel px-2 py-2 text-center"><div className="truncate font-medium">{value}</div><div className="truncate text-[10px] uppercase tracking-wide text-muted">{label}</div></div>; }
function ProgressCard({ title, value, sub, percent }: { title: string; value: string; sub: string; percent?: number }) { return <div className="rounded-2xl border border-border bg-panel p-4"><div className="text-xs text-muted">{title}</div><div className="mt-1 text-xl font-semibold">{value}</div><div className="text-xs text-muted">{sub}</div>{percent != null && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full bg-emerald-400" style={{ width: `${percent}%` }} /></div>}</div>; }
function formatDate(value: string) { return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); }

function RewardShelf({ data, run, pending }: { data: TodayData; run: (body: Record<string, unknown>) => void; pending: boolean }) {
  return <div className="rounded-2xl border border-border bg-panel p-4 sm:p-5"><div className="flex items-baseline justify-between"><h2 className="font-medium">Treat shop</h2><span className="text-xs text-muted">🦴 {data.companion.treats}</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2">{data.companion.catalog.map((item) => { const owned = data.companion.inventory.find((entry) => entry.itemKey === item.key); return <div key={item.key} className="flex items-center justify-between rounded-lg border border-border p-3"><div><div className="text-sm">{item.name}</div><div className="text-xs capitalize text-muted">{item.category} · {item.price} treats</div></div><button disabled={pending || (!owned && data.companion.treats < item.price)} onClick={() => run({ action: owned ? "equip" : "purchase", itemKey: item.key })} className="rounded-md border border-border px-2 py-1 text-xs disabled:opacity-40">{owned?.equipped ? "Equipped" : owned ? "Equip" : "Buy"}</button></div>; })}</div></div>;
}
