"use client";

import { MovingBorderButton } from "@/components/ui/spotlight";
import { BackgroundBeams } from "@/components/ui/background-beams";
import { Spotlight } from "@/components/ui/spotlight";
import { TextGenerateEffect } from "@/components/ui/aceternity";
import { GradientText, Magnet } from "@/components/ui/react-bits";

export function LoginClient({
  signInAction,
}: {
  signInAction: () => Promise<void>;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <BackgroundBeams className="hidden sm:block" />
      <Spotlight
        className="-top-40 left-0 md:-top-20 md:left-60"
        fill="#2dd4bf"
      />

      <div className="relative z-10 w-full max-w-lg">
        <div className="mb-8 text-center">
          <div className="text-xs font-medium uppercase tracking-[0.22em] text-accent">
            Personal revision
          </div>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            <GradientText>DSA Tracker</GradientText>
          </h1>
          <div className="mx-auto mt-4 max-w-md text-base text-muted">
            <TextGenerateEffect
              words="Daily routes, spaced revision, and reminders — kept on one trail."
              className="text-center text-base font-normal text-muted [&_span]:text-muted"
              duration={0.35}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-panel/70 p-8 shadow-[0_0_60px_-20px_rgba(45,212,191,0.35)] backdrop-blur-xl">
          <form action={signInAction} className="flex justify-center">
            <Magnet>
              <MovingBorderButton
                type="submit"
                containerClassName="h-12 w-full min-w-[240px]"
                className="bg-zinc-50 text-zinc-950 hover:bg-white"
                borderClassName="bg-[radial-gradient(#2dd4bf_40%,transparent_60%)]"
                duration={2500}
              >
                Continue with Google
              </MovingBorderButton>
            </Magnet>
          </form>
          <p className="mt-5 text-center text-xs text-muted">
            Sign-in restricted to a single allow-listed Google account.
          </p>
        </div>
      </div>
    </main>
  );
}
