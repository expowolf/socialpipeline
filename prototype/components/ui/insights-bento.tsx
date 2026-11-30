"use client";
/* Insights bento for SocialPipeline. Layout and visual language adapted from the
   "Finance Bento" component by vasnev.art (gradient tiles, half tick gauge, tick
   runways, capsule columns), rebuilt in typed React + SVG with posting data and
   the hazy palette. */
import * as React from "react";
import { Area, AreaChart, XAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { PlatformBadge } from "@/components/platform-badge";
import { WEEKLY_GOAL, postTime, summarize, timeAgo } from "@/lib/analytics";
import type { Post } from "@/lib/store";
import { cn } from "@/lib/utils";

const INK = "#2e2a3d";
const SERIES = { video: "#6e5fa8", photo: "#d48aa8", text: "#7fa6cf" };
const GRAD = {
  lavender: "linear-gradient(160deg,#f3efff 0%,#e4dcfb 45%,#efe9ff 100%)",
  rose: "linear-gradient(160deg,#fff1f6 0%,#f7dbe6 50%,#fbe9f0 100%)",
  mist: "linear-gradient(160deg,#eef5fc 0%,#dce9f6 50%,#ecf3fb 100%)",
  peach: "linear-gradient(160deg,#fff4ec 0%,#f8e0cf 50%,#fcefe5 100%)",
  sage: "linear-gradient(160deg,#eff8f2 0%,#dcefe3 50%,#edf7f0 100%)",
  glass: "rgba(255,255,255,.72)",
};
const PERIODS = { "4W": 4, "12W": 12, "26W": 26 } as const;
type Period = keyof typeof PERIODS;

function Tile({ bg, className, children, label }: { bg: string; className?: string; children: React.ReactNode; label: string }) {
  return (
    <section aria-label={label} className={cn("relative overflow-hidden rounded-[24px] border border-white/80 p-5 shadow-[0_1px_2px_rgb(46_42_61/0.04),0_12px_32px_-16px_rgb(110_95_168/0.28)] backdrop-blur", className)} style={{ background: bg }}>
      {/* soft haze glow, like the bento's blurred core */}
      <div aria-hidden className="pointer-events-none absolute -bottom-16 left-1/4 h-40 w-1/2 rounded-full bg-white/60 blur-3xl" />
      <div className="relative h-full">{children}</div>
    </section>
  );
}

const Cap = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6b6680]", className)}>{children}</div>
);
const Big = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn("text-[40px] leading-none font-extralight tracking-tight tabular-nums", className)}>{children}</div>
);

/** A row of tick marks, filled up to `fraction` (the bento's runway / goal ticks). */
function Ticks({ fraction, n = 36, color = "#6e5fa8", label }: { fraction: number; n?: number; color?: string; label: string }) {
  return (
    <svg viewBox={`0 0 ${n * 6} 20`} className="h-5 w-full" preserveAspectRatio="none" role="img" aria-label={label}>
      {Array.from({ length: n }, (_, i) => (
        <line key={i} x1={i * 6 + 2} x2={i * 6 + 2} y1={i % 6 === 0 ? 1 : 7} y2={19} strokeWidth={1.8} strokeLinecap="round"
          stroke={i / (n - 1) <= fraction && fraction > 0 ? color : "rgb(46 42 61 / .18)"} />
      ))}
    </svg>
  );
}

/** Half gauge of ticks, colored by each platform's share (the bento's allocation gauge). */
function Gauge({ parts }: { parts: { color: string; share: number }[] }) {
  const n = 56;
  let acc = 0;
  const bounds = parts.map((p) => (acc += p.share));
  return (
    <svg viewBox="-150 -150 300 160" className="mx-auto w-full max-w-[300px]" aria-hidden>
      {Array.from({ length: n + 1 }, (_, i) => {
        const f = i / n, a = Math.PI + f * Math.PI;
        const idx = bounds.findIndex((b) => f <= b + 1e-9);
        const r2 = i % 7 === 0 ? 108 : 116;
        return (
          <line key={i} x1={136 * Math.cos(a)} y1={136 * Math.sin(a)} x2={r2 * Math.cos(a)} y2={r2 * Math.sin(a)}
            stroke={idx >= 0 ? parts[idx].color : "rgb(46 42 61 / .15)"} strokeWidth={3.2} strokeLinecap="round" />
        );
      })}
    </svg>
  );
}

export function InsightsBento({ posts, className }: { posts: Post[]; className?: string }) {
  const [period, setPeriod] = React.useState<Period>("12W");
  const s = React.useMemo(() => summarize(posts), [posts]);
  const weeks = React.useMemo(() => s.weeks(PERIODS[period] * 2), [s, period]);
  const cur = weeks.slice(PERIODS[period]), prev = weeks.slice(0, PERIODS[period]);
  const pubNow = cur.reduce((a, w) => a + w.published, 0), pubPrev = prev.reduce((a, w) => a + w.published, 0);
  const delta = pubPrev ? (pubNow - pubPrev) / pubPrev : null;

  const used = s.platforms.filter((p) => p.posts > 0);
  const totalUses = used.reduce((a, p) => a + p.posts, 0);
  const top = used.slice(0, 4);
  const other = used.slice(4).reduce((a, p) => a + p.posts, 0);
  const gaugeParts = [...top.map((p) => ({ color: p.color, share: p.posts / (totalUses || 1) })), ...(other ? [{ color: "#a39cb6", share: other / totalUses }] : [])];

  const mediaTotal = s.media.video + s.media.photo + s.media.text;
  const maxCad = Math.max(1, ...s.cadence);
  const today = (new Date().getDay() + 6) % 7;
  const chartConfig = {
    video: { label: "Video", color: SERIES.video },
    photo: { label: "Photo", color: SERIES.photo },
    text: { label: "Text", color: SERIES.text },
  } satisfies ChartConfig;

  return (
    <div className={cn("grid grid-cols-12 gap-3.5 text-[#2e2a3d]", className)}>
      {/* Publishing stream (was: net worth) */}
      <Tile label="Publishing stream" bg={GRAD.lavender} className="col-span-12 min-h-[360px] xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-lg font-semibold tracking-tight">Publishing stream</div>
          <div className="flex rounded-xl border border-white/80 bg-white/50 p-0.5" role="group" aria-label="Period">
            {(Object.keys(PERIODS) as Period[]).map((k) => (
              <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)}
                className={cn("h-7 min-w-11 rounded-[10px] px-3 text-xs font-semibold text-[#6b6680] transition-colors", period === k && "bg-white text-[#2e2a3d] shadow-sm")}>
                {k}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <Big className="text-[56px]">{pubNow}</Big>
          <div className="pb-1.5">
            <div className="font-mono text-xs font-semibold text-[#5d4f94]">
              {delta === null ? "first period" : `${delta >= 0 ? "↑" : "↓"} ${Math.abs(delta * 100).toFixed(0)}%`}
            </div>
            <div className="text-xs text-[#6b6680]">posts published, last {PERIODS[period]} weeks</div>
          </div>
          <div className="ml-auto flex gap-4 pb-1.5 text-xs text-[#5e5873]">
            {(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: SERIES[k] }} />{chartConfig[k].label}</span>
            ))}
          </div>
        </div>
        <ChartContainer config={chartConfig} className="mt-3 aspect-auto h-[200px] w-full">
          <AreaChart data={cur} margin={{ left: 0, right: 0, top: 6, bottom: 0 }} accessibilityLayer>
            <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={6} interval="preserveStartEnd" minTickGap={24} />
            <ChartTooltip content={<ChartTooltipContent />} />
            {(["text", "photo", "video"] as const).map((k) => (
              <Area key={k} dataKey={k} stackId="1" type="monotone" stroke={SERIES[k]} fill={SERIES[k]} fillOpacity={0.55} strokeWidth={1.5} />
            ))}
          </AreaChart>
        </ChartContainer>
      </Tile>

      {/* Platform mix (was: allocation gauge) */}
      <Tile label="Platform mix" bg={GRAD.glass} className="col-span-12 min-h-[360px] sm:col-span-6 xl:col-span-4">
        <div className="flex items-center justify-between">
          <div className="text-lg font-semibold tracking-tight">Platform mix</div>
          <span className="rounded-full bg-[#eeeaf7] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#5d4f94]">{used.length} of 9 used</span>
        </div>
        <div className="relative mt-4">
          <Gauge parts={gaugeParts} />
          <div className="absolute inset-x-0 bottom-1 text-center">
            <div className="text-[44px] leading-none font-extralight tabular-nums">{totalUses}</div>
            <div className="text-xs text-[#6b6680]">platform posts</div>
          </div>
        </div>
        <div className="mt-3">
          {[...top, ...(other ? [{ id: "other", name: "Other", color: "#a39cb6", posts: other }] : [])].map((p, i) => (
            <div key={p.id} className={cn("flex h-8 items-center gap-2.5 text-[13px]", i && "border-t border-[#2e2a3d]/8")}>
              {p.id === "other" ? <i className="mx-1 size-2 rounded-full" style={{ background: p.color }} /> : <PlatformBadge id={p.id} className="size-5 rounded" />}
              <i className="size-1.5 rounded-full" style={{ background: p.color }} aria-hidden />
              <span className="flex-1 font-medium">{p.name}</span>
              <span className="w-12 text-right font-mono text-xs text-[#6b6680]">{Math.round((p.posts / (totalUses || 1)) * 100)}%</span>
              <span className="w-8 text-right font-mono">{p.posts}</span>
            </div>
          ))}
          {!used.length && <p className="py-3 text-center text-sm text-[#6b6680]">No posts yet.</p>}
        </div>
      </Tile>

      {/* KPI: delivery success (was: portfolio return, the solid accent tile) */}
      <Tile label="Delivery success" bg="linear-gradient(150deg,#8475c4 0%,#6e5fa8 55%,#5d4f94 100%)" className="col-span-12 min-h-[168px] text-white sm:col-span-6 xl:col-span-3">
        <div className="flex items-center justify-between">
          <Cap className="text-white/75">Delivery success</Cap>
          <span className="rounded-full bg-black/25 px-2.5 py-0.5 font-mono text-[11px] font-semibold">{s.deliveries} sends</span>
        </div>
        <Big className="mt-6 text-[52px]">{s.successRate === null ? "—" : `${(s.successRate * 100).toFixed(0)}%`}</Big>
        <div className="mt-2 text-xs text-white/75">Platform deliveries that went through</div>
      </Tile>

      {/* KPI: queue runway (was: free cash runway) */}
      <Tile label="Queue runway" bg={GRAD.glass} className="col-span-12 min-h-[168px] sm:col-span-6 xl:col-span-3">
        <div className="flex items-center justify-between"><Cap>Queue runway</Cap><span className="text-xs text-[#6b6680]">next 14 days</span></div>
        <div className="mt-4 flex items-baseline justify-between">
          <Big>{s.runwayDays}<span className="ml-1 text-sm font-medium text-[#6b6680]">days</span></Big>
          <span className="font-mono text-lg">{s.scheduled.length}<span className="text-xs text-[#6b6680]"> queued</span></span>
        </div>
        <div className="absolute inset-x-0 bottom-0"><Ticks fraction={Math.min(1, s.runwayDays / 14)} label={`${s.runwayDays} of 14 days covered`} /></div>
      </Tile>

      {/* KPI: up next (was: next payments) */}
      <Tile label="Up next" bg={GRAD.glass} className="col-span-12 min-h-[168px] sm:col-span-6 xl:col-span-3">
        <div className="flex items-center justify-between"><Cap>Up next</Cap><span className="font-mono text-xs text-[#6b6680]">{s.scheduled.length} queued</span></div>
        <div className="mt-2">
          {s.scheduled.slice(0, 3).map((p, i) => (
            <div key={p.id} className={cn("flex h-9 items-center gap-2.5", i && "border-t border-[#2e2a3d]/8")}>
              <PlatformBadge id={p.platforms[0]} className="size-6 rounded-lg" />
              <span className="flex-1 truncate text-[13px] font-medium">{p.draft.caption || "Untitled"}</span>
              <span className="font-mono text-[11px] text-[#6b6680]">{timeAgo(postTime(p)!)}</span>
            </div>
          ))}
          {!s.scheduled.length && <p className="pt-4 text-sm text-[#6b6680]">Nothing scheduled.</p>}
        </div>
      </Tile>

      {/* KPI: weekly goal (was: goals) */}
      <Tile label="Weekly goal" bg={GRAD.glass} className="col-span-12 min-h-[168px] sm:col-span-6 xl:col-span-3">
        <div className="flex items-center justify-between"><Cap>Weekly goal</Cap><span className="text-xs text-[#6b6680]">{WEEKLY_GOAL} posts</span></div>
        <div className="mt-4 flex items-baseline justify-between text-[13px] font-semibold">
          <Big>{s.thisWeek}<span className="ml-1 text-sm font-medium text-[#6b6680]">/ {WEEKLY_GOAL}</span></Big>
          <span className="font-mono">{Math.min(100, Math.round((s.thisWeek / WEEKLY_GOAL) * 100))}%</span>
        </div>
        <div className="absolute inset-x-0 bottom-0"><Ticks fraction={Math.min(1, s.thisWeek / WEEKLY_GOAL)} n={40} color="#d48aa8" label="Weekly goal progress" /></div>
      </Tile>

      {/* Cadence (was: stocks capsule columns) */}
      <Tile label="Weekday cadence" bg={GRAD.sage} className="col-span-12 min-h-[300px] md:col-span-6 xl:col-span-5">
        <div className="text-lg font-semibold tracking-tight">Cadence</div>
        <div className="text-xs text-[#5e5873]">Posts sent by weekday, last 4 weeks</div>
        <div className="mt-5 flex h-[170px] items-end justify-between gap-2 px-1">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
            <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="font-mono text-[11px] text-[#5e5873]">{s.cadence[i] || ""}</span>
              <div className="relative h-[130px] w-full max-w-7 overflow-hidden rounded-full bg-[#2e2a3d]/8">
                <div className="absolute inset-x-0 bottom-0 rounded-full transition-[height] duration-700"
                  style={{ height: `${(s.cadence[i] / maxCad) * 100}%`, background: i === today ? "#6e5fa8" : "#7fb595" }} />
              </div>
              <span className={cn("font-mono text-[11px]", i === today ? "font-semibold text-[#2e2a3d]" : "text-[#6b6680]")}>{d}</span>
            </div>
          ))}
        </div>
      </Tile>

      {/* Platform health (was: crypto list) */}
      <Tile label="Platform health" bg={GRAD.rose} className="col-span-12 min-h-[300px] md:col-span-6 xl:col-span-4">
        <div className="flex items-center justify-between"><div className="text-lg font-semibold tracking-tight">Platform health</div><span className="text-xs text-[#6b6680]">success rate</span></div>
        <div className="mt-3">
          {s.platforms.filter((p) => p.sent > 0).slice(0, 5).map((p, i) => (
            <div key={p.id} className={cn("flex h-11 items-center gap-3", i && "border-t border-[#2e2a3d]/8")}>
              <PlatformBadge id={p.id} className="size-6 rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{p.name}</div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#2e2a3d]/10">
                  <div className="h-full rounded-full" style={{ width: `${(p.rate ?? 0) * 100}%`, background: (p.rate ?? 0) >= 0.9 ? "#7fb595" : (p.rate ?? 0) >= 0.6 ? "#e5a882" : "#d47a7a" }} />
                </div>
              </div>
              <div className="w-16 text-right">
                <div className="font-mono text-[13px]">{p.rate === null ? "—" : `${Math.round(p.rate * 100)}%`}</div>
                <div className="font-mono text-[11px] text-[#6b6680]">{p.ok}/{p.sent}</div>
              </div>
            </div>
          ))}
          {!s.platforms.some((p) => p.sent > 0) && <p className="pt-4 text-sm text-[#6b6680]">No deliveries yet.</p>}
        </div>
      </Tile>

      {/* Media mix (was: cash flow) */}
      <Tile label="Media mix" bg={GRAD.mist} className="col-span-12 min-h-[300px] xl:col-span-3">
        <div className="text-lg font-semibold tracking-tight">Media mix</div>
        <div className="text-xs text-[#5e5873]">What you publish</div>
        <Big className="mt-5">{mediaTotal}<span className="ml-1 text-sm font-medium text-[#6b6680]">posts</span></Big>
        <div className="mt-5 flex h-2 gap-[3px]">
          {(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((k) => (
            <div key={k} className="rounded-full" style={{ flex: `${s.media[k] || 0} 0 0`, background: SERIES[k], minWidth: s.media[k] ? 6 : 0 }} />
          ))}
          {!mediaTotal && <div className="flex-1 rounded-full bg-[#2e2a3d]/10" />}
        </div>
        <div className="mt-4">
          {(Object.keys(SERIES) as (keyof typeof SERIES)[]).map((k, i) => (
            <div key={k} className={cn("flex h-8 items-center gap-2 text-[13px]", i && "border-t border-[#2e2a3d]/8")}>
              <i className="size-2 rounded-full" style={{ background: SERIES[k] }} />
              <span className="flex-1 font-medium">{chartConfig[k].label}</span>
              <span className="font-mono text-xs text-[#6b6680]">{mediaTotal ? Math.round((s.media[k] / mediaTotal) * 100) : 0}%</span>
            </div>
          ))}
        </div>
      </Tile>
    </div>
  );
}

export default InsightsBento;
