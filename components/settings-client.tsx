"use client";

import { useState } from "react";
import type {
  NotificationSettings,
  SheetSource,
} from "@/db/schema";
import { PushControls } from "@/components/push-controls";

type SyncStateLite = {
  lastSheetPullAt: Date | null;
  lastError: string | null;
  rowCount: number;
} | null;

export function SettingsClient({
  initialSheet,
  initialNotifications,
  user,
}: {
  initialSheet: {
    active: SheetSource | null;
    history: SheetSource[];
    sync: SyncStateLite;
    serviceAccountEmail: string | null;
  };
  initialNotifications: NotificationSettings;
  user: { email: string; name: string };
}) {
  return (
    <div className="space-y-6">
      <Account user={user} />
      <SheetSourceCard initial={initialSheet} />
      <NotificationCard initial={initialNotifications} />
    </div>
  );
}

function Account({ user }: { user: { email: string; name: string } }) {
  return (
    <Card title="Account" id="account">
      <p className="text-sm">
        <span className="text-muted">Signed in as</span>{" "}
        <span className="text-zinc-100">{user.name || user.email}</span>
      </p>
      <p className="text-xs text-muted mt-1">{user.email}</p>
    </Card>
  );
}

function SheetSourceCard({
  initial,
}: {
  initial: {
    active: SheetSource | null;
    history: SheetSource[];
    sync: SyncStateLite;
    serviceAccountEmail: string | null;
  };
}) {
  const [active, setActive] = useState(initial.active);
  const [history, setHistory] = useState(initial.history);
  const [sync, setSync] = useState(initial.sync);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<"idle" | "swap" | "sync">("idle");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function swap() {
    setBusy("swap");
    setError(null);
    setInfo(null);
    const res = await fetch("/api/sheet-source", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy("idle");
    if (!res.ok || !body.ok) {
      const headerDiff = body.headerDiff?.length
        ? ` (${body.headerDiff.join("; ")})`
        : "";
      setError(`${body.message ?? body.error ?? "Failed"}${headerDiff}`);
      return;
    }
    setInfo(`Swapped to "${body.sheetTitle}" · ${body.rowCount} rows`);
    setInput("");
    // Reload to get fresh server-side state
    if (typeof window !== "undefined") window.location.reload();
  }

  async function syncNow() {
    setBusy("sync");
    setError(null);
    setInfo(null);
    const res = await fetch("/api/sheet-source", { method: "PUT" });
    const body = await res.json().catch(() => ({}));
    setBusy("idle");
    if (!res.ok || !body.ok) {
      setError(body.error ?? "Sync failed");
      return;
    }
    setInfo(
      `Sync complete · ${body.rowCount ?? 0} rows · ${body.changed ? "updated" : "no change"}`,
    );
    if (typeof window !== "undefined") window.location.reload();
  }

  function copyEmail() {
    if (!initial.serviceAccountEmail) return;
    navigator.clipboard.writeText(initial.serviceAccountEmail);
    setInfo("Service account email copied.");
  }

  return (
    <Card title="Sheet source" id="sheet-source">
      {initial.serviceAccountEmail ? (
        <div className="text-xs text-muted mb-3">
          Share your sheet (as <span className="text-zinc-300">Editor</span>) with{" "}
          <code className="text-zinc-200">{initial.serviceAccountEmail}</code>{" "}
          <button onClick={copyEmail} className="text-info hover:underline ml-1">
            copy
          </button>
        </div>
      ) : (
        <div className="text-xs text-warn mb-3">
          GOOGLE_SERVICE_ACCOUNT_EMAIL is not set in env.
        </div>
      )}

      {active ? (
        <div className="text-sm">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline gap-2">
            <div>
              <div className="font-medium">{active.sheetTitle ?? "Untitled"}</div>
              <a
                href={`https://docs.google.com/spreadsheets/d/${active.sheetId}/edit`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-info hover:underline"
              >
                Open in Google Sheets
              </a>
            </div>
            <button
              onClick={syncNow}
              disabled={busy !== "idle"}
              className="px-3 py-1.5 text-xs rounded-md bg-white text-black disabled:opacity-50"
            >
              {busy === "sync" ? "Syncing…" : "Sync now"}
            </button>
          </div>
          <div className="text-xs text-muted mt-2">
            Tab: <span className="text-zinc-300">{active.trackerTabName}</span>{" "}
            · {sync?.rowCount ?? 0} rows · last sync{" "}
            {sync?.lastSheetPullAt
              ? new Date(sync.lastSheetPullAt).toLocaleString()
              : "—"}
          </div>
          {sync?.lastError && (
            <div className="text-xs text-danger mt-2">
              Last error: {sync.lastError}
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">No sheet linked yet.</p>
      )}

      <div className="mt-4">
        <label className="text-xs text-muted">Paste a Google Sheet URL or ID</label>
        <div className="flex flex-col sm:flex-row gap-2 mt-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/…"
            className="flex-1 bg-bg border border-border rounded-md px-3 py-1.5 text-sm"
          />
          <button
            onClick={swap}
            disabled={!input || busy !== "idle"}
            className="px-3 py-1.5 text-sm rounded-md bg-white text-black disabled:opacity-50"
          >
            {busy === "swap" ? "Swapping…" : "Swap"}
          </button>
        </div>
        {error && <p className="text-xs text-danger mt-2">{error}</p>}
        {info && <p className="text-xs text-accent mt-2">{info}</p>}
      </div>

      {history.length > 1 && (
        <details className="mt-5 text-xs">
          <summary className="text-muted cursor-pointer">
            Past sources ({history.length - 1})
          </summary>
          <ul className="mt-2 space-y-1">
            {history
              .filter((s) => !s.isActive)
              .map((s) => (
                <li key={s.id} className="text-muted">
                  {s.sheetTitle ?? s.sheetId} —{" "}
                  {new Date(s.addedAt).toLocaleDateString()}
                </li>
              ))}
          </ul>
        </details>
      )}
    </Card>
  );
}

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

const MAX_SEND_TIMES = 6;

function NotificationCard({ initial }: { initial: NotificationSettings }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [sendTimes, setSendTimes] = useState<string[]>(
    initial.sendTimes?.length ? initial.sendTimes : ["08:00"],
  );
  const [timezone, setTimezone] = useState(initial.timezone);
  const [blocks, setBlocks] = useState(initial.includeBlocks);
  const [saving, setSaving] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function updateTime(i: number, value: string) {
    setSendTimes((prev) => prev.map((t, idx) => (idx === i ? value : t)));
  }
  function addTime() {
    setSendTimes((prev) =>
      prev.length >= MAX_SEND_TIMES ? prev : [...prev, "12:00"],
    );
  }
  function removeTime(i: number) {
    setSendTimes((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== i),
    );
  }

  async function save() {
    setInfo(null);
    setError(null);
    // A time input can be cleared to "". Reject before hitting the server so the
    // user sees a clear message instead of a raw validation error.
    if (sendTimes.some((t) => !/^\d{2}:\d{2}$/.test(t))) {
      setError("Every reminder needs a valid time.");
      return;
    }
    setSaving(true);
    // De-duplicate and sort so the saved set is canonical and predictable.
    const times = Array.from(new Set(sendTimes)).sort();
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        enabled,
        sendTimes: times,
        timezone,
        includeBlocks: blocks,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(body.error ?? "Failed to save");
      return;
    }
    const sch = body.schedule;
    if (!sch?.ok) {
      setError(
        `Saved, but schedule failed: ${sch?.error ?? "unknown"}. Check QSTASH_* env vars and APP_URL.`,
      );
      return;
    }
    const count = sch.scheduleIds?.length ?? 0;
    setInfo(
      count
        ? `Saved. ${count} reminder${count === 1 ? "" : "s"} scheduled · ${times.join(", ")}`
        : "Saved. Reminders disabled.",
    );
  }

  async function preview() {
    window.open("/api/email/preview", "_blank");
  }
  async function provisionInfra() {
    setInfo(null);
    setError(null);
    const res = await fetch("/api/cron/provision", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.ok) {
      setError(body.error ?? "Provisioning failed");
      return;
    }
    setInfo(
      `Provisioned: sync ${body.sync?.existing ? "(existing)" : body.sync?.scheduleId} · leetcode ${body.leetcode?.existing ? "(existing)" : body.leetcode?.scheduleId}`,
    );
  }
  async function sendTestNow() {
    setInfo(null);
    setError(null);
    const res = await fetch("/api/email/preview?send=1");
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.error) {
      setError(body.error ?? "Send failed");
      return;
    }
    setInfo(`Test email sent — ${body.subject}`);
  }

  function toggle<K extends keyof typeof blocks>(k: K) {
    setBlocks({ ...blocks, [k]: !blocks[k] });
  }

  return (
    <Card title="Daily email reminder" id="reminder">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Enabled
      </label>
      <div className="mt-3 flex flex-wrap gap-6 text-sm">
        <div>
          <label className="text-xs text-muted block">Send times</label>
          <div className="mt-1 space-y-2">
            {sendTimes.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="time"
                  value={t}
                  onChange={(e) => updateTime(i, e.target.value)}
                  className="bg-bg border border-border rounded-md px-2 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => removeTime(i)}
                  disabled={sendTimes.length <= 1}
                  aria-label="Remove reminder time"
                  className="h-8 w-8 rounded-md border border-border text-muted hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addTime}
            disabled={sendTimes.length >= MAX_SEND_TIMES}
            className="mt-2 text-xs text-info hover:underline disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed"
          >
            + Add reminder time
          </button>
          {sendTimes.length >= MAX_SEND_TIMES && (
            <p className="text-xs text-muted mt-1">
              Maximum {MAX_SEND_TIMES} reminders per day.
            </p>
          )}
        </div>
        <div>
          <label className="text-xs text-muted block">Timezone</label>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="bg-bg border border-border rounded-md px-2 py-1.5 mt-1"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="mt-4">
        <legend className="text-xs text-muted">Include blocks</legend>
        <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
          {(
            [
              ["overall", "Overall stats"],
              ["perTopic", "Per-topic progress"],
              ["revisit", "Revisit list"],
              ["nextUp", "Next up"],
              ["streak", "Streak"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={blocks[k]}
                onChange={() => toggle(k)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <PushControls initialEnabled={initial.pushEnabled} />

      <div className="mt-4 flex flex-wrap gap-2">

        <button
          onClick={save}
          disabled={saving}
          className="px-3 py-1.5 text-sm rounded-md bg-white text-black disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          onClick={preview}
          className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5"
        >
          Preview email
        </button>
        <button
          onClick={sendTestNow}
          className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5"
        >
          Send test now
        </button>
        <button
          onClick={provisionInfra}
          className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5"
          title="Create the 15-min sync and weekly LeetCode-index QStash schedules"
        >
          Provision cron schedules
        </button>
      </div>
      {info && <p className="text-xs text-accent mt-3">{info}</p>}
      {error && <p className="text-xs text-danger mt-3">{error}</p>}
    </Card>
  );
}

function Card({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="group relative scroll-mt-20 rounded-2xl border border-border bg-panel/80 p-4 shadow-[0_0_0_1px_rgba(45,212,191,0.03)] sm:p-5"
    >
      <h2 className="mb-4 text-sm font-medium tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
