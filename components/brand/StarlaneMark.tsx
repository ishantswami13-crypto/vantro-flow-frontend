// The Northmore mark: a serif N (outlined from Playfair Display Bold, SIL OFL) on
// the dark rail colour. Master is brand/northmore-n.svg; every raster icon (web,
// desktop, mobile) is regenerated from it with `node scripts/make-brand.mjs`.

/** The N on a 1000 x 1000 grid (cap height = 1000). The export keeps its old
 * name so existing imports do not change. */
export const STARLANE_S_PATH =
  "M963.4 0L963.4 28.2Q918.3 33.8 895.8 51.4Q873.2 69 865.5 107Q857.7 145.1 857.7 214.1L857.7 1000Q840.8 998.6 823.2 998.6Q805.6 998.6 785.9 1000L174.6 225.4L174.6 766.2Q174.6 843.7 183.1 885.2Q191.5 926.8 220.4 944.4Q249.3 962 311.3 969L311.3 997.2Q284.5 994.4 240.8 993.7Q197.2 993 159.2 993Q126.8 993 93 993.7Q59.2 994.4 36.6 997.2L36.6 969Q81.7 962 104.2 945.1Q126.8 928.2 134.5 889.4Q142.3 850.7 142.3 783.1L142.3 149.3Q142.3 97.2 134.5 72.5Q126.8 47.9 103.5 38.7Q80.3 29.6 36.6 28.2L36.6 0Q59.2 1.4 93 2.8Q126.8 4.2 159.2 4.2Q193 4.2 223.9 2.8Q254.9 1.4 280.3 0L825.4 671.8L825.4 231Q825.4 153.5 816.9 112Q808.5 70.4 779.6 52.1Q750.7 33.8 688.7 28.2L688.7 0Q715.5 1.4 759.2 2.8Q802.8 4.2 840.8 4.2Q874.6 4.2 907.7 2.8Q940.8 1.4 963.4 0";

const RAIL = "#1B1B18";
const INK = "#F2F1EC";

interface StarlaneMarkProps {
  size?: number;
  /** "tile": off-white N on the dark rounded square. "glyph": the N alone, in currentColor. */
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
