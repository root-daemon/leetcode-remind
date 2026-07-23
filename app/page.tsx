import { redirect } from "next/navigation";
import { auth, signIn } from "@/lib/auth";
import { LoginClient } from "@/components/login-client";

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/today");

  async function signInAction() {
    "use server";
    await signIn("google", { redirectTo: "/today" });
  }

  return <LoginClient signInAction={signInAction} />;
}
