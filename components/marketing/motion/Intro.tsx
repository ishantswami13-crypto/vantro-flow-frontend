"use client";

import { useEffect, useState } from "react";
import { STARLANE_S_PATH } from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// The opening of the site, "two pillars, one bridge", on a dark stage:
//   1. the H's left stem rises from below while the right one comes down,
//   2. a line of light runs across between them and becomes the crossbar,
//   3. the joined H settles to logo size as its tile forms around it,
//   4. the Halvor wordmark unmasks beside it,
//   5. the stage lifts away to reveal the page.
// The mark is the same geometry as StarlaneMark's tile. It plays once per visit
// (sessionStorage), can be skipped with a click, scroll or any key, and never
// plays under reduced motion. A tiny inline script hides it before first paint
// on repeat visits so it never flashes.

const KEY = "hv_intro_v2";
const HOLD_MS = 3200;
const LIFT_MS = 1000;
const GATE = `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sl-intro-seen')}catch(e){}`;
// Same placement as the tile variant of StarlaneMark (H at 44.8% of the tile).
const F_TRANSFORM = "translate(27.6 27.6) scale(0.0448)";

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
                {/* Glyph space (the H is 1000 units tall): stems run x 86–315 and
                    684–914, the crossbar y 483–510. */}
                <clipPath id="hv-intro-l" clipPathUnits="userSpaceOnUse"><rect className="hv-intro-up" x="-60" y="0" width="460" height="1000" /></clipPath>
                <clipPath id="hv-intro-r" clipPathUnits="userSpaceOnUse"><rect className="hv-intro-down" x="600" y="0" width="460" height="1000" /></clipPath>
                <clipPath id="hv-intro-b" clipPathUnits="userSpaceOnUse"><rect className="hv-intro-span" x="300" y="440" width="400" height="120" /></clipPath>
              </defs>
              <rect className="sl-intro-tilebg" width="100" height="100" rx="22" />
              <rect className="sl-intro-edge" x=".5" y=".5" width="99" height="99" rx="21.5" pathLength={1} />
              <g transform={F_TRANSFORM}>
                <path className="sl-intro-fill" clipPath="url(#hv-intro-l)" d={STARLANE_S_PATH} />
                <path className="sl-intro-fill" clipPath="url(#hv-intro-r)" d={STARLANE_S_PATH} />
                <path className="sl-intro-fill" clipPath="url(#hv-intro-b)" d={STARLANE_S_PATH} />
                <rect className="hv-intro-spark" x="300" y="490" width="400" height="14" rx="7" />
              </g>
            </svg>
          </span>
          <span className="sl-intro-wm"><StarlaneWordmark height={46} title={null} /></span>
        </div>
        <p className="sl-intro-tag">Agents that show their work</p>
        <span className="sl-intro-skip">Click to skip</span>
      </div>
    </>
  );
}
