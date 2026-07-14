"use client";

import dynamic from "next/dynamic";
import { Component, type ErrorInfo, type ReactNode } from "react";

const CompanionScene = dynamic(() => import("./companion-scene"), {
  ssr: false,
  loading: () => (
    <div className="h-56 rounded-xl bg-gradient-to-b from-emerald-950/30 to-amber-950/20 animate-pulse" />
  ),
});

export function CompanionSceneLoader(props: {
  coat: "cream" | "black-tan" | "charcoal";
  mood: string;
  celebrate?: number;
}) {
  return <SceneBoundary><CompanionScene {...props} /></SceneBoundary>;
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_error: Error, _info: ErrorInfo) {}
  render() {
    if (this.state.failed) return <div className="grid h-56 place-items-center rounded-xl bg-gradient-to-b from-emerald-950/30 to-amber-950/20 text-6xl" aria-label="Companion resting">🐕</div>;
    return this.props.children;
  }
}
