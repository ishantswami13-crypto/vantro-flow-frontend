import type { App } from "@/lib/registry/apps";
import { iconFor } from "@/lib/registry/apps";

// The Intelligence Field as a still image: the organized end state of the 3D
// hero, drawn in SVG on the server. It is the first paint on every device, the
// whole hero on phones and tablets, and what remains when WebGL is missing.

const W = 1200;
const H = 640;
const CX = 600;
const CY = 330;

type Placed = { app: App; x: number; y: number; depth: number };

function place(apps: App[]): Placed[] {
  const inner = Math.ceil(apps.length / 2);
  return apps.map((app, i) => {
    const onInner = i < inner;
    const k = onInner ? i : i - inner;
    const n = onInner ? inner : apps.length - inner;
    const a = (k / n) * Math.PI * 2 + (onInner ? 0.2 : 0.2 + Math.PI / n);
    const rx = onInner ? 300 : 500;
    const ry = onInner ? 92 : 150;
    const yOff = onInner ? -36 : 40;
    return { app, x: CX + Math.cos(a) * rx, y: CY + yOff + Math.sin(a) * ry, depth: Math.sin(a) };
  }).sort((a, b) => a.depth - b.depth);
}

export function FieldStill({ apps, className }: { apps: App[]; className?: string }) {
  const placed = place(apps);
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Apps Starlane can read from, arranged in orbit around the Starlane core and connected to it">
      <defs>
        <linearGradient id="fs-slab" x1="0" x2="1">
          <stop offset="0" stopColor="#2A2B30" />
          <stop offset=".55" stopColor="#1B1C20" />
          <stop offset="1" stopColor="#111214" />
        </linearGradient>
        <linearGradient id="fs-metal" x1="0" x2="1">
          <stop offset="0" stopColor="#9C978E" />
          <stop offset=".5" stopColor="#E4DFD6" />
          <stop offset="1" stopColor="#8F8A81" />
        </linearGradient>
        <linearGradient id="fs-tile" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBF9F5" />
          <stop offset="1" stopColor="#ECE7DF" />
        </linearGradient>
        <radialGradient id="fs-shadow">
          <stop offset="0" stopColor="#1A1B1E" stopOpacity=".16" />
          <stop offset="1" stopColor="#1A1B1E" stopOpacity="0" />
        </radialGradient>
        <filter id="fs-soft" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#1A1B1E" floodOpacity=".14" />
        </filter>
      </defs>

      <ellipse cx={CX} cy={H - 40} rx={420} ry={26} fill="url(#fs-shadow)" />

      {/* Pathways into the core */}
      <g fill="none" stroke="#2A2B2F" strokeOpacity=".22" strokeWidth="1.2">
        {placed.map((p) => (
          <path key={`l-${p.app.id}`} d={`M${p.x} ${p.y} Q ${(p.x + CX) / 2} ${(p.y + CY) / 2 - 70} ${CX} ${CY - 10}`} />
        ))}
      </g>
      <g fill="#B8925A">
        {placed.map((p, i) => {
          const t = 0.35 + ((i * 37) % 40) / 100;
          const qx = (p.x + CX) / 2;
          const qy = (p.y + CY) / 2 - 70;
          const x = (1 - t) ** 2 * p.x + 2 * (1 - t) * t * qx + t * t * CX;
          const y = (1 - t) ** 2 * p.y + 2 * (1 - t) * t * qy + t * t * (CY - 10);
          return <circle key={`d-${p.app.id}`} cx={x} cy={y} r={3.2} />;
        })}
      </g>

      {/* Back half of the orbit, the core, then the front half */}
      <ellipse cx={CX} cy={CY + 30} rx={235} ry={62} fill="none" stroke="url(#fs-metal)" strokeWidth="4" />
      <g filter="url(#fs-soft)">
        <rect x={CX - 52} y={CY - 125} width={104} height={250} rx={24} fill="url(#fs-slab)" />
      </g>
      <rect x={CX - 1.5} y={CY - 92} width={3} height={184} rx={1.5} fill="#B8925A" />
      <path d={`M ${CX - 235} ${CY + 30} A 235 62 0 0 0 ${CX + 235} ${CY + 30}`} fill="none" stroke="url(#fs-metal)" strokeWidth="4" />

      {placed.map((p) => {
        const icon = iconFor(p.app);
        const s = 0.8 + (p.depth + 1) * 0.12;
        const size = 96 * s;
        return (
          <g key={p.app.id} transform={`translate(${p.x - size / 2} ${p.y - size / 2})`} filter="url(#fs-soft)">
            <rect width={size} height={size} rx={14 * s} fill="url(#fs-tile)" stroke="#D9D3C9" strokeWidth="1" />
            {icon ? (
              <>
                <g transform={`translate(${size / 2 - 19 * s} ${16 * s}) scale(${(38 * s) / 24})`}>
                  <path d={icon.path} fill={icon.hex} />
                </g>
                <text x={size / 2} y={size - 15 * s} textAnchor="middle" fontSize={10.5 * s} fill="#1A1B1E" fontFamily="var(--mf-sans)">{p.app.name}</text>
              </>
            ) : (
              <text x={size / 2} y={size / 2 + 5 * s} textAnchor="middle" fontSize={(p.app.name.length > 9 ? 12 : 15) * s} fontWeight={500} fill="#1A1B1E" fontFamily="var(--mf-sans)">{p.app.name}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
