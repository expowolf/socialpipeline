// Upload-Post unified API (https://docs.upload-post.com). One request publishes
// to many platforms. Endpoints: POST /api/upload (video), /api/upload_photos,
// /api/upload_text. Auth header: "Authorization: Apikey <key>".
import path from "path";
import { LOCAL_PREFIX, loadMedia } from "./media";
import type { MediaItem } from "./platforms";
import type { PublishResult } from "./adapters";

// Override only for local testing against a mock server.
const BASE = process.env.UPLOAD_POST_BASE_URL ?? "https://api.upload-post.com";

export const uploadPostConfigured = () => !!(process.env.UPLOAD_POST_API_KEY && process.env.UPLOAD_POST_USER);

// Platforms Upload-Post accepts per endpoint (from its docs).
const TEXT_OK = new Set(["linkedin", "x", "facebook", "threads", "bluesky"]);
const PHOTO_OK = new Set(["tiktok", "instagram", "linkedin", "facebook", "x", "threads", "pinterest", "bluesky"]);

export interface BatchItem {
  platform: string; // our id == Upload-Post's value (instagram, tiktok, youtube, x, ...)
  caption: string;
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

export async function publishViaUploadPost(
  items: BatchItem[],
  media: MediaItem[],
  idempotencyKey: string
): Promise<PublishResult[]> {
  const fail = (error: string) => items.map((i) => ({ platform: i.platform, ok: false, error }));
  const videos = media.filter((m) => m.kind === "video");
  const images = media.filter((m) => m.kind === "image");
  const endpoint = videos.length ? "/api/upload" : images.length ? "/api/upload_photos" : "/api/upload_text";
  const allowed = videos.length ? null : images.length ? PHOTO_OK : TEXT_OK;

  const unsupported = allowed ? items.filter((i) => !allowed.has(i.platform)) : [];
  const send = items.filter((i) => !unsupported.includes(i));
  const out: PublishResult[] = unsupported.map((i) => ({
    platform: i.platform, ok: false, error: "Not supported for this media type via Upload-Post",
  }));
  if (!send.length) return out;

  const form = new FormData();
  form.append("user", process.env.UPLOAD_POST_USER!);
  for (const i of send) form.append("platform[]", i.platform);
  // Default text, plus a per-platform override ("<platform>_title") for each.
  form.append("title", send[0].caption);
  for (const i of send) form.append(`${i.platform}_title`, i.caption);
  if (process.env.FACEBOOK_PAGE_ID) form.append("facebook_page_id", process.env.FACEBOOK_PAGE_ID);
  if (process.env.PINTEREST_BOARD_ID) form.append("pinterest_board_id", process.env.PINTEREST_BOARD_ID);
  if (videos.length) await appendMedia(form, "video", videos[0]);
  for (const m of images) await appendMedia(form, "photos[]", m);

  let res: Response;
  try {
    res = await fetch(BASE + endpoint, {
      method: "POST",
      headers: { Authorization: `Apikey ${process.env.UPLOAD_POST_API_KEY}`, "Idempotency-Key": idempotencyKey },
      body: form,
    });
  } catch (e: any) {
    return [...out, ...fail(`Upload-Post unreachable: ${e?.cause?.message ?? e?.message ?? e}`).filter((r) => send.some((s) => s.platform === r.platform))];
  }
  const body: any = await res.json().catch(() => ({}));

  if (!res.ok || body.success === false) {
    const msg = body.message ?? body.error ?? `Upload-Post error ${res.status}`;
    return [...out, ...send.map((i) => ({ platform: i.platform, ok: false, error: msg }))];
  }
  // Uploads over ~59s switch to background processing and return a request_id.
  if (body.request_id && !body.results) {
    return [...out, ...send.map((i) => ({ platform: i.platform, ok: true, pending: body.request_id }))];
  }
  return [
    ...out,
    ...send.map((i) => {
      const r = body.results?.[i.platform];
      if (!r) return { platform: i.platform, ok: false, error: "No result returned" };
      return r.success
        ? { platform: i.platform, ok: true, url: r.url }
        : { platform: i.platform, ok: false, error: r.error ?? "Failed" };
    }),
  ];
}
