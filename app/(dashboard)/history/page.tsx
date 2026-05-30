import { auth } from "@/lib/auth";
import { db } from "@/db";
import { notificationLog } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const session = await auth();
  if (!session?.user) return null;
  const rows = await db
    .select({
      id: notificationLog.id,
      sentAt: notificationLog.sentAt,
      recipient: notificationLog.recipient,
      subject: notificationLog.subject,
      error: notificationLog.error,
    })
    .from(notificationLog)
    .where(eq(notificationLog.userId, session.user.id))
    .orderBy(desc(notificationLog.sentAt))
    .limit(30);

  return (
    <div className="max-w-4xl">
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight mb-5">
        Email history
      </h1>
      <div className="rounded-xl border border-border bg-panel overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-white/[0.02] text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Sent</th>
              <th className="px-3 py-2 font-medium">Subject</th>
              <th className="px-3 py-2 font-medium">To</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td className="px-3 py-4 text-muted" colSpan={5}>
                  No emails sent yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-3 py-2 whitespace-nowrap">
                  {new Date(r.sentAt).toLocaleString()}
                </td>
                <td className="px-3 py-2">{r.subject}</td>
                <td className="px-3 py-2 text-muted">{r.recipient}</td>
                <td className="px-3 py-2">
                  {r.error ? (
                    <span className="text-danger">error</span>
                  ) : (
                    <span className="text-accent">sent</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <a
                    href={`/api/email/preview?id=${r.id}`}
                    target="_blank"
                    className="text-xs text-info hover:underline"
                  >
                    preview
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
