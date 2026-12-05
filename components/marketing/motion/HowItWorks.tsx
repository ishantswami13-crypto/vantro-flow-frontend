"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// How Starlane works, as one scene driven by scroll. The apps a business runs
// orbit a glass Starlane core. As you scroll: (1) the orbit turns, (2) it
// tightens and each app sends a record into the core, (3) the core opens into
// the day's prepared work, and (4) the reminder is approved, sent once and
// recorded. The four steps sit in a column beside the scene and light up in
// turn. On narrow screens the scene plays by itself once it is in view; under
// reduced motion it shows the finished state.

const APPS = [
  "TallyPrime", "QuickBooks Online", "Xero", "Zoho Books", "Google Sheets", "Gmail",
  "WhatsApp Business", "Razorpay", "Stripe", "Shopify", "HubSpot", "SAP Business One",
];

const CHIPS = [
  ["Invoice INV-2041", "€48,200 · fact"],
  ["Bank line", "matched to INV-1988"],
  ["Promise", "Arlo Freight · due Fri"],
  ["Credit note", "−$4,100 · fact"],
  ["Payment", "$12,450 · Rivera Retail"],
  ["Stock cover", "11 days · calculation"],
];

const STEPS: Array<[string, string]> = [
  ["Connect your apps", "Starlane reads from the software you already use. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record, every figure sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents prepare the work", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["You approve, it runs once", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded."],
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (k: number) => 1 - Math.pow(1 - k, 3);

export function HowItWorks() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const scene = el.querySelector<HTMLElement>(".mo-orb-scene")!;
    const tiles = Array.from(el.querySelectorAll<HTMLElement>(".mo-orb-app"));
    const chips = Array.from(el.querySelectorAll<HTMLElement>(".mo-orb-chip"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");

    let p = 0, t = 0, last = performance.now(), raf = 0, visible = false, auto0 = -1;

    const render = () => {
      const w = scene.clientWidth, h = scene.clientHeight;
      const R = Math.min(w, h * 1.6) * 0.44;
      const pull = ease(seg(p, 0.28, 0.5));                 // act 2: the orbit tightens
      const absorb = seg(p, 0.46, 0.56);                    // apps fade into the core
      const open = ease(seg(p, 0.52, 0.68));                // act 3: core opens
      const r = R * (1 - 0.72 * pull) + R * 0.8 * open;   // after the core opens, the apps return as a quiet outer ring
      const spin = t * 0.12 + p * 2.2;
      tiles.forEach((tile, i) => {
        const a = spin + (i / tiles.length) * Math.PI * 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r * (0.36 + 0.42 * open);
        const depth = (Math.sin(a) + 1) / 2;                // 0 far, 1 near
        const s = (0.62 + depth * 0.5) * (1 - 0.4 * pull + 0.1 * open);
        tile.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
        tile.style.zIndex = String(depth > 0.5 && open < 0.5 ? 30 : 5);
        tile.style.opacity = ((0.45 + depth * 0.55) * Math.max(1 - absorb, open * 0.45)).toFixed(3);
        tile.style.filter = depth < 0.35 ? `blur(${((0.35 - depth) * 4).toFixed(1)}px)` : "none";
      });
      chips.forEach((chip, i) => {
        const k = seg(p, 0.27 + i * 0.03, 0.39 + i * 0.03);
        const a = spin + (i * 2 / tiles.length) * Math.PI * 2;
        const sx = Math.cos(a) * r, sy = Math.sin(a) * r * 0.36 - 30;
        const e = ease(k);
        chip.style.transform = `translate3d(${(sx * (1 - e)).toFixed(1)}px, ${(sy * (1 - e) - 40 * Math.sin(e * Math.PI)).toFixed(1)}px, 0) scale(${(1 - 0.5 * e).toFixed(3)})`;
        chip.style.opacity = (k > 0 && k < 1 ? Math.min(1, k * 5, (1 - k) * 4) : 0).toFixed(3);
      });
      el.style.setProperty("--open", open.toFixed(3));
      el.style.setProperty("--glow", (seg(p, 0.3, 0.5) * (1 - open)).toFixed(3));
      el.style.setProperty("--approve", ease(seg(p, 0.78, 0.88)).toFixed(3));
      el.style.setProperty("--p", p.toFixed(4));
      for (let i = 0; i < 3; i++) el.style.setProperty(`--row${i}`, ease(seg(p, 0.6 + i * 0.05, 0.7 + i * 0.05)).toFixed(3));
      el.dataset.act = String(Math.min(3, Math.floor(p * 4)));
    };

    const fromScroll = () => {
      const b = el.getBoundingClientRect();
      return clamp(-b.top / Math.max(1, b.height - window.innerHeight));
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      t += dt;
      if (wide.matches) p = fromScroll();
      else { if (auto0 < 0) auto0 = now; p = clamp((now - auto0) / 9000); }
      render();
      if (visible) raf = requestAnimationFrame(loop);
    };

    const setMode = () => { el.classList.toggle("is-pinned", wide.matches && !still); auto0 = -1; };
    setMode();
    wide.addEventListener("change", setMode);

    if (still) { p = 1; t = 0; render(); return () => wide.removeEventListener("change", setMode); }

    render();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); };
  }, []);

  return (
    <div ref={root} className="mo-orb" data-act="0">
      <div className="mo-orb-pin">
        <ol className="mo-orb-steps">
          {STEPS.map(([t, d], i) => (
            <li key={t} data-i={i}>
              <em>{String(i + 1).padStart(2, "0")}</em>
              <div><b>{t}</b><p>{d}</p></div>
            </li>
          ))}
          <li className="mo-orb-note">
            Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.
          </li>
        </ol>

        <div className="mo-orb-scene" aria-hidden="true">
          <span className="mo-orb-ring" />
          <span className="mo-orb-ring r2" />
          {APPS.map((n) => (
            <span key={n} className="mo-orb-app"><AppTile name={n} icon={iconForName(n)} size={56} /></span>
          ))}
          {CHIPS.map(([a, b]) => (
            <span key={a} className="mo-orb-chip"><b>{a}</b>{b}</span>
          ))}

          <div className="mo-orb-core">
            <span className="mo-orb-disc"><StarlaneMark variant="glyph" size={52} /></span>
            <div className="mo-orb-panel">
              <header><StarlaneMark variant="glyph" size={18} /><span>Today, prepared by Starlane</span><small>09:12</small></header>
              <div className="mo-orb-row" style={{ opacity: "var(--row0)" } as React.CSSProperties}>
                <small>Who to call first</small>
                <p><span>Meridian GmbH</span><b>€48,200</b></p>
                <p><span>Arlo Freight</span><b>$31,900</b></p>
              </div>
              <div className="mo-orb-row" style={{ opacity: "var(--row1)" } as React.CSSProperties}>
                <small>Reminder ready</small>
                <p><span>Second reminder to Arlo Freight, 21 days overdue</span></p>
                <span className="mo-orb-btns"><i className="on">Approve</i><i>Review</i></span>
                <span className="mo-orb-stamp"><b>Approved</b> by the owner · sent once · recorded 09:41</span>
              </div>
              <div className="mo-orb-row" style={{ opacity: "var(--row2)" } as React.CSSProperties}>
                <small>Cash at risk</small>
                <p><span className="mo-orb-v">$212,400</span><b className="mo-orb-tag">calculation</b></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
