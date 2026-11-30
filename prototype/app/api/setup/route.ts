// Self-test for a deployment: checks every piece posting depends on and says
// exactly how to fix what's broken. Read-only except for a tiny test file and a
// test draft row, both deleted again.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { alertsConfigured } from "@/lib/alerts";
import { env, storageProblem, supabaseConfigured, uploadPostConfigured } from "@/lib/env";
import { getAccounts, uploadPostMe } from "@/lib/uploadpost";

export const dynamic = "force-dynamic";

type Check = { id: string; label: string; ok: boolean | null; detail: string; fix?: string };
// 1x1 transparent PNG
const PNG = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="), (c) => c.charCodeAt(0));

export async function GET() {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);

  // 1. Storage configuration
  const problem = storageProblem();
  add({
    id: "storage-config", label: "Storage configured",
    ok: problem ? false : supabaseConfigured() ? true : null,
    detail: supabaseConfigured() ? `Supabase at ${new URL(env.supabaseUrl).host}` : problem ?? "Local files (development only; won't work on Vercel)",
    fix: problem ?? undefined,
  });

  if (supabaseConfigured()) {
    const db = createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false } });

    // 2. Database tables (+ the draft status the posts table must allow)
    const id = crypto.randomUUID();
    const ins = await db.from("posts").insert({ id, draft: { caption: "setup test", media: [] }, platforms: [], status: "draft", results: [] });
    if (!ins.error) await db.from("posts").delete().eq("id", id);
    const meta = await db.from("app_meta").select("key").limit(1);
    const dbErr = ins.error?.message ?? meta.error?.message;
    add({
      id: "database", label: "Database tables", ok: !dbErr,
      detail: dbErr ?? "posts and app_meta work (test draft written and deleted)",
      fix: dbErr ? "Open Supabase → SQL Editor, paste all of supabase/schema.sql and click Run." : undefined,
    });

    // 3. Storage round-trip, using exactly the request the browser sends
    const path = `setup-test/${id}.png`;
    let step = "create signed upload URL";
    try {
      const bucket = db.storage.from("media");
      const signed = await bucket.createSignedUploadUrl(path);
      if (signed.error) throw new Error(signed.error.message);
      step = "upload (browser-style request)";
      const form = new FormData();
      form.append("cacheControl", "3600");
      form.append("", new Blob([PNG], { type: "image/png" }), "test.png");
      const headers: Record<string, string> = { "x-upsert": "false" };
      if (env.supabaseAnonKey) Object.assign(headers, { apikey: env.supabaseAnonKey, Authorization: `Bearer ${env.supabaseAnonKey}` });
      const put = await fetch(signed.data.signedUrl, { method: "PUT", body: form, headers });
      if (!put.ok) throw new Error(`HTTP ${put.status}: ${(await put.text()).slice(0, 200)}`);
      step = "read back the public URL";
      const pub = await fetch(bucket.getPublicUrl(path).data.publicUrl, { cache: "no-store" });
      if (!pub.ok) throw new Error(`HTTP ${pub.status}: the bucket isn't public, so platforms can't fetch your media`);
      await bucket.remove([path]);
      add({ id: "storage", label: "Photo/video uploads", ok: true, detail: "Test file uploaded the way the browser does it, read back publicly, then deleted" });
    } catch (e: any) {
      const msg = String(e.message);
      add({
        id: "storage", label: "Photo/video uploads", ok: false, detail: `Failed at "${step}": ${msg}`,
        fix: /not found/i.test(msg) ? 'Run supabase/schema.sql to create the public "media" bucket.'
          : /apikey|jwt|unauthor|401|403/i.test(msg) ? "Add NEXT_PUBLIC_SUPABASE_ANON_KEY (Supabase → Project Settings → API) in Vercel and redeploy."
          : /public/i.test(msg) ? 'In Supabase → Storage → media → Edit bucket, turn on "Public bucket".'
          : "Check the Supabase URL and keys in Vercel's environment variables.",
      });
    }
  }

  // 4. Upload-Post (the social logins + publishing)
  if (!uploadPostConfigured()) {
    add({ id: "uploadpost", label: "Upload-Post API key", ok: false, detail: "Not set: every platform is simulated",
      fix: "Sign up at upload-post.com → API Keys → create a key, then add UPLOAD_POST_API_KEY in Vercel and redeploy." });
  } else {
    try {
      const me = await uploadPostMe();
      add({ id: "uploadpost", label: "Upload-Post API key", ok: true, detail: `Valid${me?.plan ? ` (plan: ${me.plan})` : ""}` });
      const accounts = await getAccounts();
      const live = (accounts ?? []).filter((a) => a.connected && !a.reauthRequired);
      const expired = (accounts ?? []).filter((a) => a.reauthRequired);
      add({
        id: "accounts", label: "Social accounts connected", ok: live.length ? (expired.length ? null : true) : false,
        detail: accounts === null ? `Profile "${env.uploadPostUser}" not created yet` : `${live.length} connected${expired.length ? `, ${expired.length} need reconnecting (${expired.map((a) => a.platform).join(", ")})` : ""}`,
        fix: live.length && !expired.length ? undefined : "Open the Connections page and click Connect on each platform.",
      });
    } catch (e: any) {
      add({ id: "uploadpost", label: "Upload-Post API key", ok: false, detail: e.message, fix: "Check UPLOAD_POST_API_KEY in Vercel (no spaces or quotes), then redeploy." });
    }
  }

  // 5. Scheduler + alerts
  add({
    id: "cron", label: "Scheduler", ok: env.cronSecret ? null : null,
    detail: "Scheduled posts go out when something calls /api/cron. An open tab does this every 30 s.",
    fix: "For posts to go out with every tab closed, create a free job at cron-job.org that calls https://YOUR-SITE/api/cron every minute" + (env.cronSecret ? ' with header "Authorization: Bearer <CRON_SECRET>".' : "."),
  });
  add({
    id: "alerts", label: "Failure alerts", ok: alertsConfigured() ? true : null,
    detail: alertsConfigured() ? "Configured" : "Not set: failures only show in the app",
    fix: alertsConfigured() ? undefined : "Add ALERT_WEBHOOK_URL (a Discord or Slack incoming-webhook URL), or TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID.",
  });

  add({
    id: "ai", label: "AI caption adaptation", ok: process.env.ANTHROPIC_API_KEY ? true : null,
    detail: process.env.ANTHROPIC_API_KEY ? `On (model: ${process.env.CAPTION_MODEL || "claude-opus-5-5"})` : "Off: the Adapt button needs a key",
    fix: process.env.ANTHROPIC_API_KEY ? undefined : "Create a key at console.anthropic.com → API Keys, add ANTHROPIC_API_KEY in Vercel and redeploy. Optional: CAPTION_MODEL=claude-haiku-5-5 for the cheapest option.",
  });

  return NextResponse.json({ checks, ready: checks.every((c) => c.ok !== false) });
}
