"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";
import StarlaneMark from "@/components/brand/StarlaneMark";

// How Starlane works, as one flow of light. Your apps sit on the left; as you
// scroll they light up one by one and their data runs along fine wires into
// the Starlane core, which matches it into one record (the counter climbs and
// the four labels appear on its ring). Wires then carry the prepared work out
// to the agents' cards on the right, and at the end the owner approves the
// reminder, which runs once. The four steps under the stage follow along.
// Desktop (1100px and up) is pinned and driven by scroll, eased toward the
// scroll position. Narrower screens stack it vertically and play it once in
// view. Under reduced motion it shows the finished state.

const APPS = ["TallyPrime", "Zoho Books", "QuickBooks Online", "Google Sheets", "Razorpay", "WhatsApp Business"];

const TASKS: Array<[string, string, string]> = [
  ["Call first", "Meridian GmbH", "€48,200 · 34 days late"],
  ["Reminder", "Arlo Freight", "2nd reminder · 21 days late"],
  ["Hold", "Kestrel Ltd", "Invoice disputed · no chasing"],
];

const LABELS = ["fact", "calculation", "assumption", "estimate"];

const STEPS: Array<[string, string, string]> = [
  ["Your apps", "Connect what you already run", "Starlane reads from the software your business uses today. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record", "Every figure, sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents", "The day's work, prepared", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["Approval", "You approve. It runs once.", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded with who, when and what changed."],
];

// Stage geometry (desktop), in the SVG's own units.
const W = 1120, H = 440, CX = 560, CY = 220;
const APP_Y = APPS.map((_, i) => 34 + i * 74);
const TASK_Y = [76, 220, 364];
const inWire = (y: number) => `M244 ${y}C352 ${y} 372 ${CY} ${CX - 104} ${CY}`;
const outWire = (y: number) => `M${CX + 104} ${CY}C748 ${CY} 760 ${y} 856 ${y}`;

const MATCHED = 2418;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const inOut = (k: number) => k * k * (3 - 2 * k);
const soft = (k: number) => 1 - Math.pow(1 - k, 4);

export function HowItWorks() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const q = <T extends Element>(s: string) => Array.from(el.querySelectorAll<T>(s));
    const apps = q<HTMLElement>(".mo-cv-app");
    const inW = q<SVGGElement>(".mo-cv-wire.in");
    const outW = q<SVGGElement>(".mo-cv-wire.out");
    const cards = q<HTMLElement>(".mo-cv-card");
    const steps = q<HTMLElement>(".mo-cv-steps li");
    const count = el.querySelector<HTMLElement>(".mo-cv-count b");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");
    const set = (n: Element, k: string, v: number) => (n as HTMLElement).style.setProperty(k, v.toFixed(4));

    let p = 0, sp = 0, last = performance.now(), raf = 0, visible = false, auto0 = -1, shown = -1, act = -1;

    const render = () => {
      apps.forEach((a, i) => set(a, "--on", soft(seg(sp, 0.02 + i * 0.025, 0.08 + i * 0.025))));
      inW.forEach((w, i) => set(w, "--draw", inOut(seg(sp, 0.05 + i * 0.025, 0.17 + i * 0.025))));
      set(el, "--core", inOut(seg(sp, 0.24, 0.36)));
      set(el, "--labels", soft(seg(sp, 0.34, 0.46)));
      const n = Math.round(MATCHED * soft(seg(sp, 0.27, 0.48)));
      if (count && n !== shown) { shown = n; count.textContent = n.toLocaleString("en-US"); }
      outW.forEach((w, i) => set(w, "--draw", inOut(seg(sp, 0.5 + i * 0.03, 0.6 + i * 0.03))));
      cards.forEach((c, i) => set(c, "--in", soft(seg(sp, 0.55 + i * 0.04, 0.66 + i * 0.04))));
      set(el, "--approve", inOut(seg(sp, 0.8, 0.9)));
      set(el, "--p", sp);
      const a = Math.min(3, Math.floor(sp * 4 + 0.02));
      if (a !== act) { act = a; el.dataset.act = String(a); steps.forEach((li, i) => { li.classList.toggle("is-done", i < a); li.classList.toggle("is-now", i === a); }); }
    };

    const fromScroll = () => {
      const b = el.getBoundingClientRect();
      return clamp(-b.top / Math.max(1, b.height - window.innerHeight));
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (wide.matches) p = fromScroll();
      else { if (auto0 < 0) auto0 = now; p = clamp((now - auto0) / 9000); }
      sp += (p - sp) * (1 - Math.exp(-dt * 7));
      if (Math.abs(p - sp) < 0.0005) sp = p;
      render();
      if (visible) raf = requestAnimationFrame(loop);
    };

    const fit = () => set(el, "--fit", Math.min(1, (window.innerHeight - 400) / H, (window.innerWidth - 96) / W));
    const setMode = () => { el.classList.toggle("is-pinned", wide.matches && !still); auto0 = -1; fit(); };
    setMode();
    wide.addEventListener("change", setMode);
    window.addEventListener("resize", fit, { passive: true });
    el.classList.toggle("is-live", !still);

    if (still) { p = sp = 1; render(); return () => { wide.removeEventListener("change", setMode); window.removeEventListener("resize", fit); }; }

    render();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el.querySelector(".mo-cv-stage") ?? el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); window.removeEventListener("resize", fit); };
  }, []);

  return (
    <div ref={root} className="mo-cv" data-act="3">
      <div className="mo-cv-pin">
        <div className="mo-cv-bg" aria-hidden="true" />

        <div className="hx-w mo-cv-inner">
          <header className="mo-cv-head">
            <span className="mo-cv-eyebrow">How it works</span>
            <h2 id="how-h" className="mo-cv-h">How Starlane works with your apps</h2>
          </header>

          <div className="mo-cv-fit"><div className="mo-cv-stage" aria-hidden="true">
            <svg className="mo-cv-wires" viewBox={`0 0 ${W} ${H}`} fill="none">
              <defs>
                <linearGradient id="mo-cv-in" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity=".15" /><stop offset="1" stopColor="#fff" stopOpacity=".85" />
                </linearGradient>
                <linearGradient id="mo-cv-out" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity=".2" />
                </linearGradient>
              </defs>
              {APP_Y.map((y) => (
                <g key={y} className="mo-cv-wire in">
                  <path className="base" d={inWire(y + 26)} />
                  <path className="draw" d={inWire(y + 26)} pathLength={1} stroke="url(#mo-cv-in)" />
                  <path className="pulse" d={inWire(y + 26)} pathLength={1} />
                </g>
              ))}
              {TASK_Y.map((y) => (
                <g key={y} className="mo-cv-wire out">
                  <path className="base" d={outWire(y)} />
                  <path className="draw" d={outWire(y)} pathLength={1} stroke="url(#mo-cv-out)" />
                  <path className="pulse" d={outWire(y)} pathLength={1} />
                </g>
              ))}
            </svg>

            <ul className="mo-cv-apps">
              {APPS.map((n) => (
                <li key={n} className="mo-cv-app">
                  <AppTile name={n} icon={iconForName(n)} size={30} />
                  <span>{n}</span>
                  <i>read-only</i>
                </li>
              ))}
            </ul>

            <div className="mo-cv-core">
              <span className="mo-cv-ring r1" /><span className="mo-cv-ring r2" /><span className="mo-cv-ring r3" />
              <span className="mo-cv-disc">
                <StarlaneMark variant="chrome" size={58} />
              </span>
              {LABELS.map((l, i) => <span key={l} className={`mo-cv-lbl l${i}`}>{l}</span>)}
              <span className="mo-cv-count"><b>{MATCHED.toLocaleString("en-US")}</b> lines matched into one record</span>
            </div>

            <div className="mo-cv-cards">
              {TASKS.map(([k, who, why]) => (
                <div key={k} className={`mo-cv-card${k === "Reminder" ? " is-appr" : ""}`}>
                  <small>{k}</small>
                  <b>{who}</b>
                  <span>{why}</span>
                  {k === "Reminder" && <em className="mo-cv-btn"><i className="a">Approve</i><i className="s">Approved · sent once</i></em>}
                </div>
              ))}
            </div>
          </div></div>

          <span className="mo-cv-rail" aria-hidden="true"><i /></span>
          <ol className="mo-cv-steps">
            {STEPS.map(([k, h, d], i) => (
              <li key={k} className={i < 3 ? "is-done" : "is-now"}>
                <span className="mo-cv-k"><em>{String(i + 1).padStart(2, "0")}</em>{k}</span>
                <b>{h}</b>
                <p>{d}</p>
              </li>
            ))}
          </ol>
          <p className="mo-cv-note">
            Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
