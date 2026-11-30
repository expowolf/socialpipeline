import { NextResponse } from "next/server";
import { alertsConfigured, sendAlert } from "@/lib/alerts";

export const dynamic = "force-dynamic";

export async function POST() {
  if (!alertsConfigured()) return NextResponse.json({ error: "Set ALERT_WEBHOOK_URL, or TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID" }, { status: 400 });
  const r = await sendAlert("Test alert. If you can read this, failure alerts will reach you here.");
  return r.sent ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "The alert channel rejected the message. Check the URL / bot token." }, { status: 502 });
}
