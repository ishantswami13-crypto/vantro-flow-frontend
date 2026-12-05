"use client";

import { useEffect, useState } from "react";
import { STARLANE_S_PATH } from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// The opening of the site: on a field of white silk, a glass tile appears,
// the Starlane S draws itself and fills, the wordmark slides out of the tile,
// then the whole curtain lifts to reveal the page. It plays once per visit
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
          <span className="mo-intro-tile">
            <svg viewBox="0 0 1000 1000" width="64" height="64"><path d={STARLANE_S_PATH} pathLength={1} /></svg>
            <i />
          </span>
          <span className="mo-intro-wm"><StarlaneWordmark height={46} title={null} /></span>
        </div>
        <p className="mo-intro-tag">Agents that show their work</p>
        <span className="mo-intro-skip">Click to skip</span>
      </div>
    </>
  );
}
