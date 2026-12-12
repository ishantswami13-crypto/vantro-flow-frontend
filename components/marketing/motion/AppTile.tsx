import type { BrandIcon } from "@/lib/registry/brandIcons";

// One app as a small porcelain tile: the owner's mark, unaltered, in its brand
// colour. Products without a licensed mark are shown by name.
export function AppTile({ name, icon, size = 56, className = "", style }: { name: string; icon: BrandIcon | null; size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`mo-tile ${className}`} style={{ width: size, height: size, ...style }} title={name}>
      {icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.48} height={size * 0.48} aria-hidden="true"><path d={icon.path} fill={icon.hex} /></svg>
      ) : (
        <span className="mo-tile-t" aria-hidden="true">{size < 32 ? name.slice(0, 1) : name}</span>
      )}
      <span className="sr-only">{name}</span>
    </span>
  );
}
