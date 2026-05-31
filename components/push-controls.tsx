"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOS reports as Mac but is touch-capable
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function PushControls({ initialEnabled }: { initialEnabled: boolean }) {
  const [mounted, setMounted] = useState(false);
  const [supported, setSupported] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [subscribed, setSubscribed] = useState(initialEnabled);
  const [installEvt, setInstallEvt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    setSupported(
      "serviceWorker" in navigator && "PushManager" in window,
    );
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      // iOS Safari home-screen flag
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setStandalone(!!isStandalone);

    // Reconcile UI with this DEVICE's actual subscription. `pushEnabled` from
    // the DB is per-user (could be on because another device subscribed), so we
    // must check the local registration. Use getRegistration (resolves
    // immediately, even to undefined) — NOT serviceWorker.ready, which never
    // resolves on a device that has never registered the SW.
    navigator.serviceWorker
      ?.getRegistration("/sw.js")
      .then((reg) => (reg ? reg.pushManager.getSubscription() : null))
      .then((sub) => setSubscribed(!!sub))
      .catch(() => {});

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installEvt) return;
    await installEvt.prompt();
    const { outcome } = await installEvt.userChoice;
    if (outcome === "accepted") setInstallEvt(null);
  }

  async function enable() {
    setBusy(true);
    setInfo(null);
    setError(null);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set");

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError("Notification permission was not granted.");
        return;
      }

      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        }));

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Failed to save subscription");
        return;
      }
      setSubscribed(true);
      setInfo("Browser notifications enabled on this device.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setInfo(null);
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setInfo("Browser notifications disabled on this device.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setInfo(null);
    setError(null);
    const res = await fetch("/api/push/test", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.error) {
      setError(body.error ?? "Failed to send test");
      return;
    }
    setInfo(`Test push sent to ${body.sent} device(s).`);
  }

  // Avoid hydration mismatch — render nothing until client-side checks run.
  if (!mounted) return null;

  return (
    <fieldset className="mt-5 border-t border-border pt-4">
      <legend className="text-xs text-muted">Browser notifications</legend>

      {/* Install app */}
      {!standalone && (
        <div className="mt-2 text-sm">
          {installEvt ? (
            <button
              type="button"
              onClick={install}
              className="px-3 py-1.5 text-sm rounded-md bg-white text-black"
            >
              Install app
            </button>
          ) : isIos() ? (
            <p className="text-xs text-muted">
              On iPhone/iPad: tap the <span className="text-zinc-200">Share</span>{" "}
              icon → <span className="text-zinc-200">Add to Home Screen</span>,
              then open the installed app to enable notifications.
            </p>
          ) : null}
        </div>
      )}

      {/* Push enable/disable */}
      <div className="mt-3 text-sm">
        {!supported ? (
          <p className="text-xs text-warn">
            This browser doesn&apos;t support push notifications.
          </p>
        ) : isIos() && !standalone ? (
          <p className="text-xs text-muted">
            Install the app to your Home Screen first (above) to enable push on
            iOS.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {subscribed ? (
              <>
                <span className="text-xs text-accent">Enabled on this device</span>
                <button
                  type="button"
                  onClick={disable}
                  disabled={busy}
                  className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5 disabled:opacity-50"
                >
                  Disable
                </button>
                <button
                  type="button"
                  onClick={sendTest}
                  disabled={busy}
                  className="px-3 py-1.5 text-sm rounded-md border border-border hover:bg-white/5 disabled:opacity-50"
                >
                  Send test notification
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={enable}
                disabled={busy}
                className="px-3 py-1.5 text-sm rounded-md bg-white text-black disabled:opacity-50"
              >
                {busy ? "Enabling…" : "Enable browser notifications"}
              </button>
            )}
          </div>
        )}
      </div>

      {info && <p className="text-xs text-accent mt-2">{info}</p>}
      {error && <p className="text-xs text-danger mt-2">{error}</p>}
    </fieldset>
  );
}
