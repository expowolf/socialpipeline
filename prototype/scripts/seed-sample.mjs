// Fills data/posts.json with ~12 weeks of SAMPLE posts so the Overview and
// Insights dashboards have something to show while developing.
// Local file store only. Usage: npm run seed:sample [-- --force]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

if (process.env.SUPABASE_URL) {
  console.error("SUPABASE_URL is set: refusing to seed sample data into a real database.");
  process.exit(1);
}
const FILE = "data/posts.json";
if (existsSync(FILE) && !process.argv.includes("--force")) {
  console.error(`${FILE} already exists. Re-run with --force to replace it.`);
  process.exit(1);
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const CAPTIONS = ["Golden hour edit drop", "Behind the scenes of today's shoot", "3 tips for better reels", "New merch preview",
  "Q&A answers part 2", "Studio tour", "Morning routine, honest version", "Collab announcement", "Weekend vlog teaser", "Gear I actually use"];
const SETS = [["instagram", "tiktok", "youtube"], ["instagram", "threads", "x"], ["x", "threads", "linkedin", "bluesky"], ["tiktok", "instagram"], ["pinterest", "instagram", "facebook"]];
const DAY = 864e5, now = Date.now();
const posts = [];

for (let d = 84; d >= -10; d--) {
  const n = rnd() < 0.55 ? 1 : rnd() < 0.3 ? 2 : 0;
  for (let k = 0; k < n; k++) {
    const t = new Date(now - d * DAY);
    t.setHours(9 + Math.floor(rnd() * 10), pick([0, 15, 30, 45]), 0, 0);
    const kind = pick(["video", "video", "image", "text"]);
    const platforms = kind === "text" ? pick([["x", "threads"], ["x", "linkedin", "bluesky"]]) : kind === "image" ? pick(SETS).filter((p) => !["tiktok", "youtube"].includes(p)) : pick(SETS);
    const future = t.getTime() > now;
    const results = future ? [] : platforms.map((p) => (rnd() < (p === "linkedin" ? 0.7 : 0.95)
      ? { platform: p, ok: true, url: `https://example.com/${p}/${randomUUID().slice(0, 8)}` }
      : { platform: p, ok: false, error: pick(["Expired access token", "Rate limited, try later", "Media rejected"]) }));
    const okN = results.filter((r) => r.ok).length;
    posts.push({
      id: randomUUID(), createdAt: new Date(t.getTime() - 2 * DAY).toISOString(), scheduledAt: t.toISOString(),
      draft: { caption: pick(CAPTIONS), media: kind === "text" ? [] : [{ url: "", kind, name: `sample.${kind === "video" ? "mp4" : "jpg"}`, size: 1, type: kind === "video" ? "video/mp4" : "image/jpeg" }] },
      platforms, status: future ? "scheduled" : okN === results.length ? "published" : okN ? "partial" : "failed", results,
    });
  }
}
posts.push({ id: randomUUID(), createdAt: new Date().toISOString(), scheduledAt: null, draft: { caption: "Ideas for next week", media: [] }, platforms: ["x"], status: "draft", results: [] });
posts.sort((a, b) => (b.scheduledAt ?? b.createdAt).localeCompare(a.scheduledAt ?? a.createdAt));
mkdirSync("data", { recursive: true });
writeFileSync(FILE, JSON.stringify(posts, null, 2));
console.log(`Wrote ${posts.length} sample posts to ${FILE}`);
