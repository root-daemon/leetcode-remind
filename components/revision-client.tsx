"use client";

import { useState, useTransition } from "react";
import type { ReviewItem } from "@/db/schema";

const RATINGS = [
  ["again", "Again"],
  ["hard", "Hard"],
  ["good", "Good"],
  ["easy", "Easy"],
] as const;

export function ReviewCards({ initialItems }: { initialItems: ReviewItem[] }) {
  const [items, setItems] = useState(initialItems);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function rate(id: number, rating: (typeof RATINGS)[number][0]) {
    setPendingId(id);
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/revision/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rating }),
      });
      const body = await res.json().catch(() => ({}));
      setPendingId(null);
      if (!res.ok || !body.ok) {
        setError(body.error ?? "Failed to save review");
        return;
      }
      setItems((cur) => cur.filter((item) => item.id !== id));
    });
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-panel p-4 sm:p-5">
        <h2 className="text-sm font-medium tracking-tight">Due reviews</h2>
        <p className="mt-2 text-sm text-muted">No due reviews right now.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Due reviews</h2>
        <span className="text-xs text-muted">{items.length} picked</span>
      </div>
      {items.map((item) => (
        <article
          key={item.id}
          className="rounded-xl border border-border bg-panel p-4 sm:p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-muted">
                {item.itemType} · {item.topic ?? "Uncategorized"}
              </div>
              <h3 className="mt-1 text-base font-semibold tracking-tight text-zinc-100">
                {item.title}
              </h3>
              <p className="mt-1 text-xs text-muted">
                Due {new Date(item.dueDate).toLocaleDateString()} · interval{" "}
                {item.intervalDays}d · ease {(item.ease / 100).toFixed(2)} ·{" "}
                lapses {item.lapses}
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {RATINGS.map(([value, label]) => (
              <button
                key={value}
                onClick={() => rate(item.id, value)}
                disabled={pendingId === item.id}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-white/5 disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
        </article>
      ))}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
