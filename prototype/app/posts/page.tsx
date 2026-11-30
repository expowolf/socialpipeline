"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/app-shell";
import { PlatformBadge } from "@/components/platform-badge";
import { PostThumb } from "@/components/post-thumb";
import { PostActions } from "@/components/post-actions";
import { LogoStacked } from "@/components/logo";
import { usePosts } from "@/components/use-posts";
import { platformById } from "@/lib/platforms";
import { STATUS } from "@/lib/status";
import type { Post } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "all", label: "All", match: () => true },
  { id: "draft", label: "Drafts", match: (p: Post) => p.status === "draft" },
  { id: "scheduled", label: "Scheduled", match: (p: Post) => p.status === "scheduled" || p.status === "publishing" },
  { id: "published", label: "Published", match: (p: Post) => p.status === "published" },
  { id: "failed", label: "Failed", match: (p: Post) => p.status === "failed" || p.status === "partial" },
] as const;

function when(p: Post) {
  const d = p.scheduledAt ? new Date(p.scheduledAt) : p.status === "draft" ? null : new Date(p.createdAt);
  return d ? d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";
}

export default function PostsPage() {
  return <Suspense><PostsTable /></Suspense>;
}

function PostsTable() {
  const { posts, reload } = usePosts();
  const initial = useSearchParams().get("tab");
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(TABS.some((t) => t.id === initial) ? (initial as (typeof TABS)[number]["id"]) : "all");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const t = TABS.find((x) => x.id === tab)!;
    const needle = q.trim().toLowerCase();
    return (posts ?? [])
      .filter(t.match)
      .filter((p) => !needle || p.draft.caption.toLowerCase().includes(needle));
  }, [posts, tab, q]);

  return (
    <>
      <PageHeader
        title="Posts"
        description="Every draft, scheduled and published post."
        actions={<Button render={<Link href="/create" />}><Plus className="size-4" />New post</Button>}
      />

      <div className="rounded-xl border bg-white/80 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 border-b px-3 py-2">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const count = (posts ?? []).filter(t.match).length;
              return (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={cn("flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-[13px] text-slate-600 hover:bg-slate-100",
                    tab === t.id && "bg-slate-100 font-medium text-slate-900")}>
                  {t.label}
                  <span className="rounded bg-slate-200/70 px-1.5 text-[11px] tabular-nums text-slate-600">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="relative ml-auto w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search captions" className="h-8 pl-8" />
          </div>
        </div>

        {/* Desktop table */}
        <table className="hidden w-full text-[13px] md:table">
          <thead>
            <tr className="border-b bg-slate-50/70 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2 font-medium">Post</th>
              <th className="px-3 py-2 font-medium">Platforms</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">When</th>
              <th className="w-28 px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-b last:border-0 hover:bg-slate-50/70">
                <td className="max-w-md px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <PostThumb post={p} className="size-10" />
                    <span className="line-clamp-2 text-slate-700">{p.draft.caption || <em className="text-slate-400">No caption</em>}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5">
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
                </td>
                <td className="px-3 py-2.5">
                  <span className={cn("inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium", STATUS[p.status].className)}>
                    <span className={cn("size-1.5 rounded-full", STATUS[p.status].dot)} />{STATUS[p.status].label}
                  </span>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-600">{when(p)}</td>
                <td className="px-3 py-2.5"><PostActions post={p} onChange={reload} /></td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Mobile list */}
        <ul className="divide-y md:hidden">
          {rows.map((p) => (
            <li key={p.id} className="flex gap-3 px-3 py-3">
              <PostThumb post={p} className="size-12" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="line-clamp-2 text-[13px] text-slate-700">{p.draft.caption || "No caption"}</p>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className={cn("rounded px-1.5 py-0.5 font-medium", STATUS[p.status].className)}>{STATUS[p.status].label}</span>
                  {when(p)}
                </div>
              </div>
              <PostActions post={p} onChange={reload} />
            </li>
          ))}
        </ul>

        {posts && !rows.length && (
          <div className="flex flex-col items-center gap-3 px-3 py-12 text-center text-[13px] text-muted-foreground">
            {!q && <LogoStacked size={84} className="opacity-80" />}
            {q ? "No posts match your search." : "Nothing here yet. Create your first post."}
          </div>
        )}
        {!posts && <div className="px-3 py-14 text-center text-[13px] text-muted-foreground">Loading…</div>}
      </div>
    </>
  );
}
