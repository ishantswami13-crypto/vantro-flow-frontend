"use client";

import { useEffect, useState } from "react";
import StarlaneMark from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// The opening of the site: on a field of soft white light, the Starlane logo
// tile rises into focus, a sheen of light crosses it, the wordmark slides out
// beside it, then the curtain lifts to reveal the page. It plays once per
// visit (sessionStorage), can be skipped with a click or any key, and never
// plays under reduced motion. A tiny inline script hides it before first
// paint on repeat visits so it never flashes.

const KEY = "sl_intro_v1";
const GATE = `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('sl-intro-seen')}catch(e){}`;

export function Intro({ nonce }: { nonce?: string }) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("sl-intro-seen")) { setGone(true); return; }
    try { sessionStorage.setItem(KEY, "1"); } catch {}
    root.classList.add("sl-intro-on");
    const finish = () => { root.classList.remove("sl-intro-on", "sl-intro-lift"); root.classList.add("sl-intro-seen"); setGone(true); };
    const lift = () => { root.classList.add("sl-intro-lift"); window.setTimeout(finish, 900); };
    const t = window.setTimeout(lift, 2600);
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
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: GATE }} />
      <div className="sl-intro" aria-hidden="true">
        <div className="sl-intro-bg"><i /><i /><i /></div>
        <div className="sl-intro-lock">
          <span className="sl-intro-tile"><StarlaneMark variant="tile" size={92} /><i /></span>
          <span className="sl-intro-wm"><StarlaneWordmark height={46} title={null} /></span>
        </div>
        <p className="sl-intro-tag">Agents that show their work</p>
        <span className="sl-intro-skip">Click to skip</span>
      </div>
    </>
  );
}
