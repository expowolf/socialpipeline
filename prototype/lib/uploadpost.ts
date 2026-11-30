// Upload-Post unified API (https://docs.upload-post.com). It holds the OAuth
// logins for every social account (you connect them on its hosted page) and
// publishes to many platforms in one request.
//   Auth:     "Authorization: Apikey <key>"
//   Publish:  POST /api/upload (video) | /api/upload_photos | /api/upload_text
//   Profile:  GET/POST /api/uploadposts/users[/{username}]
//   Connect:  POST /api/uploadposts/users/generate-jwt -> { access_url }
import path from "path";
import { env } from "./env";
import { LOCAL_PREFIX, loadMedia } from "./media";
import type { MediaItem } from "./platforms";
import type { PublishResult } from "./adapters";

// Override only for local testing against a mock server.
const BASE = process.env.UPLOAD_POST_BASE_URL ?? "https://api.upload-post.com";

export { uploadPostConfigured } from "./env";

async function up<T = any>(p: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const res = await fetch(BASE + p, {
    ...init,
    headers: { Authorization: `Apikey ${env.uploadPostKey}`, ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...init.headers },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, body };
}
const errText = (b: any, status: number) => b?.message ?? b?.error ?? `Upload-Post error ${status}`;

/** Validates the API key; returns account email/plan. */
export async function uploadPostMe() {
  const { status, body } = await up("/api/uploadposts/me");
  if (status >= 300) throw new Error(errText(body, status));
  return body;
}

export interface Account {
  platform: string;
  connected: boolean;
  reauthRequired: boolean;
  handle?: string;
  displayName?: string;
  avatar?: string;
}

/** The creator's profile and the state of each connected social account. null = profile doesn't exist yet. */
export async function getAccounts(user = env.uploadPostUser): Promise<Account[] | null> {
  const { status, body } = await up(`/api/uploadposts/users/${encodeURIComponent(user)}`);
  if (status === 404) return null;
  if (status >= 300) throw new Error(errText(body, status));
  const social = (body?.profile?.social_accounts ?? {}) as Record<string, any>;
  return Object.entries(social).map(([platform, a]) => ({
    platform,
    connected: !!a && typeof a === "object",
    reauthRequired: !!(a && typeof a === "object" && a.reauth_required),
    handle: a?.handle ?? a?.username,
    displayName: a?.display_name,
    avatar: a?.social_images,
  }));
}

/** Creates the profile if it doesn't exist (idempotent). */
export async function ensureProfile(user = env.uploadPostUser) {
  if ((await getAccounts(user)) !== null) return;
  const { status, body } = await up("/api/uploadposts/users", { method: "POST", body: JSON.stringify({ username: user, display_name: "SocialPipeline" }) });
  if (status >= 300 && status !== 409) throw new Error(errText(body, status));
}

/** A single-use (48 h) link to Upload-Post's page where you log in to each social and connect it. */
export async function connectUrl(platforms: string[] | undefined, redirectUrl: string, user = env.uploadPostUser) {
  await ensureProfile(user);
  const { status, body } = await up("/api/uploadposts/users/generate-jwt", {
    method: "POST",
    body: JSON.stringify({
      username: user,
      redirect_url: redirectUrl,
      connect_title: "Connect your socials to SocialPipeline",
      show_calendar: false,
      ...(platforms?.length ? { platforms } : {}),
    }),
  });
  if (status >= 300 || !body?.access_url) throw new Error(errText(body, status));
  return body.access_url as string;
}

async function firstFacebookPage(user: string) {
  if (env.facebookPageId) return env.facebookPageId;
  const { body } = await up(`/api/uploadposts/facebook/pages?profile=${encodeURIComponent(user)}`);
  return (body?.pages?.[0]?.id as string) ?? null;
}
async function firstPinterestBoard(user: string) {
  if (env.pinterestBoardId) return env.pinterestBoardId;
  const { body } = await up(`/api/uploadposts/pinterest/boards?profile=${encodeURIComponent(user)}`);
  const boards = (body?.boards ?? []) as { id: string; privacy?: string }[];
  return (boards.find((b) => (b.privacy ?? "").toUpperCase() !== "SECRET") ?? boards[0])?.id ?? null; // secret boards can't take pins
}

// Platforms Upload-Post accepts per endpoint (from its docs).
const TEXT_OK = new Set(["linkedin", "x", "facebook", "threads", "bluesky"]);
const PHOTO_OK = new Set(["tiktok", "instagram", "linkedin", "facebook", "x", "threads", "pinterest", "bluesky"]);

export interface BatchItem {
  platform: string; // our id == Upload-Post's value
  caption: string; // already resolved for this platform
}

async function appendMedia(form: FormData, field: string, m: MediaItem) {
  if (m.url.startsWith(LOCAL_PREFIX)) {
    // Dev: the file is only on this computer, so attach the bytes.
    const bytes = await loadMedia(m.url);
    form.append(field, new Blob([bytes as BlobPart], { type: m.type }), path.basename(m.name));
  } else {
    form.append(field, m.url); // public URL; Upload-Post fetches it
  }
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function publishViaUploadPost(items: BatchItem[], media: MediaItem[], mainCaption: string, idempotencyKey: string): Promise<PublishResult[]> {
  const user = env.uploadPostUser;
  const videos = media.filter((m) => m.kind === "video");
  const images = media.filter((m) => m.kind === "image");
  const endpoint = videos.length ? "/api/upload" : images.length ? "/api/upload_photos" : "/api/upload_text";
  const allowed = videos.length ? null : images.length ? PHOTO_OK : TEXT_OK;

  const out: PublishResult[] = [];
  let send = items.filter((i) => {
    if (allowed && !allowed.has(i.platform)) { out.push({ platform: i.platform, ok: false, error: "Not supported for this media type" }); return false; }
    return true;
  });

  const form = new FormData();
  form.append("user", user);
  // Platforms that need a destination (Facebook page, Pinterest board).
  if (send.some((i) => i.platform === "facebook")) {
    const id = await firstFacebookPage(user);
    if (id) form.append("facebook_page_id", id);
    else { out.push({ platform: "facebook", ok: false, error: "No Facebook Page found: connect a Page, or set FACEBOOK_PAGE_ID" }); send = send.filter((i) => i.platform !== "facebook"); }
  }
  if (send.some((i) => i.platform === "pinterest")) {
    const id = await firstPinterestBoard(user);
    if (id) form.append("pinterest_board_id", id);
    else { out.push({ platform: "pinterest", ok: false, error: "No public Pinterest board found: create one, or set PINTEREST_BOARD_ID" }); send = send.filter((i) => i.platform !== "pinterest"); }
  }
  if (!send.length) return out;

  for (const i of send) form.append("platform[]", i.platform);
  // Default text, then the exact caption for each platform.
  form.append("title", clip(send.find((i) => i.platform !== "youtube")?.caption ?? mainCaption, 2200));
  for (const i of send) {
    if (i.platform === "youtube") {
      form.append("youtube_title", clip(i.caption, 100)); // YouTube titles max 100 chars
      form.append("youtube_description", mainCaption || i.caption);
    } else if (i.platform === "pinterest") {
      form.append("pinterest_title", clip(i.caption, 100));
      form.append("pinterest_description", clip(i.caption, 500));
    } else {
      form.append(`${i.platform}_title`, i.caption);
    }
  }
  if (videos.length) await appendMedia(form, "video", videos[0]);
  for (const m of images) await appendMedia(form, "photos[]", m);

  let status: number, body: any;
  try {
    ({ status, body } = await up(endpoint, { method: "POST", headers: { "Idempotency-Key": idempotencyKey }, body: form }));
  } catch (e: any) {
    return [...out, ...send.map((i) => ({ platform: i.platform, ok: false, error: `Upload-Post unreachable: ${e?.cause?.message ?? e?.message ?? e}` }))];
  }
  if (status >= 300 || body?.success === false) {
    return [...out, ...send.map((i) => ({ platform: i.platform, ok: false, error: errText(body, status) }))];
  }
  // Uploads over ~59 s continue in the background and return a request_id.
  if (body?.request_id && !body?.results) {
    return [...out, ...send.map((i) => ({ platform: i.platform, ok: true, pending: body.request_id }))];
  }
  return [
    ...out,
    ...send.map((i) => {
      const r = body?.results?.[i.platform];
      if (!r) return { platform: i.platform, ok: false, error: "No result returned" };
      return r.success ? { platform: i.platform, ok: true, url: r.url } : { platform: i.platform, ok: false, error: r.error ?? "Failed" };
    }),
  ];
}

/** Final per-platform results of a background upload (GET /api/uploadposts/status). */
export async function uploadStatus(requestId: string) {
  const { status, body } = await up(`/api/uploadposts/status?request_id=${encodeURIComponent(requestId)}`);
  if (status >= 300) throw new Error(errText(body, status));
  return body as { status: string; results?: { platform: string; success: boolean; url?: string; error?: string; post_url?: string }[] };
}
