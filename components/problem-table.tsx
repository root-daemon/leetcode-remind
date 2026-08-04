"use client";

import { useMemo, useState, useTransition } from "react";
import type { Problem } from "@/db/schema";
import { leetcodeUrl } from "@/lib/leetcode/url";
import { DifficultyChip } from "@/components/chips";
import {
  StatusDropdown,
  STATUSES,
  type Status,
} from "@/components/status-dropdown";

export type IndexMode = "global" | "topic";

type ManualRating = "again" | "hard" | "good";

function canRevise(status: string) {
  const value = status.toLowerCase();
  return value === "done" || value === "revisit";
}

function formatDueDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function ProblemTable({
  rows,
  indexMode = "global",
}: {
  rows: Problem[];
  /**
   * "global" — show a stable 1..N rank based on the order `rows` are passed in
   *   (use when displaying a flat list across all topics; pass rows sorted by
   *   sheetRowIndex).
   * "topic" — show the per-topic `problem_number` (use on a topic-scoped view).
   */
  indexMode?: IndexMode;
}) {
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState("");
  const [diff, setDiff] = useState("");
  const [editing, setEditing] = useState<Problem | null>(null);
  const [data, setData] = useState(rows);
  const [revisingId, setRevisingId] = useState<number | null>(null);
  const [reviseFeedback, setReviseFeedback] = useState<
    Record<number, string>
  >({});
  const [reviseError, setReviseError] = useState<Record<number, string>>({});
  const [pending, startTransition] = useTransition();

  // Stable global rank assigned once per id from the initial ordering.
  const globalRank = useMemo(() => {
    const m = new Map<number, number>();
    rows.forEach((r, i) => m.set(r.id, i + 1));
    return m;
  }, [rows]);

  const topics = useMemo(
    () => [...new Set(data.map((r) => r.topic).filter(Boolean))] as string[],
    [data],
  );
  const diffs = useMemo(
    () =>
      [...new Set(data.map((r) => r.difficulty).filter(Boolean))] as string[],
    [data],
  );

  const filtered = data.filter((r) => {
    if (search && !r.question.toLowerCase().includes(search.toLowerCase()))
      return false;
    if (topic && r.topic !== topic) return false;
    if (status && r.status !== status) return false;
    if (diff && r.difficulty !== diff) return false;
    return true;
  });

  function updateLocal(id: number, patch: Partial<Problem>) {
    setData((cur) => cur.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setEditing((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
  }

  function revise(problemId: number, rating: ManualRating) {
    setReviseError((cur) => {
      const next = { ...cur };
      delete next[problemId];
      return next;
    });
    startTransition(async () => {
      try {
        const res = await fetch(`/api/problems/${problemId}/revise`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ rating }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            body.error === "not_revisable"
              ? "Mark Done or Revisit first"
              : (body.error ?? `HTTP ${res.status}`),
          );
        }
        updateLocal(problemId, {
          tries: body.tries,
          status: body.status,
        });
        setReviseFeedback((cur) => ({
          ...cur,
          [problemId]: `Next review ${formatDueDate(body.nextDueDate)}`,
        }));
        setRevisingId(null);
      } catch (cause) {
        setReviseError((cur) => ({
          ...cur,
          [problemId]:
            cause instanceof Error ? cause.message : "Could not log revise",
        }));
      }
    });
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search…"
          className="w-full rounded-xl border border-border bg-panel px-3 py-2 text-sm sm:w-64"
        />
        <Select value={topic} onChange={setTopic} options={topics} placeholder="All topics" />
        <Select value={status} onChange={setStatus} options={[...STATUSES]} placeholder="Any status" />
        <Select value={diff} onChange={setDiff} options={diffs} placeholder="Any difficulty" />
        <div className="ml-auto self-center text-xs text-muted">
          {filtered.length} of {data.length}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-panel/80 shadow-[0_0_0_1px_rgba(45,212,191,0.03)]">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-white/[0.02] text-left font-mono text-[11px] uppercase tracking-wide text-muted">
            <tr>
              <Th className="w-12 text-right">#</Th>
              <Th>Question</Th>
              <Th className="w-44">Topic</Th>
              <Th className="w-20">Diff</Th>
              <Th className="w-36">Status</Th>
              <Th className="w-14">Tries</Th>
              <Th className="w-40">Revise</Th>
              <Th className="w-14"></Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const num =
                indexMode === "global"
                  ? globalRank.get(p.id) ?? null
                  : p.problemNumber;
              const open = revisingId === p.id;
              return (
                <tr
                  key={p.id}
                  className="border-t border-border hover:bg-white/[0.02]"
                >
                  <Td className="text-right font-mono text-xs text-muted">
                    {num ?? "·"}
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate max-w-[36rem]">
                        {p.question}
                      </span>
                      {leetcodeUrl(p.leetcodeSlug) && (
                        <a
                          href={leetcodeUrl(p.leetcodeSlug)!}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] font-mono text-info hover:underline shrink-0"
                        >
                          LC#{p.leetcodeId}
                        </a>
                      )}
                    </div>
                  </Td>
                  <Td className="text-muted text-xs truncate">{p.topic}</Td>
                  <Td>
                    <DifficultyChip value={p.difficulty} />
                  </Td>
                  <Td>
                    <StatusDropdown
                      id={p.id}
                      value={p.status as Status}
                      onUpdate={(s) => updateLocal(p.id, { status: s })}
                    />
                  </Td>
                  <Td className="text-muted text-xs">{p.tries}</Td>
                  <Td>
                    {canRevise(p.status) ? (
                      <div className="space-y-1">
                        {open ? (
                          <div className="flex flex-wrap gap-1">
                            {(["again", "hard", "good"] as const).map(
                              (rating) => (
                                <button
                                  key={rating}
                                  type="button"
                                  disabled={pending}
                                  onClick={() => revise(p.id, rating)}
                                  className="rounded-md border border-border px-2 py-1 text-[11px] capitalize text-zinc-200 hover:border-zinc-500 disabled:opacity-40"
                                >
                                  {rating}
                                </button>
                              ),
                            )}
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => setRevisingId(null)}
                              className="rounded-md px-1.5 py-1 text-[11px] text-muted hover:text-zinc-200"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => {
                              setRevisingId(p.id);
                              setReviseError((cur) => {
                                const next = { ...cur };
                                delete next[p.id];
                                return next;
                              });
                            }}
                            className="rounded-md border border-border px-2 py-1 text-[11px] text-zinc-200 hover:border-accent/50 hover:text-accent disabled:opacity-40"
                          >
                            Revise
                          </button>
                        )}
                        {reviseFeedback[p.id] && (
                          <div className="text-[10px] text-accent">
                            {reviseFeedback[p.id]}
                          </div>
                        )}
                        {reviseError[p.id] && (
                          <div className="text-[10px] text-danger">
                            {reviseError[p.id]}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted">—</span>
                    )}
                  </Td>
                  <Td>
                    <button
                      onClick={() => setEditing(p)}
                      className="text-xs text-muted hover:text-zinc-200"
                    >
                      Notes
                    </button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <NotePanel
          problem={editing}
          onClose={() => setEditing(null)}
          onUpdated={(patch) => updateLocal(editing.id, patch)}
        />
      )}
    </div>
  );
}

function Th({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return <th className={`px-3 py-2 font-medium ${className}`}>{children}</th>;
}
function Td({
  children,
  className = "",
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-3 py-2 ${className}`}>{children}</td>;
}

function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-xl border border-border bg-panel px-2 py-2 text-sm"
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function NotePanel({
  problem,
  onClose,
  onUpdated,
}: {
  problem: Problem;
  onClose: () => void;
  onUpdated: (patch: Partial<Problem>) => void;
}) {
  const [notes, setNotes] = useState(problem.notes ?? "");
  const [tries, setTries] = useState(problem.tries);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch(`/api/problems/${problem.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ notes, tries }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? `HTTP ${res.status}`);
      return;
    }
    onUpdated({ notes, tries });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
      <div className="w-full sm:max-w-md bg-panel border-l border-border h-full p-4 sm:p-6 overflow-y-auto">
        <div className="flex justify-between items-start gap-4 mb-4">
          <div>
            <h3 className="font-semibold">{problem.question}</h3>
            <p className="text-xs text-muted mt-1">
              {problem.topic} · {problem.difficulty}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-muted hover:text-zinc-200 text-sm"
          >
            ✕
          </button>
        </div>
        <label className="text-xs text-muted">Tries</label>
        <input
          type="number"
          min={0}
          value={tries}
          onChange={(e) => setTries(Number(e.target.value))}
          className="bg-bg border border-border rounded-md px-2 py-1.5 text-sm w-24 mt-1 block"
        />
        <label className="text-xs text-muted mt-4 block">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={10}
          className="bg-bg border border-border rounded-md p-2 text-sm w-full mt-1 font-mono"
        />
        {error && <p className="text-xs text-danger mt-2">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="px-3 py-1.5 text-sm rounded-md bg-white text-black disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
