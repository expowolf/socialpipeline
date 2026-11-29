import { NextResponse } from "next/server";
import { platformById, validate, type Draft } from "@/lib/platforms";
import { publishPost, statusFrom } from "@/lib/runner";
import { store, type Post } from "@/lib/store";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

interface Body {
  draft: Draft;
  platforms: string[];
  scheduledAt?: string | null;
  asDraft?: boolean; // save without publishing or scheduling
}

/** Checks the body; returns an error message or the resolved schedule time. */
function check(b: Body): string | { when: string | null } {
  if (!b?.draft || !Array.isArray(b.draft.media) || !Array.isArray(b.platforms)) return "Bad request";
  const when = b.scheduledAt ? new Date(b.scheduledAt) : null;
  if (when && isNaN(+when)) return "Invalid date";
  if (b.asDraft) return { when: when?.toISOString() ?? null }; // drafts may be incomplete
  if (!b.platforms.length) return "Pick at least one platform";
  const errors = b.platforms.flatMap((id) => {
    const p = platformById(id);
    return (p ? validate(p, b.draft) : ["Unknown platform"]).map((e) => `${p?.name ?? id}: ${e}`);
  });
  if (errors.length) return errors.join("; ");
  if (when && when.getTime() < Date.now() - 60_000) return "That time is in the past";
  return { when: when?.toISOString() ?? null };
}

async function publishNow(post: Post) {
  const results = await publishPost(post);
  const status = statusFrom(results);
  await store.finish(post.id, status, results);
  return { ...post, results, status };
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const post = await store.get(id);
    return post ? NextResponse.json(post) : bad("Not found", 404);
  }
  return NextResponse.json(await store.list());
}

// Create: draft, scheduled, or publish immediately.
export async function POST(req: Request) {
  const b = (await req.json()) as Body;
  const c = check(b);
  if (typeof c === "string") return bad(c);

  const post: Post = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    scheduledAt: c.when,
    draft: b.draft,
    platforms: b.platforms,
    status: b.asDraft ? "draft" : c.when ? "scheduled" : "publishing",
    results: [],
  };
  await store.insert(post); // saved first, so a crash mid-publish leaves a record
  return NextResponse.json(post.status === "publishing" ? await publishNow(post) : post);
}

// Edit a draft or a scheduled post (content, platforms, time), or turn it into
// a draft / scheduled post / immediate publish.
export async function PATCH(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("Missing id");
  const b = (await req.json()) as Body;
  const c = check(b);
  if (typeof c === "string") return bad(c);

  const status = b.asDraft ? "draft" : c.when ? "scheduled" : "publishing";
  const post = await store.update(
    id,
    { draft: b.draft, platforms: b.platforms, scheduledAt: c.when, status, results: [] },
    ["draft", "scheduled"] // can't edit something already sent or sending
  );
  if (!post) return bad("Only drafts and scheduled posts can be edited", 409);
  return NextResponse.json(status === "publishing" ? await publishNow(post) : post);
}

// Scheduled -> cancelled. Draft -> deleted.
export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return bad("Missing id");
  if (await store.removeDraft(id)) return NextResponse.json({ ok: true, deleted: true });
  if (await store.cancel(id)) return NextResponse.json({ ok: true, cancelled: true });
  return bad("Only drafts and scheduled posts can be removed", 404);
}
