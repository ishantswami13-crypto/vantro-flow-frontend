// The Fortheon mark: a serif F (outlined from Playfair Display Bold, SIL OFL) on
// the dark rail colour. Master is brand/fortheon-f.svg; every raster icon (web,
// desktop, mobile) is regenerated from it with `node scripts/make-brand.mjs`.

/** The F on a 1000 x 1000 grid (cap height = 1000). The export keeps its old
 * name so existing imports do not change. */
export const STARLANE_S_PATH =
  "M908.8 -0Q903.2 63.6 901.1 122.9Q898.9 182.2 898.9 214.7Q898.9 245.8 900.4 274Q901.8 302.3 903.2 322H870.7Q852.3 211.9 819.8 149Q787.4 86.2 740 59.3Q692.7 32.5 627.8 32.5H581.1Q540.2 32.5 519 39.5Q497.8 46.6 490.7 67.8Q483.7 89 483.7 132.8V841.8Q483.7 896.9 495 923.7Q506.3 950.6 538.8 959Q571.3 967.5 634.8 968.9V1000Q591 998.6 521.8 997.2Q452.6 995.8 376.3 995.8Q315.6 995.8 257.7 997.2Q199.8 998.6 153.2 1000V971.8Q198.4 968.9 221 960.5Q243.6 952 251.3 926.6Q259.1 901.1 259.1 850.3V149.7Q259.1 97.5 251.3 72.7Q243.6 48 220.3 38.8Q197 29.7 153.2 28.2V-0Q211.1 1.4 276.1 2.1Q341 2.8 404.6 3.5Q468.1 4.2 523.2 4.2Q578.3 4.2 613.6 4.2Q678.6 4.2 761.2 3.5Q843.9 2.8 908.8 -0ZM698.4 488.7Q698.4 488.7 698.4 502.8Q698.4 516.9 698.4 516.9H441.3Q441.3 516.9 441.3 502.8Q441.3 488.7 441.3 488.7ZM733.7 302.3Q728 382.8 728.7 425.1Q729.4 467.5 729.4 502.8Q729.4 538.1 730.9 580.5Q732.3 622.9 737.9 703.4H705.4Q697 654 678.6 611.6Q660.2 569.2 624.9 543.1Q589.6 516.9 533.1 516.9V488.7Q575.5 488.7 604.4 471Q633.4 453.4 653.2 424.4Q672.9 395.5 684.2 363Q695.5 330.5 701.2 302.3Z";

const RAIL = "#1B1B18";
const INK = "#F2F1EC";

interface StarlaneMarkProps {
  size?: number;
  /** "tile": off-white F on the dark rounded square. "glyph": the F alone, in currentColor. */
  variant?: "tile" | "glyph";
  className?: string;
  title?: string;
}

export default function StarlaneMark({ size = 28, variant = "tile", className = "", title }: StarlaneMarkProps) {
  const label = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  if (variant === "glyph") {
    return (
      <svg width={size} height={size} viewBox="0 0 1000 1000" className={className} style={{ flexShrink: 0 }} {...label}>
        <path transform="translate(70 70) scale(0.86)" d={STARLANE_S_PATH} fill="currentColor" />
      </svg>
    );
  }
  // Same geometry as public/icon.svg: the F at 48% of the tile (56% x 0.86, see make-brand.mjs).
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} style={{ flexShrink: 0 }} {...label}>
      <rect width="100" height="100" rx="22" fill={RAIL} />
      <path transform="translate(25.92 25.92) scale(0.04816)" d={STARLANE_S_PATH} fill={INK} />
    </svg>
  );
}
