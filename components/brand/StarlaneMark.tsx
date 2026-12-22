// The Halvor mark: a serif H (outlined from Playfair Display Bold, SIL OFL) on
// the dark rail colour. Master is brand/halvor-h.svg; every web raster icon is
// regenerated from it with `node scripts/make-brand.mjs`.

/** The H on a 1000 x 1000 grid (cap height = 1000). The export keeps its old
 * name so existing imports do not change. */
export const STARLANE_S_PATH =
  "M581.2 1000V971.8Q626.4 968.9 649 960.5Q671.6 952 679.4 926.6Q687.1 901.1 687.1 850.3V149.7Q687.1 97.5 679.4 72.7Q671.6 48 648.3 38.8Q625 29.7 581.2 28.2V-0Q619.4 1.4 680.8 2.8Q742.2 4.2 803 4.2Q867.9 4.2 925.1 2.8Q982.3 1.4 1017.7 -0V28.2Q972.5 29.7 949.2 38.8Q925.8 48 918.8 72.7Q911.7 97.5 911.7 149.7V850.3Q911.7 901.1 919.5 926.6Q927.3 952 949.9 960.5Q972.5 968.9 1017.7 971.8V1000Q982.3 997.2 925.1 996.5Q867.9 995.8 803 995.8Q742.2 995.8 680.8 996.5Q619.4 997.2 581.2 1000ZM-17.7 1000V971.8Q27.5 968.9 50.1 960.5Q72.7 952 80.5 926.6Q88.3 901.1 88.3 850.3V149.7Q88.3 97.5 80.5 72.7Q72.7 48 49.4 38.8Q26.1 29.7 -17.7 28.2V-0Q19.1 1.4 77.7 2.8Q136.3 4.2 205.5 4.2Q264.8 4.2 322.7 2.8Q380.6 1.4 418.8 -0V28.2Q373.6 29.7 350.3 38.8Q327 48 319.9 72.7Q312.9 97.5 312.9 149.7V850.3Q312.9 901.1 320.6 926.6Q328.4 952 351 960.5Q373.6 968.9 418.8 971.8V1000Q380.6 997.2 322.7 996.5Q264.8 995.8 205.5 995.8Q136.3 995.8 77.7 996.5Q19.1 997.2 -17.7 1000ZM221 511.3V483.1H779V511.3Z";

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
