// Publishes due posts. Called every ~minute by: the open page (locally), or an
// external cron hitting this URL on Vercel. If CRON_SECRET is set, callers
// must send "Authorization: Bearer <CRON_SECRET>".
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { healthCheck, resolvePending, runDue } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = env.cronSecret;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const done = await runDue();
  const resolved = await resolvePending().catch(() => 0);
  const health = await healthCheck().catch((e) => ({ checked: false, issues: [String(e?.message ?? e)] }));
  return NextResponse.json({ published: done.length + resolved, done, resolved, health });
}
