// Step 1 of an upload: the browser asks where to send a file.
// Supabase -> a signed upload URL, so the browser uploads DIRECTLY to Supabase
// Storage (Vercel caps request bodies at ~4.5 MB, far too small for video).
// Local dev -> our own PUT endpoint that writes to data/uploads.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { env, storageProblem, supabaseConfigured } from "@/lib/env";
import { LOCAL_PREFIX } from "@/lib/media";

export const dynamic = "force-dynamic";
export const BUCKET = "media";
// Supabase's free plan caps files at 50 MB. Raise MAX_UPLOAD_MB if you raise that.
const MAX_MB = Number(process.env.MAX_UPLOAD_MB ?? 50);

export async function POST(req: Request) {
  const { name, type, size } = (await req.json()) as { name: string; type: string; size: number };
  if (!/^(image|video)\//.test(type ?? "")) {
    return NextResponse.json({ error: `Only photos and videos (got "${type || "unknown type"}")` }, { status: 400 });
  }
  if (!(size > 0) || size > MAX_MB * 1024 * 1024) {
    return NextResponse.json({ error: `Files must be under ${MAX_MB} MB (this one is ${(size / 1048576).toFixed(1)} MB)` }, { status: 400 });
  }
  const problem = storageProblem();
  if (problem) return NextResponse.json({ error: problem }, { status: 500 });

  const safe = (name || "file").replace(/[^\w.\-]+/g, "_").slice(-80);
  const objectPath = `${crypto.randomUUID()}/${safe}`;

  if (supabaseConfigured()) {
    const db = createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false } });
    const bucket = db.storage.from(BUCKET);
    const { data, error } = await bucket.createSignedUploadUrl(objectPath);
    if (error) {
      const hint = /not found/i.test(error.message) ? ' Run supabase/schema.sql in the Supabase SQL Editor to create the "media" bucket.' : "";
      return NextResponse.json({ error: `Storage: ${error.message}.${hint}` }, { status: 500 });
    }
    return NextResponse.json({
      mode: "supabase",
      uploadUrl: data.signedUrl,
      // Public anon key (safe to expose); sent as `apikey` like supabase-js does.
      apiKey: env.supabaseAnonKey || null,
      publicUrl: bucket.getPublicUrl(objectPath).data.publicUrl,
    });
  }
  const url = LOCAL_PREFIX + objectPath;
  return NextResponse.json({ mode: "local", uploadUrl: url, publicUrl: url });
}
