import { publishAll, routeFor, type PublishResult } from "./adapters";
import { sendAlert } from "./alerts";
import { captionFor, platformById, validate, type Draft } from "./platforms";
import { store, type Post, type PostStatus } from "./store";
import { getAccounts, uploadPostConfigured, uploadStatus, type Account } from "./uploadpost";

type Postish = { id: string; platforms: string[]; draft: Draft };

/** Connected-account check before sending: catch dead logins up front, never silently. */
async function connectionProblems(platforms: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const viaUP = platforms.filter((p) => routeFor(p) === "uploadpost");
  if (!viaUP.length || !uploadPostConfigured()) return out;
  let accounts: Account[] | null;
  try { accounts = await getAccounts(); } catch { return out; } // can't check: let the publish call report it
  for (const p of viaUP) {
    const a = accounts?.find((x) => x.platform === p);
    const name = platformById(p)?.name ?? p;
    if (!a?.connected) out.set(p, `${name} isn't connected. Connect it on the Connections page.`);
    else if (a.reauthRequired) out.set(p, `${name} login expired. Reconnect it on the Connections page.`);
  }
  return out;
}

export async function publishPost(post: Postish, only?: string[]): Promise<PublishResult[]> {
  const targets = only ?? post.platforms;
  const blocked = await connectionProblems(targets);
  const failed: PublishResult[] = [];
  const ready: { platform: string; caption: string }[] = [];
  for (const id of targets) {
    const p = platformById(id);
    const errs = p ? validate(p, post.draft) : ["Unknown platform"];
    if (errs.length) failed.push({ platform: id, ok: false, error: errs.join("; ") });
    else if (blocked.has(id)) failed.push({ platform: id, ok: false, error: blocked.get(id) });
    else ready.push({ platform: id, caption: captionFor(post.draft, id) });
  }
  // Same key for the same attempt, so a retried HTTP request can't double-post.
  const key = `${post.id}:${ready.map((r) => r.platform).sort().join(",")}:${Date.now()}`;
  const sent = ready.length ? await publishAll(ready, post.draft.media, post.draft.caption, key) : [];
  const results = targets.map((id) => [...failed, ...sent].find((r) => r.platform === id)!);

  const bad = results.filter((r) => !r.ok);
  if (bad.length) {
    await sendAlert(
      `"${post.draft.caption.slice(0, 60) || "Untitled post"}" failed on ${bad.map((r) => `${platformById(r.platform)?.name}: ${r.error}`).join("; ")}`
    ).catch(() => {});
  }
  return results;
}

export function statusFrom(results: { ok: boolean }[]): PostStatus {
  const ok = results.filter((r) => r.ok).length;
  return ok === results.length ? "published" : ok === 0 ? "failed" : "partial";
}

/** Re-send only the platforms that failed; keep the successful results. */
export async function retryFailed(id: string): Promise<Post | null> {
  const claimed = await store.update(id, { status: "publishing" }, ["failed", "partial"]);
  if (!claimed) return null;
  const failedIds = claimed.results.filter((r) => !r.ok).map((r) => r.platform);
  const fresh = await publishPost(claimed, failedIds.length ? failedIds : claimed.platforms);
  const results = claimed.platforms.map((p) => fresh.find((r) => r.platform === p) ?? claimed.results.find((r) => r.platform === p)!);
  const status = statusFrom(results);
  await store.finish(id, status, results);
  return { ...claimed, results, status };
}

// Publish every scheduled post whose time has come.
export async function runDue(now = new Date()) {
  const claimed = await store.claimDue(now);
  return Promise.all(
    claimed.map(async (p) => {
      const results = await publishPost(p);
      const status = statusFrom(results);
      await store.finish(p.id, status, results);
      return { id: p.id, status, results };
    })
  );
}

/**
 * Hourly health check: alert about any account that upcoming posts (next 48 h)
 * need but that is disconnected or expired, BEFORE the post fails.
 */
export async function healthCheck(now = Date.now()) {
  if (!uploadPostConfigured()) return { checked: false, issues: [] as string[] };
  const last = await store.getMeta<number>("health:last").catch(() => null);
  if (last && now - last < 55 * 60e3) return { checked: false, issues: [] as string[] };
  await store.setMeta("health:last", now).catch(() => {});

  const upcoming = (await store.list()).filter((p) => p.status === "scheduled" && p.scheduledAt && +new Date(p.scheduledAt) - now < 48 * 3600e3);
  const needed = [...new Set(upcoming.flatMap((p) => p.platforms))];
  const problems = await connectionProblems(needed);
  const issues = [...problems.entries()].map(([platform, msg]) => {
    const n = upcoming.filter((p) => p.platforms.includes(platform)).length;
    return `${msg} ${n} scheduled post${n === 1 ? "" : "s"} in the next 48 h need it.`;
  });
  for (const [platform] of problems) {
    await sendAlert(issues.find((i) => i.startsWith(platformById(platform)?.name ?? platform))!, { dedupeKey: `health:${platform}`, dedupeHours: 12 });
  }
  return { checked: true, issues };
}

/** Background uploads (big videos) report back later: fold their final results in. */
export async function resolvePending() {
  if (!uploadPostConfigured()) return 0;
  let changed = 0;
  for (const p of await store.list()) {
    const pend = p.results.filter((r) => r.pending);
    if (!pend.length) continue;
    const ids = [...new Set(pend.map((r) => r.pending!))];
    const finals = new Map<string, PublishResult>();
    for (const rid of ids) {
      const st = await uploadStatus(rid).catch(() => null);
      if (!st || (st.status !== "completed" && st.status !== "failed")) continue;
      for (const r of st.results ?? []) {
        finals.set(r.platform, r.success
          ? { platform: r.platform, ok: true, url: r.post_url ?? r.url }
          : { platform: r.platform, ok: false, error: r.error ?? (r as { message?: string }).message ?? "Failed" });
      }
      if (st.status === "failed") for (const r of pend) if (r.pending === rid && !finals.has(r.platform)) finals.set(r.platform, { platform: r.platform, ok: false, error: "Upload failed at Upload-Post" });
    }
    if (!finals.size) continue;
    const results = p.results.map((r) => (r.pending && finals.has(r.platform) ? finals.get(r.platform)! : r));
    await store.finish(p.id, statusFrom(results), results);
    changed++;
  }
  return changed;
}
