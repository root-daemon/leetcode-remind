"use client";

import { useMemo, useState, useTransition } from "react";
import type { Problem } from "@/db/schema";
import { leetcodeUrl } from "@/lib/leetcode/url";

const STATUSES = ["Not Started", "In Progress", "Revisit", "Done"] as const;
type Status = (typeof STATUSES)[number];

const STATUS_COLOR: Record<Status, string> = {
  Done: "text-accent",
  "In Progress": "text-info",
  Revisit: "text-warn",
  "Not Started": "text-muted",
};

export function ProblemTable({ rows }: { rows: Problem[] }) {
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState("");
  const [diff, setDiff] = useState("");
  const [editing, setEditing] = useState<Problem | null>(null);
  const [data, setData] = useState(rows);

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

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search…"
          className="bg-panel border border-border rounded-md px-3 py-1.5 text-sm w-64"
        />
        <Select value={topic} onChange={setTopic} options={topics} placeholder="All topics" />
        <Select value={status} onChange={setStatus} options={[...STATUSES]} placeholder="Any status" />
        <Select value={diff} onChange={setDiff} options={diffs} placeholder="Any difficulty" />
      </div>

      <div className="rounded-xl border border-border bg-panel overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-white/[0.02] text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <Th>#</Th>
              <Th>Question</Th>
              <Th>Topic</Th>
              <Th>Diff</Th>
              <Th>Status</Th>
              <Th>Tries</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr
                key={p.id}
                className="border-t border-border hover:bg-white/[0.02]"
              >
                <Td>{p.problemNumber}</Td>
                <Td>
                  <div className="flex items-center gap-2">
                    <span className="truncate max-w-[36rem]">{p.question}</span>
                    {leetcodeUrl(p.leetcodeSlug) && (
                      <a
                        href={leetcodeUrl(p.leetcodeSlug)!}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-info hover:underline"
                      >
                        LC
                      </a>
                    )}
                  </div>
                </Td>
                <Td className="text-muted">{p.topic}</Td>
                <Td>{p.difficulty}</Td>
                <Td>
                  <StatusDropdown
                    id={p.id}
                    value={p.status as Status}
                    onUpdate={(s) => updateLocal(p.id, { status: s })}
                  />
                </Td>
                <Td className="text-muted">{p.tries}</Td>
                <Td>
                  <button
                    onClick={() => setEditing(p)}
                    className="text-xs text-muted hover:text-zinc-200"
                  >
                    Notes
                  </button>
                </Td>
              </tr>
            ))}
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

function Th({ children }: { children?: React.ReactNode }) {
  return <th className="px-3 py-2 font-medium">{children}</th>;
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
      className="bg-panel border border-border rounded-md px-2 py-1.5 text-sm"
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

function StatusDropdown({
  id,
  value,
  onUpdate,
}: {
  id: number;
  value: Status;
  onUpdate: (s: Status) => void;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Status;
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
              return;
            }
            onUpdate(next);
          });
        }}
        className={`bg-transparent border border-border rounded-md px-2 py-1 text-xs ${STATUS_COLOR[value]}`}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s} className="bg-panel text-zinc-100">
            {s}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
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
      <div className="w-full max-w-md bg-panel border-l border-border h-full p-6 overflow-y-auto">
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
        {error && (
          <p className="text-xs text-danger mt-2">{error}</p>
        )}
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
