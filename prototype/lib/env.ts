// One place to read configuration. Accepts the variable names Supabase's
// Vercel integration creates as well as the ones in .env.example.
/** Trim and strip quotes people often paste around values ("https://..." or 'eyJ...'). */
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^(['"])(.*)\1$/, "$2").trim();
const pick = (...names: string[]) => names.map((n) => clean(process.env[n])).find(Boolean) ?? "";

export const env = {
  onVercel: !!process.env.VERCEL,
  supabaseUrl: pick("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_PROJECT_URL"),
  // Server-only secret: bypasses row-level security. Never send to the browser.
  supabaseServiceKey: pick("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_KEY", "SUPABASE_SERVICE_ROLE"),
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

/** Names (never values) of every Supabase-looking variable this deployment can see. */
export function supabaseVarNames() {
  return Object.keys(process.env).filter((k) => /SUPABASE/i.test(k) && clean(process.env[k])).sort();
}

/** Why storage can't work here, or null if it can. */
export function storageProblem(): string | null {
  if (supabaseConfigured()) {
    if (!/^https:\/\/.+/.test(env.supabaseUrl)) return `The Supabase URL should look like https://xxxx.supabase.co (got "${env.supabaseUrl.slice(0, 40)}").`;
    if (env.supabaseServiceKey === env.supabaseAnonKey) return "The service-role key is set to the anon (public) key. Use the service_role / secret key from Supabase → Project Settings → API.";
    return null;
  }
  if (!env.onVercel) return null; // local dev uses data/
  const missing = [!env.supabaseUrl && "SUPABASE_URL", !env.supabaseServiceKey && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean).join(" and ");
  const seen = supabaseVarNames();
  const where = process.env.VERCEL_ENV ? ` (${process.env.VERCEL_ENV})` : "";
  return `Storage isn't set up: this deployment${where} can't see ${missing}. ` +
    (seen.length ? `Supabase variables it does see: ${seen.join(", ")}. ` : "It sees no Supabase variables at all. ") +
    `Add ${missing} in Vercel → Settings → Environment Variables with "Production" ticked, then Deployments → ⋯ → Redeploy.`;
}
