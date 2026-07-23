import type { JSX } from "react";

const DIFFICULTY_STYLES: Record<string, string> = {
  easy: "bg-accent/10 text-accent ring-accent/30",
  medium: "bg-warn/10 text-amber-300 ring-warn/30",
  hard: "bg-danger/10 text-rose-300 ring-danger/30",
};

const STATUS_STYLES: Record<string, string> = {
  done: "bg-accent/10 text-accent ring-accent/30",
  "in progress": "bg-info/10 text-info ring-info/30",
  revisit: "bg-warn/10 text-amber-300 ring-warn/30",
  "not started": "bg-zinc-500/10 text-zinc-400 ring-zinc-500/20",
};

const DEFAULT_STYLE = "bg-zinc-500/10 text-zinc-400 ring-zinc-500/20";

export function DifficultyChip({
  value,
}: {
  value: string | null | undefined;
}): JSX.Element {
  if (!value) return <span className="text-xs text-muted">—</span>;
  const key = value.trim().toLowerCase();
  const cls = DIFFICULTY_STYLES[key] ?? DEFAULT_STYLE;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ring-1 ring-inset ${cls}`}
    >
      {value}
    </span>
  );
}

export function StatusChip({
  value,
}: {
  value: string | null | undefined;
}): JSX.Element {
  const v = value ?? "Not Started";
  const key = v.trim().toLowerCase();
  const cls = STATUS_STYLES[key] ?? DEFAULT_STYLE;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ring-1 ring-inset ${cls}`}
    >
      {v}
    </span>
  );
}
