// One place to read configuration. Accepts the variable names Supabase's
// Vercel integration creates as well as the ones in .env.example.
const pick = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.trim()) ?? "";

export const env = {
  onVercel: !!process.env.VERCEL,
  supabaseUrl: pick("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"),
  // Server-only secret: bypasses row-level security. Never send to the browser.
  supabaseServiceKey: pick("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"),
  // Public by design (it's in every Supabase web app); used only as the
  // `apikey` header on signed uploads.
  supabaseAnonKey: pick("SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_PUBLISHABLE_KEY"),
  uploadPostKey: pick("UPLOAD_POST_API_KEY"),
  // The Upload-Post profile all your social accounts are connected to.
  uploadPostUser: pick("UPLOAD_POST_USER") || "socialpipeline",
  uploadPostWebhookSecret: pick("UPLOAD_POST_WEBHOOK_SECRET"),
  facebookPageId: pick("FACEBOOK_PAGE_ID"),
  pinterestBoardId: pick("PINTEREST_BOARD_ID"),
  // Alerts: a Discord or Slack incoming-webhook URL, and/or a Telegram bot.
  alertWebhookUrl: pick("ALERT_WEBHOOK_URL"),
  telegramBotToken: pick("TELEGRAM_BOT_TOKEN"),
  telegramChatId: pick("TELEGRAM_CHAT_ID"),
  cronSecret: pick("CRON_SECRET"),
};

export const supabaseConfigured = () => !!(env.supabaseUrl && env.supabaseServiceKey);
export const uploadPostConfigured = () => !!env.uploadPostKey;

/** Why storage can't work here, or null if it can. */
export function storageProblem(): string | null {
  if (supabaseConfigured()) return null;
  if (env.onVercel) {
    const missing = [!env.supabaseUrl && "SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)", !env.supabaseServiceKey && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean).join(" and ");
    return `Storage isn't set up on Vercel: add ${missing} in Vercel → Settings → Environment Variables, then redeploy.`;
  }
  return null; // local dev uses data/
}
