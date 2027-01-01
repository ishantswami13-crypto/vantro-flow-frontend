// The Halvor mark: court pillars forming an H on
// the dark rail colour. Master is brand/halvor-h.svg; every web raster icon is
// regenerated from it with `node scripts/make-brand.mjs`.

/** The H on a 1000 x 1000 grid (cap height = 1000). The export keeps its old
 * name so existing imports do not change. */
export const STARLANE_S_PATH =
  "M120 60 H380 V150 H350 V850 H380 V940 H120 V850 H150 V150 H120 Z M620 60 H880 V150 H850 V850 H880 V940 H620 V850 H650 V150 H620 Z M350 455 H650 V545 H350 Z";

const RAIL = "#1B1B18";
const INK = "#F2F1EC";

interface StarlaneMarkProps {
  size?: number;
  /** "tile": off-white H on the dark rounded square. "glyph": the H alone, in currentColor. */
  variant?: "tile" | "glyph";
  className?: string;
  title?: string;
}

export default function StarlaneMark({ size = 28, variant = "tile", className = "", title }: StarlaneMarkProps) {
  const label = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  if (variant === "glyph") {
    return (
      <svg width={size} height={size} viewBox="0 0 1000 1000" className={className} style={{ flexShrink: 0 }} {...label}>
        <path transform="translate(100 100) scale(0.8)" d={STARLANE_S_PATH} fill="currentColor" />
      </svg>
    );
  }
  // Same geometry as public/icon.svg: the H at 44.8% of the tile (56% x 0.8, see make-brand.mjs).
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ flexShrink: 0 }} {...label}>
      <rect width="100" height="100" rx="22" fill={RAIL} />
      <path transform="translate(27.6 27.6) scale(0.0448)" d={STARLANE_S_PATH} fill={INK} />
    </svg>
  );
}
