import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/overview");

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-xl border border-border bg-panel p-8">
        <h1 className="text-2xl font-semibold tracking-tight">DSA Tracker</h1>
        <p className="mt-2 text-sm text-muted">
          Personal revision tracker + email reminders.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/overview" });
          }}
          className="mt-6"
        >
          <button
            type="submit"
            className="w-full rounded-md bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-zinc-200"
          >
            Continue with Google
          </button>
        </form>
        <p className="mt-4 text-xs text-muted">
          Sign-in restricted to a single allow-listed Google account.
        </p>
      </div>
    </main>
  );
}
