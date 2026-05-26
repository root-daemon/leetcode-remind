"use client";

import { useState, useTransition } from "react";

export const STATUSES = [
  "Not Started",
  "In Progress",
  "Revisit",
  "Done",
] as const;
export type Status = (typeof STATUSES)[number];

const STATUS_RING: Record<Status, string> = {
  Done: "text-emerald-300 ring-emerald-500/30",
  "In Progress": "text-sky-300 ring-sky-500/30",
  Revisit: "text-amber-300 ring-amber-500/30",
  "Not Started": "text-zinc-400 ring-zinc-500/20",
};

/**
 * Editable status pill — PATCHes /api/problems/[id], which pushes to Google
 * Sheets first and then mirrors locally.
 */
export function StatusDropdown({
  id,
  value,
  onUpdate,
  size = "sm",
}: {
  id: number;
  value: Status;
  onUpdate?: (s: Status) => void;
  size?: "xs" | "sm";
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<Status>(value);

  const sizeCls =
    size === "xs"
      ? "px-2 py-0.5 text-[10px]"
      : "px-2 py-0.5 text-[10px] sm:text-[11px]";

  return (
    <div className="flex items-center gap-2">
      <select
        value={local}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Status;
          const prev = local;
          setLocal(next);
          setError(null);
          start(async () => {
            const res = await fetch(`/api/problems/${id}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ status: next }),
            });
            if (!res.ok) {
              const body = await res.json().catch(() => ({}));
              setError(body.error ?? `HTTP ${res.status}`);
              setLocal(prev);
              return;
            }
            onUpdate?.(next);
          });
        }}
        className={`bg-transparent rounded-full ring-1 ring-inset font-medium cursor-pointer hover:brightness-125 disabled:opacity-60 ${sizeCls} ${STATUS_RING[local]}`}
        title={error ?? undefined}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s} className="bg-panel text-zinc-100">
            {s}
          </option>
        ))}
      </select>
      {error && (
        <span className="text-[10px] text-danger truncate max-w-[8rem]">
          {error}
        </span>
      )}
    </div>
  );
}
