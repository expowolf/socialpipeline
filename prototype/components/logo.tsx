// SocialPipeline logos, redrawn from the hand sketch (docs/logo-sketch.jpg).
// The SP monogram is a custom SVG (no font has an S whose tail loops into a P):
// a tall looping S, its bottom curl becomes the P's bowl, and a straight P stem
// cuts down through it. Monoline strokes, like the pencil drawing.
// Script lettering: Sacramento (monoline cursive). Caps: Antonio Thin.
import { cn } from "@/lib/utils";

const INK = "#2f3140";
const VIOLET = "#7c90a0";
const script = { fontFamily: "var(--font-logo-script)" } as const;
const caps = { fontFamily: "var(--font-logo-caps)" } as const;

/** The SP monogram as strokes. viewBox 0 0 112 140. */
export function Monogram({ height = 120, className, stroke = 2.6 }: { height?: number; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 112 140" height={height} width={(height * 112) / 140} className={className} aria-hidden fill="none"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth={stroke}>
      {/* S: hook at the top right, arc over to the left, spine down to the right, bottom sweeping back left */}
      <path stroke={INK} d="M74 24 C82 20 84 12 78 8 C72 4 62 4 52 7 C34 12 24 26 30 40 C36 54 68 58 72 78 C75 94 60 104 44 102 C32 100 28 92 32 86" />
      {/* P bowl: the S's tail keeps going and loops into a big oval */}
      <path stroke={VIOLET} d="M32 86 C46 72 96 70 106 88 C114 104 88 124 58 120 C46 118 42 110 48 104" />
      {/* P stem: a straight line cutting down through the S */}
      <path stroke={VIOLET} d="M50 50 L38 138" />
    </svg>
  );
}

/** 1. Square box with the monogram, "Social / Pipeline" script underneath. */
export function LogoBoxed({ size = 120, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex flex-col items-center", className)} aria-label="Social Pipeline">
      <span className="grid place-items-center rounded-md border-2" style={{ width: size, height: size, borderColor: INK }}>
        <Monogram height={size * 0.82} />
      </span>
      <span className="mt-1 flex flex-col leading-[0.9]" style={{ ...script, color: INK, fontSize: size * 0.3 }}>
        <span>Social</span>
        <span className="pl-[0.6em]" style={{ color: VIOLET }}>Pipeline</span>
      </span>
    </span>
  );
}

/** 2. "SOCIAL / PIPELINE" in tall, thin, condensed capitals. */
export function LogoCaps({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex flex-col leading-[0.92] tracking-[0.06em]", className)}
      style={{ ...caps, fontWeight: 100, fontSize: size, color: INK }} aria-label="Social Pipeline">
      <span>SOCIAL</span>
      <span style={{ color: VIOLET }}>PIPELINE</span>
    </span>
  );
}

/** 3. Monogram on its own, "Social / Pipeline" script beside it (second line indented). */
export function LogoMonogramText({ size = 120, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} aria-label="Social Pipeline">
      <Monogram height={size} />
      <span className="flex flex-col leading-[0.95]" style={{ ...script, color: INK, fontSize: size * 0.3 }}>
        <span>Social</span>
        <span className="pl-[0.7em]" style={{ color: VIOLET }}>Pipeline</span>
      </span>
    </span>
  );
}

/** The integrated lockup: the monogram's S starts "ocial", its P starts "ipeline". */
function Integrated({ size }: { size: number }) {
  const h = size;
  return (
    <span className="relative inline-block" style={{ width: h * 1.3, height: h * 1.08 }}>
      <span className="absolute left-0 top-0"><Monogram height={h} /></span>
      {/* "ocial" picks up from the S's bottom-right curve */}
      <span className="absolute" style={{ ...script, color: INK, fontSize: h * 0.2, left: h * 0.6, top: h * 0.32 }}>ocial</span>
      {/* "ipeline" picks up from the foot of the P stem */}
      <span className="absolute" style={{ ...script, color: VIOLET, fontSize: h * 0.2, left: h * 0.3, top: h * 0.84 }}>ipeline</span>
    </span>
  );
}

/** 4. Tall box around the integrated S-ocial / P-ipeline. */
export function LogoTallBox({ size = 150, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-grid place-items-center rounded-md border-2", className)}
      style={{ borderColor: INK, padding: `${size * 0.24}px ${size * 0.06}px ${size * 0.3}px` }} aria-label="Social Pipeline">
      <Integrated size={size} />
    </span>
  );
}

/** 5. Integrated S-ocial / P-ipeline, no box. */
export function LogoIntegrated({ size = 150, className }: { size?: number; className?: string }) {
  return <span className={cn("inline-block", className)} aria-label="Social Pipeline"><Integrated size={size} /></span>;
}

/** Small app icon (sidebar, phone top bar): the monogram in a soft hazy square. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg border border-[#d6d3cc] shadow-sm", className)}
      style={{ width: size, height: size, background: "linear-gradient(135deg, #ecebe6 0%, #efe9e3 55%, #e6ebef 100%)" }}>
      <Monogram height={size * 0.82} stroke={size < 40 ? 4 : 3} />
    </span>
  );
}

/** Sidebar lockup: mark + script name. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)} aria-label="Social Pipeline">
      <LogoMark size={44} />
      <span className="flex flex-col leading-[0.95]" style={{ ...script, color: INK, fontSize: 26 }}>
        <span>Social</span>
        <span className="pl-3" style={{ color: VIOLET }}>Pipeline</span>
      </span>
    </span>
  );
}

/** Kept for existing imports: the integrated (no box) lockup. */
export const LogoStacked = ({ size = 120, className }: { size?: number; className?: string }) => (
  <LogoIntegrated size={size} className={className} />
);
