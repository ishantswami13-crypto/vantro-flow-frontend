"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// How Starlane works, as a stack of glass layers driven by scroll. The apps
// stand on the bottom pane; as you scroll, each layer of Starlane drops onto
// the stack (one record, agents preparing the work, the owner's approval),
// light rises from the apps into the record, and at the end the stack turns
// to face you with the approval on top. The step text on the left changes
// with the active layer. Below 1100px the stack plays by itself once it is in
// view; under reduced motion it shows the finished state.

const APPS = [
  "TallyPrime", "QuickBooks Online", "Xero", "Zoho Books",
  "Google Sheets", "Gmail", "WhatsApp Business", "Razorpay",
  "Stripe", "Shopify", "HubSpot", "SAP Business One",
];

const ROWS: Array<[string, string, string]> = [
  ["Invoice INV-2041", "€48,200", "fact"],
  ["Bank line → INV-1988", "$12,450", "fact"],
  ["Promise · Arlo Freight", "due Fri", "assumption"],
  ["Credit note CN-118", "−$4,100", "fact"],
  ["Stock cover", "11 days", "calculation"],
];

const TASKS: Array<[string, string, string]> = [
  ["Call first", "Meridian GmbH", "€48,200 · 34 days late"],
  ["Reminder ready", "Arlo Freight", "second reminder · 21 days"],
  ["Hold", "Kestrel Ltd", "invoice disputed · no chasing"],
];

const STEPS: Array<[string, string, string]> = [
  ["Your apps", "Connect what you already run", "Starlane reads from the software your business uses today. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record", "Every figure, sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents", "The day's work, prepared", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["Approval", "You approve. It runs once.", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded with who, when and what changed."],
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const back = (k: number) => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

export function HowItWorks() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const tiles = Array.from(el.querySelectorAll<HTMLElement>(".mo-gs-tile"));
    const rows = Array.from(el.querySelectorAll<HTMLElement>(".mo-gs-row"));
    const tasks = Array.from(el.querySelectorAll<HTMLElement>(".mo-gs-task"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");
    const set = (k: string, v: number) => el.style.setProperty(k, v.toFixed(4));

    let p = 0, t = 0, last = performance.now(), raf = 0, visible = false, auto0 = -1;

    const render = () => {
      const untilt = ease(seg(p, 0.8, 0.93));
      const sway = still ? 0 : Math.sin(t * 0.5) * 2 * (1 - untilt);
      set("--rx", 57 - 39 * untilt);
      set("--rz", -38 + 30 * untilt + sway);
      set("--gap", 104 - 36 * untilt);
      set("--fin", untilt);
      el.classList.toggle("is-fin", untilt > 0.01);
      set("--d1", ease(seg(p, 0.24, 0.34)));
      set("--d2", ease(seg(p, 0.49, 0.59)));
      set("--d3", ease(seg(p, 0.74, 0.82)));
      set("--beam", seg(p, 0.2, 0.3));
      set("--flow", (t * 0.6) % 1);
      set("--approve", ease(seg(p, 0.9, 0.97)));
      set("--p", p);
      tiles.forEach((tile, i) => {
        const k = seg(p, 0.02 + i * 0.012, 0.1 + i * 0.012);
        tile.style.setProperty("--pop", (k <= 0 ? 0 : back(k)).toFixed(3));
      });
      rows.forEach((row, i) => row.style.setProperty("--in", ease(seg(p, 0.32 + i * 0.03, 0.38 + i * 0.03)).toFixed(3)));
      tasks.forEach((task, i) => task.style.setProperty("--in", ease(seg(p, 0.58 + i * 0.04, 0.65 + i * 0.04)).toFixed(3)));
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
      else { if (auto0 < 0) auto0 = now; p = clamp((now - auto0) / 11000); }
      render();
      if (visible) raf = requestAnimationFrame(loop);
    };

    el.classList.toggle("is-live", !still);
    const setMode = () => { el.classList.toggle("is-pinned", wide.matches && !still); auto0 = -1; };
    setMode();
    wide.addEventListener("change", setMode);

    if (still) { p = 1; render(); return () => wide.removeEventListener("change", setMode); }

    render();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el.querySelector(".mo-gs-stage") ?? el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); };
  }, []);

  return (
    <div ref={root} className="mo-gs" data-act="0">
      <div className="mo-gs-pin">
        <div className="mo-gs-aura" aria-hidden="true"><i /><i /><i /><i /><i /></div>

        <div className="hx-w mo-gs-grid">
          <div className="mo-gs-copy">
            <span className="mo-gs-eyebrow">How it works</span>
            <h2 id="how-h" className="mo-gs-h">How Starlane works with your apps</h2>
            <ol className="mo-gs-steps">
              {STEPS.map(([k, h, d], i) => (
                <li key={k} data-i={i}>
                  <span className="mo-gs-k"><em>{String(i + 1).padStart(2, "0")}</em>{k}</span>
                  <b>{h}</b>
                  <p>{d}</p>
                </li>
              ))}
            </ol>
            <div className="mo-gs-bar" aria-hidden="true">{STEPS.map(([k]) => <i key={k} />)}</div>
            <p className="mo-gs-note">
              Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.
            </p>
          </div>

          <div className="mo-gs-stage" aria-hidden="true">
            <div className="mo-gs-stack">
              <div className="mo-gs-pane l0">
                <span className="mo-gs-tag"><em>01</em>Your apps</span>
                <div className="mo-gs-apps">
                  {APPS.map((n) => (
                    <span key={n} className="mo-gs-tile">
                      <span className="mo-gs-beam" />
                      <span className="mo-gs-stand"><AppTile name={n} icon={iconForName(n)} size={46} /></span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="mo-gs-pane l1">
                <span className="mo-gs-tag"><em>02</em>One record</span>
                <div className="mo-gs-rows">
                  {ROWS.map(([a, b, c]) => (
                    <div key={a} className="mo-gs-row"><span>{a}</span><b>{b}</b><i data-k={c}>{c}</i></div>
                  ))}
                </div>
              </div>

              <div className="mo-gs-pane l2">
                <span className="mo-gs-tag"><em>03</em>Agents</span>
                <div className="mo-gs-tasks">
                  {TASKS.map(([a, b, c]) => (
                    <div key={a} className="mo-gs-task"><small>{a}</small><b>{b}</b><span>{c}</span></div>
                  ))}
                </div>
              </div>

              <div className="mo-gs-pane l3">
                <span className="mo-gs-tag"><em>04</em>Approval</span>
                <div className="mo-gs-ok">
                  <header><StarlaneMark variant="glyph" size={18} /><span>Waiting for you</span><small>09:41</small></header>
                  <p>Send the second reminder to <b>Arlo Freight</b>, 21 days overdue, by WhatsApp?</p>
                  <div className="mo-gs-btns"><i className="on">Approve</i><i>Review</i></div>
                  <div className="mo-gs-stamp"><b>Approved</b> by the owner · sent once · recorded</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
