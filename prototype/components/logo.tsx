// SocialPipeline logo, from the hand sketch: a looping script "S" that crosses
// into a "P" (the SP monogram), set in The Heritage Legacy (falls back to
// Great Vibes until the licensed font file is added; see globals.css).
import { cn } from "@/lib/utils";

const logoFont = { fontFamily: "var(--font-logo)" } as const;

/** The SP monogram: S and P overlapping, like the sketch. */
function Monogram({ size }: { size: number }) {
  return (
    <span aria-hidden className="relative block" style={{ width: size, height: size, ...logoFont }}>
      <span className="absolute leading-none text-[#3e3852]" style={{ fontSize: size * 0.8, left: size * 0.02, top: size * 0.0 }}>S</span>
      <span className="absolute leading-none text-[#6e5fa8]" style={{ fontSize: size * 0.62, left: size * 0.36, top: size * 0.2 }}>P</span>
    </span>
  );
}

/** Boxed monogram (sketch: the SP inside a square). */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg border border-[#d9d3e6] shadow-sm", className)}
      style={{ width: size, height: size, background: "linear-gradient(135deg, #eeeaf7 0%, #f6e3ea 55%, #e3ecf6 100%)" }}
    >
      <Monogram size={size * 0.86} />
    </span>
  );
}

/** Horizontal lockup: boxed mark + "Social / Pipeline" (sketch, top-left). */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)} aria-label="Social Pipeline">
      <LogoMark size={44} />
      <span className="flex flex-col leading-[0.95] text-[#2e2a3d]" style={logoFont}>
        <span className="text-[25px]">Social</span>
        <span className="pl-3 text-[25px] text-[#6e5fa8]">Pipeline</span>
      </span>
    </span>
  );
}

/** Stacked lockup: the big S and P start "ocial" and "ipeline" (sketch, bottom). */
export function LogoStacked({ size = 120, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex flex-col leading-none text-[#2e2a3d]", className)} style={logoFont} aria-label="Social Pipeline">
      <span className="flex items-baseline">
        <span style={{ fontSize: size }}>S</span>
        <span style={{ fontSize: size * 0.32, marginLeft: -size * 0.05 }}>ocial</span>
      </span>
      <span className="flex items-baseline text-[#6e5fa8]" style={{ marginTop: -size * 0.12, marginLeft: size * 0.42 }}>
        <span style={{ fontSize: size }}>P</span>
        <span style={{ fontSize: size * 0.32, marginLeft: -size * 0.02 }}>ipeline</span>
      </span>
    </span>
  );
}
