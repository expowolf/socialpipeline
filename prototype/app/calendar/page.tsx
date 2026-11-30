"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app-shell";
import { PlatformBadge } from "@/components/platform-badge";
import { PostThumb } from "@/components/post-thumb";
import { PostActions } from "@/components/post-actions";
import { usePosts } from "@/components/use-posts";
import { platformById } from "@/lib/platforms";
import { STATUS } from "@/lib/status";
import type { Post } from "@/lib/store";
import { cn } from "@/lib/utils";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const fmtTime = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
// Drafts without a time have no place on a calendar.
const postDate = (p: Post) => (p.scheduledAt ? new Date(p.scheduledAt) : p.status === "draft" ? null : new Date(p.createdAt));

export default function CalendarPage() {
  const { posts, reload } = usePosts();
  const today = new Date();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(dayKey(today));

  const byDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of posts ?? []) {
      const d = postDate(p);
      if (d) map.set(dayKey(d), [...(map.get(dayKey(d)) ?? []), p]);
    }
    for (const list of map.values()) list.sort((a, b) => +postDate(a)! - +postDate(b)!);
    return map;
  }, [posts]);

  const cells = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay() + i));
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const dayPosts = byDay.get(picked) ?? [];
  const pickedDate = cells.find((d) => dayKey(d) === picked) ?? today;
  const upcoming = (posts ?? []).filter((p) => p.status === "scheduled").length;

  return (
    <>
      <PageHeader
        title="Calendar"
        description={`${upcoming} post${upcoming === 1 ? "" : "s"} scheduled`}
        actions={<Button render={<Link href="/create" />}><Plus className="size-4" />New post</Button>}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="overflow-hidden rounded-xl border bg-white/80 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <span className="flex-1 text-[15px] font-semibold text-slate-900">
              {month.toLocaleString(undefined, { month: "long", year: "numeric" })}
            </span>
            <Button variant="outline" size="sm" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setPicked(dayKey(today)); }}>Today</Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="size-4" /></Button>
            <Button variant="outline" size="icon" className="size-8" onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="size-4" /></Button>
          </div>
          <div className="grid grid-cols-7">
            {DAYS.map((d) => (
              <div key={d} className="border-b bg-slate-50 py-1.5 text-center text-[11px] font-medium uppercase tracking-wide text-slate-500">{d}</div>
            ))}
            {cells.map((d, i) => {
              const k = dayKey(d);
              const list = byDay.get(k) ?? [];
              const isToday = k === dayKey(today);
              return (
                <button key={k} onClick={() => setPicked(k)}
                  className={cn(
                    "flex min-h-16 flex-col gap-1 border-b border-r p-1 text-left transition-colors hover:bg-slate-50 sm:min-h-24 sm:p-1.5",
                    i % 7 === 6 && "border-r-0", i >= 35 && "border-b-0",
                    d.getMonth() !== month.getMonth() && "bg-slate-50/60 text-slate-400",
                    k === picked && "bg-accent/60 ring-2 ring-inset ring-primary/60"
                  )}>
                  <span className={cn("grid size-6 place-items-center rounded-full text-xs", isToday && "bg-primary font-semibold text-white")}>{d.getDate()}</span>
                  {list.slice(0, 2).map((p) => (
                    <span key={p.id} className={cn("hidden items-center gap-1 truncate rounded px-1 py-0.5 text-[10px] font-medium sm:flex", STATUS[p.status].className)}>
                      {fmtTime(postDate(p)!)}
                    </span>
                  ))}
                  {list.length > 0 && (
                    <span className="flex gap-0.5 sm:hidden">
                      {list.slice(0, 3).map((p) => <span key={p.id} className={cn("size-1.5 rounded-full", STATUS[p.status].dot)} />)}
                    </span>
                  )}
                  {list.length > 2 && <span className="hidden text-[10px] text-slate-500 sm:block">+{list.length - 2} more</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border bg-white/80 shadow-sm backdrop-blur lg:sticky lg:top-6 lg:self-start">
          <div className="border-b px-3 py-2.5 text-[14px] font-semibold text-slate-900">
            {pickedDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </div>
          <div className="space-y-2.5 p-3">
            {!dayPosts.length && <p className="py-6 text-center text-[13px] text-muted-foreground">No posts on this day.</p>}
            {dayPosts.map((p) => (
              <div key={p.id} className="space-y-2 rounded border p-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-medium tabular-nums">{fmtTime(postDate(p)!)}</span>
                  <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", STATUS[p.status].className)}>{STATUS[p.status].label}</span>
                  <div className="ml-auto"><PostActions post={p} onChange={reload} /></div>
                </div>
                <div className="flex gap-2.5">
                  <PostThumb post={p} className="size-12" />
                  <p className="line-clamp-3 flex-1 text-[13px] text-slate-600">{p.draft.caption || "(no caption)"}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {p.platforms.map((id) => {
                    const r = p.results.find((x) => x.platform === id);
                    return (
                      <span key={id} title={r?.error ?? platformById(id)?.name} className={cn(r && !r.ok && "opacity-35")}>
                        {r?.url ? <a href={r.url} target="_blank" rel="noreferrer"><PlatformBadge id={id} className="size-5" /></a> : <PlatformBadge id={id} className="size-5" />}
                      </span>
                    );
                  })}
                </div>
                {p.results.filter((r) => !r.ok).map((r) => (
                  <p key={r.platform} className="text-xs text-destructive">{platformById(r.platform)?.name}: {r.error}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
