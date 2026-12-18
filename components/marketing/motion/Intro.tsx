"use client";

import { useEffect, useState } from "react";
import { STARLANE_S_PATH } from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// The opening of the site, in five beats on a dark stage:
//   1. the serif F is traced in a single hairline of light,
//   2. ink rises up through it from the base, filling it upward,
//   3. the F settles down to logo size as its tile forms around it,
//   4. the Fortheon wordmark unmasks beside it,
//   5. the stage lifts away to reveal the page.
// The mark is the same geometry as StarlaneMark's tile. It plays once per visit
// (sessionStorage), can be skipped with a click, scroll or any key, and never
// plays under reduced motion. A tiny inline script hides it before first paint
// on repeat visits so it never flashes.

const KEY = "ft_intro_v1";
const HOLD_MS = 3300;
const LIFT_MS = 1000;
const GATE = `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sl-intro-seen')}catch(e){}`;
// Same placement as the tile variant of StarlaneMark (F at 48% of the tile).
const F_TRANSFORM = "translate(25.92 25.92) scale(0.04816)";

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
                <clipPath id="sl-intro-rise"><rect className="sl-intro-tide" x="0" y="0" width="100" height="100" /></clipPath>
              </defs>
              <rect className="sl-intro-tilebg" width="100" height="100" rx="22" />
              <rect className="sl-intro-edge" x=".5" y=".5" width="99" height="99" rx="21.5" pathLength={1} />
              <g clipPath="url(#sl-intro-rise)"><path className="sl-intro-fill" transform={F_TRANSFORM} d={STARLANE_S_PATH} /></g>
              <path className="sl-intro-trace" transform={F_TRANSFORM} d={STARLANE_S_PATH} pathLength={1} />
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
