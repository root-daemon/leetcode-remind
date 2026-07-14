import Link from "next/link";
import { auth } from "@/lib/auth";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { getRoadmap } from "@/lib/problems/roadmap";
import { RoadmapTrail } from "@/components/roadmap-trail";

export const dynamic = "force-dynamic";

export default async function RoadmapPage() {
  const session = await auth();
  if (!session?.user) return null;
  const active = await getActiveSheetForUser(session.user.id);
  if (!active) return <p className="text-sm text-muted">Link a sheet in <Link href="/settings" className="text-sky-300">Settings</Link>.</p>;
  const sections = await getRoadmap(active.id);
  return <RoadmapTrail sections={JSON.parse(JSON.stringify(sections))} />;
}
