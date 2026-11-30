"use client";
// Overview dashboard, adapted from the App1 component for SocialPipeline.
import { useMemo } from "react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { CalendarClock, CheckCircle2, FileText, Plus, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/app-shell";
import { PlatformBadge } from "@/components/platform-badge";
import { PostThumb } from "@/components/post-thumb";
import { usePosts } from "@/components/use-posts";
import { WEEKLY_GOAL, postTime, summarize, timeAgo } from "@/lib/analytics";
import { platformById } from "@/lib/platforms";

const chartConfig = {
  planned: { label: "Planned", color: "var(--chart-3)" },
  published: { label: "Published", color: "var(--chart-1)" },
} satisfies ChartConfig;

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

export default function OverviewPage() {
  const { posts } = usePosts();
  const s = useMemo(() => (posts ? summarize(posts) : null), [posts]);

  const stats = s && [
    { label: "Scheduled", value: s.scheduled.length, hint: s.runwayDays ? `Queue covers ${s.runwayDays} day${s.runwayDays === 1 ? "" : "s"}` : "Nothing queued", icon: CalendarClock },
    { label: "Published this month", value: s.publishedThisMonth, hint: `${s.publishedLastMonth} last month`, icon: Send },
    { label: "Delivery success", value: pct(s.successRate), hint: `${s.deliveries} platform deliveries`, icon: CheckCircle2 },
    { label: "Drafts", value: s.drafts, hint: s.drafts ? "Waiting to be finished" : "All caught up", icon: FileText },
  ];

  return (
    <>
      <PageHeader
        title="Overview"
        description="What's queued, what went out, and how it landed."
        actions={<Button render={<Link href="/create" />}><Plus />New post</Button>}
      />

      <div className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(stats ?? Array.from({ length: 4 }, () => null)).map((stat, i) =>
            stat ? (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
                  <stat.icon aria-hidden className="size-5 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-semibold tabular-nums">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.hint}</p>
                </CardContent>
              </Card>
            ) : (
              <Skeleton key={i} className="h-32 rounded-xl" />
            )
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Publishing activity</CardTitle>
            <CardDescription>Posts planned against posts published, last eight weeks</CardDescription>
          </CardHeader>
          <CardContent>
            {s ? (
              <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                <AreaChart data={s.weeks(8)} margin={{ left: 4, right: 4, top: 8 }} accessibilityLayer>
                  <defs>
                    <linearGradient id="ovPublished" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-published)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="var(--color-published)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  {/* Series differ by form (dashed vs filled), not only color. */}
                  <Area dataKey="planned" type="monotone" stroke="var(--color-planned)" strokeDasharray="4 4" fill="none" strokeWidth={2} />
                  <Area dataKey="published" type="monotone" stroke="var(--color-published)" fill="url(#ovPublished)" strokeWidth={2} />
                </AreaChart>
              </ChartContainer>
            ) : (
              <Skeleton className="h-64 w-full" />
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Up next</CardTitle>
              <CardDescription>
                {s ? `${s.thisWeek} post${s.thisWeek === 1 ? "" : "s"} this week · goal ${WEEKLY_GOAL}` : "Loading…"}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {s && (
                <div className="flex items-center gap-3">
                  <Progress value={Math.min(100, (s.thisWeek / WEEKLY_GOAL) * 100)} aria-label="Weekly posting goal" className="flex-1" />
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{Math.min(100, Math.round((s.thisWeek / WEEKLY_GOAL) * 100))}%</span>
                </div>
              )}
              {s?.scheduled.slice(0, 4).map((p) => (
                <Link key={p.id} href={`/create?edit=${p.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
                  <PostThumb post={p} className="size-11" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.draft.caption || "Untitled post"}</p>
                    <div className="mt-1 flex items-center gap-1">
                      {p.platforms.map((id) => <PlatformBadge key={id} id={id} className="size-[18px] rounded" />)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant="secondary">{timeAgo(postTime(p)!)}</Badge>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(postTime(p)!).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}
                    </p>
                  </div>
                </Link>
              ))}
              {s && !s.scheduled.length && (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Nothing scheduled. <Link href="/create" className="font-medium text-primary underline-offset-4 hover:underline">Plan a post</Link>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Latest posts and where they landed</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-4">
                {s?.activity.map(({ post, good, bad, at }) => (
                  <li key={post.id} className="flex items-start gap-3">
                    <PostThumb post={post} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm leading-snug font-medium">{post.draft.caption || "Untitled post"}</p>
                      <p className="text-sm leading-snug text-muted-foreground">
                        {good.length > 0 && <>Published to {good.map((id) => platformById(id)?.name).join(", ")}</>}
                        {good.length > 0 && bad.length > 0 && " · "}
                        {bad.length > 0 && <span className="text-destructive">failed on {bad.map((id) => platformById(id)?.name).join(", ")}</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">{timeAgo(at)}</p>
                    </div>
                  </li>
                ))}
              </ol>
              {s && !s.activity.length && <p className="py-4 text-center text-sm text-muted-foreground">Nothing published yet.</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
