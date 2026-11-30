// Per-platform rules, in one place, so the composer can warn BEFORE posting.
export type MediaKind = "image" | "video";

export interface MediaItem {
  url: string; // public URL (Supabase) or /api/uploads/local/... (dev)
  kind: MediaKind;
  name: string;
  size: number; // bytes
  type: string; // MIME type
  duration?: number; // seconds (video), read in the browser before upload
  width?: number; // pixels
  height?: number;
}

export interface Draft {
  caption: string;
  captions?: Record<string, string>; // optional per-platform override
  media: MediaItem[];
}

export interface Platform {
  id: string;
  name: string;
  short: string; // 2-letter badge
  color: string; // chart/legend color (badges use the real logos)
  maxChars: number;
  mediaRequired: boolean;
  maxImages: number; // 0 = no photos
  maxVideos: number; // 0 = no videos
  /** Video limits from Upload-Post's "Video Format Requirements" (docs.upload-post.com/api/video-requirements). */
  video?: { minSec?: number; maxSec?: number; maxMB?: number; minRatio?: number; maxRatio?: number };
}

export const PLATFORMS: Platform[] = [
  { id: "instagram", name: "Instagram", short: "IG", color: "#E1306C", maxChars: 2200, mediaRequired: true, maxImages: 10, maxVideos: 1, video: { minSec: 3, maxSec: 900, maxMB: 300 } },
  { id: "tiktok", name: "TikTok", short: "TT", color: "#25F4EE", maxChars: 2200, mediaRequired: true, maxImages: 0, maxVideos: 1, video: { minSec: 3, maxSec: 600, maxMB: 3000 } },
  { id: "youtube", name: "YouTube Shorts", short: "YT", color: "#FF0000", maxChars: 100, mediaRequired: true, maxImages: 0, maxVideos: 1, video: { maxMB: 256000 } },
  { id: "x", name: "X", short: "X", color: "#2f3140", maxChars: 280, mediaRequired: false, maxImages: 4, maxVideos: 1, video: { maxSec: 1200, maxMB: 8000 } },
  { id: "threads", name: "Threads", short: "TH", color: "#747274", maxChars: 500, mediaRequired: false, maxImages: 10, maxVideos: 1, video: { maxSec: 300, maxMB: 1000 } },
  { id: "facebook", name: "Facebook Page", short: "FB", color: "#1877F2", maxChars: 63206, mediaRequired: false, maxImages: 10, maxVideos: 1, video: { maxSec: 14400, maxMB: 10000 } },
  { id: "linkedin", name: "LinkedIn", short: "IN", color: "#0A66C2", maxChars: 3000, mediaRequired: false, maxImages: 9, maxVideos: 1, video: { minSec: 3, maxSec: 1800, maxMB: 500, minRatio: 1 / 2.4, maxRatio: 2.4 } },
  { id: "pinterest", name: "Pinterest", short: "PI", color: "#E60023", maxChars: 500, mediaRequired: true, maxImages: 1, maxVideos: 1, video: { minSec: 4, maxSec: 900, maxMB: 2000, minRatio: 1 / 2, maxRatio: 1.91 } },
  { id: "bluesky", name: "Bluesky", short: "BS", color: "#1185FE", maxChars: 300, mediaRequired: false, maxImages: 4, maxVideos: 1, video: { minSec: 1, maxSec: 600, maxMB: 300 } },
];

export const platformById = (id: string) => PLATFORMS.find((p) => p.id === id);

// Count user-visible characters (an emoji = 1), not UTF-16 code units.
export function charCount(text: string): number {
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return [...seg.segment(text)].length;
}

export const captionFor = (d: Draft, platformId: string) => d.captions?.[platformId] ?? d.caption;

export function validate(p: Platform, d: Draft): string[] {
  const errors: string[] = [];
  const caption = captionFor(d, p.id);
  const n = charCount(caption);
  const images = d.media.filter((m) => m.kind === "image").length;
  const videos = d.media.filter((m) => m.kind === "video").length;

  if (n > p.maxChars) errors.push(`${n}/${p.maxChars} characters`);
  if (!caption.trim() && !d.media.length) errors.push("Empty post");
  if (p.mediaRequired && !d.media.length) errors.push(p.maxImages ? "Needs a photo or video" : "Needs a video");
  if (images && videos) errors.push("Can't mix photos and videos");
  else if (images > p.maxImages) errors.push(p.maxImages ? `Max ${p.maxImages} photo${p.maxImages > 1 ? "s" : ""}` : "Videos only");
  else if (videos > p.maxVideos) errors.push(p.maxVideos ? `Max ${p.maxVideos} video` : "No video support yet");

  // Pre-flight: the video's real length, size and shape vs this platform's limits.
  const v = d.media.find((m) => m.kind === "video");
  if (v && p.video) {
    const L = p.video, mb = v.size / 1048576;
    if (L.maxMB && mb > L.maxMB) errors.push(`Video is ${fmtMB(mb)}, max ${fmtMB(L.maxMB)}`);
    if (v.duration !== undefined) {
      if (L.maxSec && v.duration > L.maxSec + 0.5) errors.push(`Video is ${fmtDur(v.duration)}, max ${fmtDur(L.maxSec)} (trim ${fmtDur(v.duration - L.maxSec)})`);
      if (L.minSec && v.duration < L.minSec) errors.push(`Video is ${fmtDur(v.duration)}, min ${fmtDur(L.minSec)}`);
    }
    if (v.width && v.height && (L.minRatio || L.maxRatio)) {
      const r = v.width / v.height;
      if ((L.minRatio && r < L.minRatio) || (L.maxRatio && r > L.maxRatio)) errors.push(`Shape ${v.width}×${v.height} isn't accepted here`);
    }
  }
  return errors;
}

/** Soft issues: the post will still go out, but maybe not the way you expect. */
export function warnings(p: Platform, d: Draft): string[] {
  const out: string[] = [];
  const v = d.media.find((m) => m.kind === "video");
  if (!v) return out;
  const vertical = v.width && v.height ? v.height > v.width : undefined;
  if (p.id === "youtube") {
    if (v.duration && v.duration > 180) out.push("Over 3 min: posts as a normal video, not a Short");
    if (vertical === false) out.push("Not vertical: YouTube may not treat it as a Short");
  }
  if (p.id === "facebook" && v.duration && v.duration > 90) out.push("Over 90 s: posts as a Page video, not a Reel");
  if ((p.id === "tiktok" || p.id === "instagram") && vertical === false) out.push("Horizontal video: 9:16 vertical looks best here");
  return out;
}

const fmtMB = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toFixed(mb >= 10000 ? 0 : 1)} GB` : `${Math.round(mb)} MB`);
export function fmtDur(sec: number) {
  const s = Math.round(sec);
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min` : `${s} s`;
}
