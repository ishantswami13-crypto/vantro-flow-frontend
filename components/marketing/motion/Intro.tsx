"use client";

import { useEffect, useState } from "react";
import { STARLANE_DISC, STARLANE_LANE, STARLANE_LANE_WIDTH } from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// The opening of the site: on a field of white silk, the Starlane disc rises
// into a pearl orb, the S lane is cut through it from end to end, a glint runs
// along the lane, the wordmark slides out, then the curtain lifts to
// reveal the page. It plays once per visit
// (sessionStorage), can be skipped with a click or any key, and never plays
// under reduced motion. A tiny inline script hides it before first paint on
// repeat visits so it never flashes.

const KEY = "sl_intro_v1";
const GATE = `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sl-intro-seen')}catch(e){}`;

export function Intro() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("sl-intro-seen")) { setGone(true); return; }
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    root.classList.add("sl-intro-on");
    const finish = () => { root.classList.remove("sl-intro-on"); root.classList.add("sl-intro-seen"); setGone(true); };
    const lift = () => { root.classList.add("sl-intro-lift"); window.setTimeout(finish, 900); };
    const t = window.setTimeout(lift, 2600);
    const skip = () => { window.clearTimeout(t); lift(); cleanup(); };
    const cleanup = () => { window.removeEventListener("keydown", skip); window.removeEventListener("wheel", skip); };
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("wheel", skip, { once: true, passive: true });
    (document.querySelector(".mo-intro") as HTMLElement | null)?.addEventListener("click", skip, { once: true });
    return () => { window.clearTimeout(t); cleanup(); };
  }, []);

  if (gone) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE }} />
      <div className="mo-intro" aria-hidden="true">
        <div className="mo-intro-bg"><i /><i /><i /></div>
        <div className="mo-intro-lock">
          <span className="mo-intro-sym">
            <svg viewBox="0 0 100 100" width="92" height="92">
              <mask id="sl-intro-lane">
                <rect width="100" height="100" fill="#fff" />
                <path className="cut" d={STARLANE_LANE} pathLength={1} fill="none" stroke="#000" strokeWidth={STARLANE_LANE_WIDTH} strokeLinecap="round" />
              </mask>
              <circle className="disc" {...STARLANE_DISC} mask="url(#sl-intro-lane)" />
              <path className="lane" d={STARLANE_LANE} pathLength={1} fill="none" />
            </svg>
          </span>
          <span className="mo-intro-wm"><StarlaneWordmark height={46} title={null} /></span>
        </div>
        <p className="mo-intro-tag">Agents that show their work</p>
        <span className="mo-intro-skip">Click to skip</span>
      </div>
    </>
  );
}
