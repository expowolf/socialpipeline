"use client";
// Shared bento pieces (hazy gradient tiles, caption labels, big numbers, tick
// bars), used by Insights and Posts. Visual language adapted from Finance Bento.
import * as React from "react";
import { cn } from "@/lib/utils";

export const GRAD = {
  lavender: "linear-gradient(160deg,#eef0f3 0%,#dfe3ea 45%,#eceef2 100%)", // slate #4E5166 tint
  rose: "linear-gradient(160deg,#f6f2ee 0%,#e9e1d8 50%,#f3eee8 100%)", // taupe #B5AA9D tint
  mist: "linear-gradient(160deg,#eef2f5 0%,#dde5eb 50%,#edf1f4 100%)", // blue-gray #7C90A0 tint
  peach: "linear-gradient(160deg,#f5f3ef 0%,#e8e5dc 50%,#f3f1ec 100%)", // sage-gray #B9B7A7 tint
  sage: "linear-gradient(160deg,#f2f2ef 0%,#e4e4de 50%,#f0f0ec 100%)", // gray #747274 tint
  glass: "rgba(255,255,255,.74)",
  violet: "linear-gradient(150deg,#626780 0%,#4e5166 55%,#3f4152 100%)",
};

export const tileClass =
  "relative overflow-hidden rounded-[24px] border border-white/80 p-5 shadow-[0_1px_2px_rgb(47_49_64/0.04),0_12px_32px_-16px_rgb(78_81_102/0.28)] backdrop-blur";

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
  <div className={cn("text-[11px] font-semibold uppercase tracking-[0.08em] text-[#646268]", className)}>{children}</div>
);

export const Big = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("text-[40px] leading-none font-extralight tracking-tight tabular-nums", className)}>{children}</div>
);

/** A row of tick marks filled up to `fraction`. */
export function Ticks({ fraction, n = 36, color = "#4e5166", label, className }: { fraction: number; n?: number; color?: string; label: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${n * 6} 20`} className={cn("h-5 w-full", className)} preserveAspectRatio="none" role="img" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={i * 6 + 2} x2={i * 6 + 2} y1={i % 6 === 0 ? 1 : 7} y2={19} strokeWidth={1.8} strokeLinecap="round"
          stroke={i / (n - 1) <= fraction && fraction > 0 ? color : "rgb(47 49 64 / .18)"} />
      ))}
    </svg>
  );
}
