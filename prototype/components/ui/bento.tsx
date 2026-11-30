"use client";
// Shared bento pieces (hazy gradient tiles, caption labels, big numbers, tick
// bars), used by Insights and Posts. Visual language adapted from Finance Bento.
import * as React from "react";
import { cn } from "@/lib/utils";

export const GRAD = {
  lavender: "linear-gradient(160deg,#f3efff 0%,#e4dcfb 45%,#efe9ff 100%)",
  rose: "linear-gradient(160deg,#fff1f6 0%,#f7dbe6 50%,#fbe9f0 100%)",
  mist: "linear-gradient(160deg,#eef5fc 0%,#dce9f6 50%,#ecf3fb 100%)",
  peach: "linear-gradient(160deg,#fff4ec 0%,#f8e0cf 50%,#fcefe5 100%)",
  sage: "linear-gradient(160deg,#eff8f2 0%,#dcefe3 50%,#edf7f0 100%)",
  glass: "rgba(255,255,255,.72)",
  violet: "linear-gradient(150deg,#8475c4 0%,#6e5fa8 55%,#5d4f94 100%)",
};

export const tileClass =
  "relative overflow-hidden rounded-[24px] border border-white/80 p-5 shadow-[0_1px_2px_rgb(46_42_61/0.04),0_12px_32px_-16px_rgb(110_95_168/0.28)] backdrop-blur";

export function Tile({ bg, className, children, label, as: As = "section", ...rest }:
  { bg: string; className?: string; children: React.ReactNode; label?: string; as?: React.ElementType } & Record<string, unknown>) {
  return (
    <As aria-label={label} className={cn(tileClass, className)} style={{ background: bg }} {...rest}>
      {/* soft haze glow */}
      <div aria-hidden className="pointer-events-none absolute -bottom-16 left-1/4 h-40 w-1/2 rounded-full bg-white/60 blur-3xl" />
      <div className="relative h-full">{children}</div>
    </As>
  );
}

export const Cap = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6b6680]", className)}>{children}</div>
);

export const Big = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("text-[40px] leading-none font-extralight tracking-tight tabular-nums", className)}>{children}</div>
);

/** A row of tick marks filled up to `fraction`. */
export function Ticks({ fraction, n = 36, color = "#6e5fa8", label, className }: { fraction: number; n?: number; color?: string; label: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${n * 6} 20`} className={cn("h-5 w-full", className)} preserveAspectRatio="none" role="img" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={i * 6 + 2} x2={i * 6 + 2} y1={i % 6 === 0 ? 1 : 7} y2={19} strokeWidth={1.8} strokeLinecap="round"
          stroke={i / (n - 1) <= fraction && fraction > 0 ? color : "rgb(46 42 61 / .18)"} />
      ))}
    </svg>
  );
}
