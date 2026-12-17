// The Northmore mark: the North Point arrowhead (pointing north) on
// the dark rail colour. Master is brand/northmore-n.svg; every raster icon (web,
// desktop, mobile) is regenerated from it with `node scripts/make-brand.mjs`.

/** The North Point arrowhead on a 1000 x 1000 grid. The export keeps its old
 * name so existing imports do not change. */
export const STARLANE_S_PATH =
  "M500 40Q590 400 860 930L500 730L140 930Q410 400 500 40Z";

const RAIL = "#1B1B18";
const INK = "#F2F1EC";

interface StarlaneMarkProps {
  size?: number;
  /** "tile": off-white arrowhead on the dark rounded square. "glyph": the arrowhead alone, in currentColor. */
  variant?: "tile" | "glyph";
  className?: string;
  title?: string;
}

export default function StarlaneMark({ size = 28, variant = "tile", className = "", title }: StarlaneMarkProps) {
  const label = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  if (variant === "glyph") {
    return (
      <svg width={size} height={size} viewBox="0 0 1000 1000" className={className} style={{ flexShrink: 0 }} {...label}>
        <path transform="translate(90 90) scale(0.82)" d={STARLANE_S_PATH} fill="currentColor" />
      </svg>
    );
  }
  // Same geometry as public/icon.svg: the N at 46% of the tile (56% x 0.82, see make-brand.mjs).
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ flexShrink: 0 }} {...label}>
      <rect width="100" height="100" rx="22" fill={RAIL} />
      <path transform="translate(27.04 27.04) scale(0.04592)" d={STARLANE_S_PATH} fill={INK} />
    </svg>
  );
}
