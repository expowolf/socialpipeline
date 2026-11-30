// Platform logos, white on each brand's color. Icons from Simple Icons (CC0),
// used only to show which network a post goes to. LinkedIn isn't in Simple
// Icons (removed at LinkedIn's request), so its "in" mark is drawn here.
import { siBluesky, siFacebook, siInstagram, siPinterest, siThreads, siTiktok, siX, siYoutube } from "simple-icons";
import { platformById } from "@/lib/platforms";
import { cn } from "@/lib/utils";

const LINKEDIN_PATH =
  "M5 8.5h3.4V19H5zM6.7 3.6a1.95 1.95 0 1 1 0 3.9 1.95 1.95 0 0 1 0-3.9zM10.6 8.5h3.25v1.45h.05c.45-.85 1.56-1.75 3.2-1.75 3.43 0 4.06 2.25 4.06 5.18V19h-3.38v-5.1c0-1.22-.02-2.78-1.7-2.78-1.7 0-1.96 1.33-1.96 2.7V19h-3.4z";

export const PLATFORM_ICON: Record<string, { path: string; bg: string }> = {
  instagram: { path: siInstagram.path, bg: "linear-gradient(135deg,#feda75 0%,#fa7e1e 25%,#d62976 55%,#962fbf 80%,#4f5bd5 100%)" },
  tiktok: { path: siTiktok.path, bg: "#000000" },
  youtube: { path: siYoutube.path, bg: "#FF0000" },
  x: { path: siX.path, bg: "#000000" },
  threads: { path: siThreads.path, bg: "#000000" },
  facebook: { path: siFacebook.path, bg: "#0866FF" },
  linkedin: { path: LINKEDIN_PATH, bg: "#0A66C2" },
  pinterest: { path: siPinterest.path, bg: "#BD081C" },
  bluesky: { path: siBluesky.path, bg: "#1185FE" },
};

/** Just the glyph, in currentColor. */
export function PlatformIcon({ id, className }: { id: string; className?: string }) {
  const icon = PLATFORM_ICON[id];
  if (!icon) return null;
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4", className)} fill="currentColor" aria-hidden>
      <path d={icon.path} />
    </svg>
  );
}

/** Rounded brand-colored tile with the white logo. */
export function PlatformBadge({ id, className }: { id: string; className?: string }) {
  const p = platformById(id);
  const icon = PLATFORM_ICON[id];
  return (
    <span
      title={p?.name ?? id}
      role="img"
      aria-label={p?.name ?? id}
      className={cn("grid size-6 shrink-0 place-items-center rounded-md text-white", className)}
      style={{ background: icon?.bg ?? "#666" }}
    >
      {icon ? <PlatformIcon id={id} className="size-[58%]" /> : <span className="text-[10px] font-bold">{id.slice(0, 2).toUpperCase()}</span>}
    </span>
  );
}
