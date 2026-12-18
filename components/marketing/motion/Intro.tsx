"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { STARLANE_S_PATH } from "@/components/brand/StarlaneMark";
import { WORDMARK_GLYPHS, WORDMARK_VIEWBOX } from "@/components/brand/wordmark";

// The opening of the site, in five beats on a dark stage:
//   1. a hairline of light draws out from the centre, a horizon,
//   2. the serif F rises up out of it, still in shadow,
//   3. a single pass of warm light glides across the F and leaves it lit,
//   4. the line dissolves, the tile forms behind the F and it settles to logo
//      size while "Fortheon" rises beside it one letter at a time,
//   5. the stage lifts away to reveal the page.
// The mark is the same geometry as StarlaneMark's tile. It plays once per visit
// (sessionStorage), can be skipped with a click, scroll or any key, and never
// plays under reduced motion. A tiny inline script hides it before first paint
// on repeat visits so it never flashes.

const KEY = "ft_intro_v2";
const HOLD_MS = 4300;
const LIFT_MS = 1000;
const GATE = `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sl-intro-seen')}catch(e){}`;
// Same placement as the tile variant of StarlaneMark (F at 48% of the tile).
const F_TRANSFORM = "translate(25.92 25.92) scale(0.04816)";
// The F's baseline in tile units (25.92 + 1000 x 0.04816): the horizon it rises from.
const BASELINE = 74.08;

export function Intro() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("sl-intro-seen")) { setGone(true); return; }
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    root.classList.add("sl-intro-on");
    let lifted = false;
    const finish = () => { root.classList.remove("sl-intro-on", "sl-intro-lift"); root.classList.add("sl-intro-seen"); setGone(true); };
    const lift = () => { if (lifted) return; lifted = true; root.classList.add("sl-intro-lift"); window.setTimeout(finish, LIFT_MS); };
    const t = window.setTimeout(lift, HOLD_MS);
    const skip = () => { window.clearTimeout(t); lift(); cleanup(); };
    const cleanup = () => { window.removeEventListener("keydown", skip); window.removeEventListener("wheel", skip); };
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("wheel", skip, { once: true, passive: true });
    (document.querySelector(".sl-intro") as HTMLElement | null)?.addEventListener("click", skip, { once: true });
    return () => { window.clearTimeout(t); cleanup(); };
  }, []);

  if (gone) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE }} />
      <div className="sl-intro" aria-hidden="true">
        <div className="sl-intro-glow" />
        <div className="sl-intro-lock">
          <span className="sl-intro-mark">
            <svg viewBox="0 0 100 100" width="100%" height="100%">
              <defs>
                <clipPath id="sl-intro-above"><rect x="-300" y="-300" width="700" height={300 + BASELINE} /></clipPath>
                <clipPath id="sl-intro-glyph"><path transform={F_TRANSFORM} d={STARLANE_S_PATH} /></clipPath>
                <linearGradient id="sl-intro-sheen" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#FFF4DC" stopOpacity="0" />
                  <stop offset=".5" stopColor="#FFFBF0" stopOpacity="1" />
                  <stop offset="1" stopColor="#FFF4DC" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="sl-intro-horizon" gradientUnits="userSpaceOnUse" x1="-110" x2="210" y1="0" y2="0">
                  <stop offset="0" stopColor="#F2F1EC" stopOpacity="0" />
                  <stop offset=".5" stopColor="#F2F1EC" stopOpacity=".9" />
                  <stop offset="1" stopColor="#F2F1EC" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect className="sl-intro-tilebg" width="100" height="100" rx="22" />
              <rect className="sl-intro-edge" x=".5" y=".5" width="99" height="99" rx="21.5" pathLength={1} />
              <g clipPath="url(#sl-intro-above)"><g className="sl-intro-rise"><path className="sl-intro-fill" transform={F_TRANSFORM} d={STARLANE_S_PATH} /></g></g>
              <g clipPath="url(#sl-intro-glyph)"><g transform="skewX(-18)"><rect className="sl-intro-sheen" x="-60" y="-10" width="56" height="120" fill="url(#sl-intro-sheen)" /></g></g>
              <line className="sl-intro-horizon" x1="-110" x2="210" y1={BASELINE + 0.4} y2={BASELINE + 0.4} stroke="url(#sl-intro-horizon)" strokeWidth=".32" />
            </svg>
          </span>
          <span className="sl-intro-wm">
            <svg viewBox={`0 0 ${WORDMARK_VIEWBOX.width} ${WORDMARK_VIEWBOX.height}`} height={46}>
              {WORDMARK_GLYPHS.map((d, i) => (
                <path key={i} className="sl-intro-letter" d={d} style={{ "--i": i } as CSSProperties} />
              ))}
            </svg>
          </span>
        </div>
        <p className="sl-intro-tag">Agents that show their work</p>
        <span className="sl-intro-skip">Click to skip</span>
      </div>
    </>
  );
}
