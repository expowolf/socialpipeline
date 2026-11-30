// Alerts for the "Zero-Drop" guarantee: Discord / Slack incoming webhook and/or
// Telegram bot. Configure ALERT_WEBHOOK_URL, or TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID.
import { env } from "./env";
import { store } from "./store";

export const alertsConfigured = () => !!(env.alertWebhookUrl || (env.telegramBotToken && env.telegramChatId));

/** Sends `text` to every configured channel. `dedupeKey` suppresses repeats for `dedupeHours`. */
export async function sendAlert(text: string, opts: { dedupeKey?: string; dedupeHours?: number } = {}) {
  if (!alertsConfigured()) return { sent: false, reason: "No alert channel configured" };
  if (opts.dedupeKey) {
    const key = `alert:${opts.dedupeKey}`;
    const last = await store.getMeta<number>(key).catch(() => null);
    if (last && Date.now() - last < (opts.dedupeHours ?? 24) * 3600e3) return { sent: false, reason: "Already alerted recently" };
    await store.setMeta(key, Date.now()).catch(() => {});
  }
  const msg = `SocialPipeline: ${text}`;
  const jobs: Promise<Response>[] = [];
  if (env.alertWebhookUrl) {
    // `content` is Discord's field, `text` is Slack's; each ignores the other.
    jobs.push(fetch(env.alertWebhookUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: msg, text: msg }) }));
  }
  if (env.telegramBotToken && env.telegramChatId) {
    jobs.push(fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: env.telegramChatId, text: msg }),
    }));
  }
  const results = await Promise.allSettled(jobs);
  return { sent: results.some((r) => r.status === "fulfilled" && r.value.ok) };
}
