// Numbers for the Overview and Insights dashboards, computed from your own
// posts (no engagement data yet: views/likes need a platform analytics API).
import { PLATFORMS } from "./platforms";
import type { Post } from "./store";

const DAY = 864e5;
const SENT = new Set(["published", "partial", "failed"]);
export const WEEKLY_GOAL = 5; // posts per week; change to taste

/** The moment a post went out (or is due to). Drafts without a time have none. */
export function postTime(p: Post): number | null {
  if (p.scheduledAt) return +new Date(p.scheduledAt);
  return p.status === "draft" ? null : +new Date(p.createdAt);
}

const startOfWeek = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return +d;
};

export function summarize(posts: Post[], now = Date.now()) {
  const sent = posts.filter((p) => SENT.has(p.status));
  const results = sent.flatMap((p) => p.results);
  const ok = results.filter((r) => r.ok).length;
  const monthStart = +new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1);
  const lastMonthStart = +new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 1);
  const inRange = (p: Post, a: number, b: number) => { const t = postTime(p); return t !== null && t >= a && t < b; };

  const scheduled = posts
    .filter((p) => p.status === "scheduled")
    .sort((a, b) => postTime(a)! - postTime(b)!);

  // Weekly series, oldest first.
  const weeks = (n: number) => {
    const w0 = startOfWeek(now);
    return Array.from({ length: n }, (_, i) => {
      const a = w0 - (n - 1 - i) * 7 * DAY, b = a + 7 * DAY;
      const inWeek = posts.filter((p) => p.status !== "cancelled" && p.status !== "draft" && inRange(p, a, b));
      const pub = inWeek.filter((p) => p.status === "published" || p.status === "partial");
      return {
        week: new Date(a).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        planned: inWeek.length,
        published: pub.length,
        video: pub.filter((p) => p.draft.media.some((m) => m.kind === "video")).length,
        photo: pub.filter((p) => p.draft.media.length && p.draft.media.every((m) => m.kind === "image")).length,
        text: pub.filter((p) => !p.draft.media.length).length,
      };
    });
  };

  // Platform use + success, across sent and scheduled posts.
  const platforms = PLATFORMS.map((pl) => {
    const used = posts.filter((p) => (SENT.has(p.status) || p.status === "scheduled") && p.platforms.includes(pl.id));
    const rs = sent.flatMap((p) => p.results.filter((r) => r.platform === pl.id));
    const okN = rs.filter((r) => r.ok).length;
    return { id: pl.id, name: pl.name, color: pl.color, posts: used.length, sent: rs.length, ok: okN, rate: rs.length ? okN / rs.length : null };
  }).sort((a, b) => b.posts - a.posts);

  // Weekday cadence over the last 4 weeks (Mon..Sun).
  const cadence = Array.from({ length: 7 }, () => 0);
  for (const p of sent) {
    const t = postTime(p)!;
    if (t >= now - 28 * DAY && t <= now) cadence[(new Date(t).getDay() + 6) % 7]++;
  }

  const media = {
    video: sent.filter((p) => p.draft.media.some((m) => m.kind === "video")).length,
    photo: sent.filter((p) => p.draft.media.length && p.draft.media.every((m) => m.kind === "image")).length,
    text: sent.filter((p) => !p.draft.media.length).length,
  };

  const last = scheduled.at(-1);
  const weekStart = startOfWeek(now);

  // Activity feed: newest sent posts, one line each.
  const activity = sent
    .sort((a, b) => postTime(b)! - postTime(a)!)
    .slice(0, 6)
    .map((p) => {
      const good = p.results.filter((r) => r.ok).map((r) => r.platform);
      const bad = p.results.filter((r) => !r.ok).map((r) => r.platform);
      return { post: p, good, bad, at: postTime(p)! };
    });

  return {
    total: posts.length,
    drafts: posts.filter((p) => p.status === "draft").length,
    scheduled,
    publishedThisMonth: posts.filter((p) => (p.status === "published" || p.status === "partial") && inRange(p, monthStart, now + 1)).length,
    publishedLastMonth: posts.filter((p) => (p.status === "published" || p.status === "partial") && inRange(p, lastMonthStart, monthStart)).length,
    successRate: results.length ? ok / results.length : null,
    deliveries: results.length,
    failedPosts: posts.filter((p) => p.status === "failed" || p.status === "partial").length,
    thisWeek: posts.filter((p) => SENT.has(p.status) && inRange(p, weekStart, weekStart + 7 * DAY)).length
      + posts.filter((p) => p.status === "scheduled" && inRange(p, weekStart, weekStart + 7 * DAY)).length,
    runwayDays: last ? Math.max(0, Math.ceil((postTime(last)! - now) / DAY)) : 0,
    weeks,
    platforms,
    cadence,
    media,
    activity,
  };
}

export type Summary = ReturnType<typeof summarize>;

export function timeAgo(t: number, now = Date.now()) {
  const s = Math.round((now - t) / 1000);
  const fut = s < 0, a = Math.abs(s);
  const v = a < 60 ? "just now" : a < 3600 ? `${Math.round(a / 60)}m` : a < 86400 ? `${Math.round(a / 3600)}h` : `${Math.round(a / 86400)}d`;
  return v === "just now" ? v : fut ? `in ${v}` : `${v} ago`;
}
