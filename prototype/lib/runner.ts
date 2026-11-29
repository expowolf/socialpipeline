import { publishAll, type PublishResult } from "./adapters";
import { captionFor, platformById, validate, type Draft } from "./platforms";
import { store, type PostStatus } from "./store";

export async function publishPost(post: { id: string; platforms: string[]; draft: Draft }): Promise<PublishResult[]> {
  const invalid: PublishResult[] = [];
  const ready: { platform: string; caption: string }[] = [];
  for (const id of post.platforms) {
    const p = platformById(id);
    const errs = p ? validate(p, post.draft) : ["Unknown platform"];
    if (errs.length) invalid.push({ platform: id, ok: false, error: errs.join("; ") });
    else ready.push({ platform: id, caption: captionFor(post.draft, id) });
  }
  // Same key for the same post + platforms, so a retried request can't double-post.
  const key = `${post.id}:${ready.map((r) => r.platform).sort().join(",")}`;
  const sent = ready.length ? await publishAll(ready, post.draft.media, key) : [];
  return post.platforms.map((id) => [...invalid, ...sent].find((r) => r.platform === id)!);
}

export function statusFrom(results: { ok: boolean }[]): PostStatus {
  const ok = results.filter((r) => r.ok).length;
  return ok === results.length ? "published" : ok === 0 ? "failed" : "partial";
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
