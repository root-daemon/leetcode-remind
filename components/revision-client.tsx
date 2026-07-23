"use client";

import { useState, useTransition } from "react";
import type { ReviewItem } from "@/db/schema";
import { CardSpotlight } from "@/components/ui/aceternity";
import { FadeContent, StaggerList } from "@/components/ui/react-bits";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils";

const RATINGS = [
  ["again", "Again", "border-danger/40 text-rose-300 hover:bg-danger/10"],
  ["hard", "Hard", "border-warn/40 text-amber-300 hover:bg-warn/10"],
  ["good", "Good", "border-accent/40 text-accent hover:bg-accent/10"],
  ["easy", "Easy", "border-info/40 text-info hover:bg-info/10"],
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
      <Panel className="p-4 sm:p-5">
        <h2 className="text-sm font-medium tracking-tight">Due reviews</h2>
        <p className="mt-2 text-sm text-muted">No due reviews right now.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Due reviews</h2>
        <span className="text-xs text-muted">{items.length} picked</span>
      </div>
      <StaggerList className="space-y-3">
        {items.map((item) => (
          <FadeContent key={item.id}>
            <CardSpotlight className="p-4 sm:p-5" color="#152033">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    {item.itemType} · {item.topic ?? "Uncategorized"}
                  </div>
                  <h3 className="mt-1 text-base font-semibold tracking-tight text-zinc-100">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    Due {new Date(item.dueDate).toLocaleDateString()} · interval{" "}
                    {item.intervalDays}d · ease {(item.ease / 100).toFixed(2)} ·
                    lapses {item.lapses}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RATINGS.map(([value, label, styles]) => (
                  <button
                    key={value}
                    onClick={() => rate(item.id, value)}
                    disabled={pendingId === item.id}
                    className={cn(
                      "rounded-xl border px-3 py-2 text-sm transition disabled:opacity-50",
                      styles,
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </CardSpotlight>
          </FadeContent>
        ))}
      </StaggerList>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
