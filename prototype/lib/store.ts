// Post storage. With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set, posts live
// in Supabase (needed on Vercel, whose disk is read-only). Without them, a
// local JSON file in data/ is used so you can develop offline.
import { promises as fs } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { env, storageProblem, supabaseConfigured } from "./env";
import type { PublishResult } from "./adapters";
import type { Draft } from "./platforms";

export type PostStatus = "draft" | "scheduled" | "publishing" | "published" | "partial" | "failed" | "cancelled";

export interface Post {
  id: string;
  createdAt: string;
  scheduledAt: string | null; // ISO UTC; null = posted immediately
  draft: Draft;
  platforms: string[];
  status: PostStatus;
  results: PublishResult[];
}

export interface Store {
  list(): Promise<Post[]>;
  get(id: string): Promise<Post | null>;
  /** Update only if the post's status is one of `onlyIf`; returns the new post or null. */
  update(id: string, fields: Partial<Omit<Post, "id" | "createdAt">>, onlyIf: PostStatus[]): Promise<Post | null>;
  /** Hard-delete, only drafts. Returns false if it wasn't a draft. */
  removeDraft(id: string): Promise<boolean>;
  insert(p: Post): Promise<void>;
  /** Atomically flip due "scheduled" posts to "publishing" and return them. */
  claimDue(now: Date): Promise<Post[]>;
  finish(id: string, status: PostStatus, results: PublishResult[]): Promise<void>;
  /** Returns false if the post wasn't scheduled (already sent or missing). */
  cancel(id: string): Promise<boolean>;
  /** Small key/value settings (alert de-duplication, last health check). */
  getMeta<T = unknown>(key: string): Promise<T | null>;
  setMeta(key: string, value: unknown): Promise<void>;
}

// ---------- Supabase ----------
type Row = {
  id: string; created_at: string; scheduled_at: string | null; draft: Draft;
  platforms: string[]; status: PostStatus; results: PublishResult[];
};
const fromRow = (r: Row): Post => ({
  id: r.id, createdAt: r.created_at, scheduledAt: r.scheduled_at, draft: r.draft,
  platforms: r.platforms, status: r.status, results: r.results,
});

function supabaseStore(url: string, key: string): Store {
  // Service-role key: server only. Never send it to the browser.
  const db = createClient(url, key, { auth: { persistSession: false } });
  const check = <T>(res: { data: T; error: { message: string } | null }) => {
    if (res.error) throw new Error(`Supabase: ${res.error.message}`);
    return res.data;
  };
  return {
    async list() {
      const rows = check(await db.from("posts").select("*").order("created_at", { ascending: false }).limit(500));
      return (rows as Row[]).map(fromRow);
    },
    async get(id) {
      const rows = check(await db.from("posts").select("*").eq("id", id).limit(1));
      return (rows as Row[])[0] ? fromRow((rows as Row[])[0]) : null;
    },
    async update(id, f, onlyIf) {
      const patch: Partial<Row> = {};
      if (f.scheduledAt !== undefined) patch.scheduled_at = f.scheduledAt;
      if (f.draft) patch.draft = f.draft;
      if (f.platforms) patch.platforms = f.platforms;
      if (f.status) patch.status = f.status;
      if (f.results) patch.results = f.results;
      // The status filter makes this atomic: an edit can't race the scheduler.
      const rows = check(await db.from("posts").update(patch).eq("id", id).in("status", onlyIf).select("*"));
      return (rows as Row[])[0] ? fromRow((rows as Row[])[0]) : null;
    },
    async removeDraft(id) {
      const rows = check(await db.from("posts").delete().eq("id", id).eq("status", "draft").select("id"));
      return (rows as unknown[]).length > 0;
    },
    async insert(p) {
      check(await db.from("posts").insert({
        id: p.id, created_at: p.createdAt, scheduled_at: p.scheduledAt, draft: p.draft,
        platforms: p.platforms, status: p.status, results: p.results,
      }));
    },
    async claimDue(now) {
      // UPDATE ... WHERE status='scheduled' is atomic in Postgres: if two runs
      // overlap, each row is claimed by only one of them.
      const rows = check(await db.from("posts").update({ status: "publishing" })
        .eq("status", "scheduled").lte("scheduled_at", now.toISOString()).select("*"));
      return (rows as Row[]).map(fromRow);
    },
    async finish(id, status, results) {
      check(await db.from("posts").update({ status, results }).eq("id", id));
    },
    async getMeta(key) {
      const rows = check(await db.from("app_meta").select("value").eq("key", key).limit(1));
      return ((rows as { value: unknown }[])[0]?.value ?? null) as never;
    },
    async setMeta(key, value) {
      check(await db.from("app_meta").upsert({ key, value, updated_at: new Date().toISOString() }));
    },
    async cancel(id) {
      const rows = check(await db.from("posts").update({ status: "cancelled" })
        .eq("id", id).eq("status", "scheduled").select("id"));
      return (rows as unknown[]).length > 0;
    },
  };
}

// ---------- Local JSON file (dev only) ----------
function fileStore(): Store {
  const FILE = path.join(process.cwd(), "data", "posts.json");
  const META = path.join(process.cwd(), "data", "meta.json");
  const read = async (): Promise<Post[]> => {
    try { return JSON.parse(await fs.readFile(FILE, "utf8")); }
    catch (e: any) { if (e?.code === "ENOENT") return []; throw e; }
  };
  const write = async (posts: Post[]) => {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, JSON.stringify(posts.slice(0, 500), null, 2));
  };
  return {
    list: read,
    async get(id) { return (await read()).find((p) => p.id === id) ?? null; },
    async update(id, f, onlyIf) {
      const all = await read();
      const p = all.find((x) => x.id === id);
      if (!p || !onlyIf.includes(p.status)) return null;
      Object.assign(p, Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)));
      await write(all);
      return p;
    },
    async removeDraft(id) {
      const all = await read();
      const i = all.findIndex((p) => p.id === id && p.status === "draft");
      if (i < 0) return false;
      all.splice(i, 1);
      await write(all);
      return true;
    },
    async insert(p) { const all = await read(); all.unshift(p); await write(all); },
    async claimDue(now) {
      const all = await read();
      const due = all.filter((p) => p.status === "scheduled" && p.scheduledAt && new Date(p.scheduledAt) <= now);
      due.forEach((p) => (p.status = "publishing"));
      if (due.length) await write(all);
      return due;
    },
    async finish(id, status, results) {
      const all = await read();
      const p = all.find((x) => x.id === id);
      if (p) Object.assign(p, { status, results });
      await write(all);
    },
    async getMeta(key) {
      try { return (JSON.parse(await fs.readFile(META, "utf8"))[key] ?? null) as never; } catch { return null; }
    },
    async setMeta(key, value) {
      let all: Record<string, unknown> = {};
      try { all = JSON.parse(await fs.readFile(META, "utf8")); } catch {}
      all[key] = value;
      await fs.mkdir(path.dirname(META), { recursive: true });
      await fs.writeFile(META, JSON.stringify(all, null, 2));
    },
    async cancel(id) {
      const all = await read();
      const p = all.find((x) => x.id === id);
      if (p?.status !== "scheduled") return false;
      p.status = "cancelled";
      await write(all);
      return true;
    },
  };
}

/** A store that fails every call with a clear setup message (e.g. on Vercel without Supabase). */
function brokenStore(message: string): Store {
  const fail = async (): Promise<never> => { throw new Error(message); };
  return { list: fail, get: fail, update: fail, removeDraft: fail, insert: fail, claimDue: fail, finish: fail, cancel: fail, getMeta: fail, setMeta: fail };
}

const problem = storageProblem();
export const store: Store = supabaseConfigured()
  ? supabaseStore(env.supabaseUrl, env.supabaseServiceKey)
  : problem ? brokenStore(problem) : fileStore();
