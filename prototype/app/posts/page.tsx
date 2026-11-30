"use client";
// Posts, in the bento style: status tiles that filter, then cards or a list.
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LayoutGrid, List, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Big, Cap, GRAD, Ticks, tileClass } from "@/components/ui/bento";
import { PageHeader } from "@/components/app-shell";
import { LogoStacked } from "@/components/logo";
import { PlatformBadge } from "@/components/platform-badge";
import { PostActions } from "@/components/post-actions";
import { PostThumb } from "@/components/post-thumb";
import { usePosts } from "@/components/use-posts";
import { postTime, timeAgo } from "@/lib/analytics";
import { platformById } from "@/lib/platforms";
import { STATUS } from "@/lib/status";
import type { Post } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "all", label: "All posts", bg: GRAD.lavender, tick: "#4e5166", match: (p: Post) => p.status !== "cancelled" },
  { id: "draft", label: "Drafts", bg: GRAD.peach, tick: "#b5aa9d", match: (p: Post) => p.status === "draft" },
  { id: "scheduled", label: "Scheduled", bg: GRAD.mist, tick: "#7c90a0", match: (p: Post) => p.status === "scheduled" || p.status === "publishing" },
  { id: "published", label: "Published", bg: GRAD.sage, tick: "#8e9b86", match: (p: Post) => p.status === "published" },
  { id: "failed", label: "Needs attention", bg: GRAD.rose, tick: "#b5aa9d", match: (p: Post) => p.status === "failed" || p.status === "partial" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function when(p: Post) {
  const t = postTime(p);
  if (t === null) return "No date";
  return new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function StatusPill({ p }: { p: Post }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS[p.status].className)}>
      <span className={cn("size-1.5 rounded-full", STATUS[p.status].dot)} />{STATUS[p.status].label}
    </span>
  );
}

/** Platform logos; a failed platform is faded with a red dot. */
function PlatformRow({ p, size = "size-6" }: { p: Post; size?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {p.platforms.map((id) => {
        const r = p.results.find((x) => x.platform === id);
        const badge = <PlatformBadge id={id} className={cn(size, "rounded-lg", r && !r.ok && "opacity-35")} />;
        return (
          <span key={id} className="relative" title={r?.error ? `${platformById(id)?.name}: ${r.error}` : platformById(id)?.name}>
            {r?.url ? <a href={r.url} target="_blank" rel="noreferrer">{badge}</a> : badge}
            {r && !r.ok && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-[#d47a7a] ring-2 ring-white" />}
          </span>
        );
      })}
    </div>
  );
}

function PostCard({ p, onChange }: { p: Post; onChange: () => void }) {
  const failed = p.results.filter((r) => !r.ok);
  return (
    <article className={cn(tileClass, "flex flex-col gap-3 p-3")} style={{ background: GRAD.glass }}>
      <div className="relative">
        {p.draft.media.length ? (
          <PostThumb post={p} className="aspect-[4/3] w-full rounded-[16px] border-white/80" />
        ) : (
          // Text-only post: the caption is the preview.
          <div className="flex aspect-[4/3] w-full items-center rounded-[16px] border border-white/80 p-5 pt-9" style={{ background: GRAD.lavender }}>
            <p className="line-clamp-4 text-lg leading-snug font-light tracking-tight text-[#3f4152]">“{p.draft.caption || "Empty post"}”</p>
          </div>
        )}
        <div className="absolute left-2 top-2"><StatusPill p={p} /></div>
      </div>
      <div className="flex-1 px-1">
        <p className="line-clamp-2 text-sm font-medium text-[#2f3140]">{p.draft.caption || <em className="text-muted-foreground">No caption</em>}</p>
        <p className="mt-1 font-mono text-[11px] text-[#646268]">
          {when(p)}{postTime(p) !== null && p.status === "scheduled" && ` · ${timeAgo(postTime(p)!)}`}
        </p>
        {failed.length > 0 && (
          <div className="mt-1.5 space-y-1">
            <p className="line-clamp-2 text-xs text-destructive">{failed.map((r) => `${platformById(r.platform)?.name}: ${r.error}`).join(" · ")}</p>
            {failed.some((r) => /connect|expired|reauth|token|unauthori/i.test(r.error ?? "")) && (
              <Link href="/connections" className="inline-flex text-xs font-semibold text-[#4e5166] underline underline-offset-2">Reconnect account →</Link>
            )}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-[#2f3140]/8 px-1 pt-2.5">
        <PlatformRow p={p} />
        <PostActions post={p} onChange={onChange} />
      </div>
    </article>
  );
}

function PostsView() {
  const { posts, reload } = usePosts();
  const initial = useSearchParams().get("tab");
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === initial) ? (initial as TabId) : "all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");

  // Remember the grid/list choice in this browser (best effort).
  useEffect(() => {
    try { const v = localStorage.getItem("posts-view"); if (v === "grid" || v === "list") setView(v); } catch {}
  }, []);
  const chooseView = (v: "grid" | "list") => { setView(v); try { localStorage.setItem("posts-view", v); } catch {} };

  const all = posts ?? [];
  const total = all.filter(TABS[0].match).length;
  const rows = useMemo(() => {
    const t = TABS.find((x) => x.id === tab)!;
    const needle = q.trim().toLowerCase();
    return all
      .filter(t.match)
      .filter((p) => !needle || p.draft.caption.toLowerCase().includes(needle))
      .sort((a, b) => (postTime(b) ?? Infinity) - (postTime(a) ?? Infinity));
  }, [all, tab, q]);

  return (
    <>
      <PageHeader
        title="Posts"
        description="Every draft, scheduled and published post, in one place."
        actions={<Button render={<Link href="/create" />}><Plus />New post</Button>}
      />

      {/* Status tiles double as filters */}
      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5">
        {TABS.map((t, i) => {
          const n = all.filter(t.match).length;
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => setTab(t.id)}
              className={cn(tileClass, "min-h-[132px] text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-primary",
                i === 0 && "col-span-2 md:col-span-1", on && "ring-2 ring-[#4e5166]/60")}
              style={{ background: t.bg }}>
              <div className="relative flex h-full flex-col">
                <Cap>{t.label}</Cap>
                {posts ? <Big className="mt-3">{n}</Big> : <Skeleton className="mt-3 h-10 w-16 bg-white/60" />}
                <div className="mt-auto pt-3">
                  <Ticks fraction={total ? n / total : 0} n={28} color={t.tick} label={`${n} of ${total} posts`} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="text-sm text-[#646268]">
          <span className="font-semibold text-[#2f3140]">{rows.length}</span> {TABS.find((t) => t.id === tab)!.label.toLowerCase()}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#a3a1a5]" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search captions" className="h-9 rounded-full border-white/80 bg-white/70 pl-9 backdrop-blur" />
        </div>
        <div className="flex rounded-full border border-white/80 bg-white/60 p-0.5 backdrop-blur" role="group" aria-label="View">
          {([["grid", LayoutGrid], ["list", List]] as const).map(([v, Icon]) => (
            <button key={v} type="button" aria-pressed={view === v} aria-label={`${v} view`} onClick={() => chooseView(v)}
              className={cn("grid size-8 place-items-center rounded-full text-[#646268] transition-colors", view === v && "bg-white text-[#2f3140] shadow-sm")}>
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {!posts && <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-72 rounded-[24px]" />)}</div>}

        {posts && rows.length > 0 && view === "grid" && (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rows.map((p) => <PostCard key={p.id} p={p} onChange={reload} />)}
          </div>
        )}

        {posts && rows.length > 0 && view === "list" && (
          <div className={cn(tileClass, "p-0")} style={{ background: GRAD.glass }}>
            <ul className="divide-y divide-[#2f3140]/8">
              {rows.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:flex-nowrap">
                  <PostThumb post={p} className="size-12 rounded-xl" />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-medium">{p.draft.caption || "No caption"}</p>
                    <p className="font-mono text-[11px] text-[#646268]">{when(p)}</p>
                  </div>
                  <PlatformRow p={p} size="size-5" />
                  <div className="w-28"><StatusPill p={p} /></div>
                  <PostActions post={p} onChange={reload} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {posts && !rows.length && (
          <div className={cn(tileClass, "flex flex-col items-center gap-3 py-12 text-center text-sm text-[#646268]")} style={{ background: GRAD.glass }}>
            {!q && <LogoStacked size={84} className="opacity-80" />}
            {q ? "No posts match your search." : "Nothing here yet."}
            {!q && <Button render={<Link href="/create" />}><Plus />Create a post</Button>}
          </div>
        )}
      </div>
    </>
  );
}

export default function PostsPage() {
  return <Suspense><PostsView /></Suspense>;
}
