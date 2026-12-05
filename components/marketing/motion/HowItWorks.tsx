"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// How Starlane works, as a stack of glass layers driven by scroll. The apps
// stand on the bottom pane; as you scroll, each layer of Starlane drops onto
// the stack (one record, then agents preparing the work), light rises from
// the apps into the record, and at the end the owner approves the reminder
// on the agents layer and the stack opens out. Motion eases toward the
// scroll position and leans gently with the pointer. The step text on the left changes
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
  ["Reminder", "Arlo Freight", "2nd reminder · 21 days late"],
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

    let p = 0, sp = 0, t = 0, last = performance.now(), raf = 0, visible = false, auto0 = -1;
    let mx = 0, my = 0, smx = 0, smy = 0;
    const inOut = (k: number) => k * k * (3 - 2 * k);
    const soft = (k: number) => 1 - Math.pow(1 - k, 5);

    const render = () => {
      const explode = inOut(seg(sp, 0.72, 1));
      const float = still ? 0 : Math.sin(t * 0.6) * 5;
      set("--rx", 56 - 6 * sp + smy * 3);
      set("--rz", -36 + 9 * sp + smx * 4);
      set("--gap", 100 + 22 * explode);
      set("--float", float);
      set("--d1", soft(seg(sp, 0.22, 0.38)));
      set("--d2", soft(seg(sp, 0.47, 0.63)));
      set("--beam", inOut(seg(sp, 0.16, 0.3)));
      set("--approve", inOut(seg(sp, 0.82, 0.93)));
      set("--p", sp);
      tiles.forEach((tile, i) => {
        const k = seg(sp, 0.02 + i * 0.012, 0.12 + i * 0.012);
        tile.style.setProperty("--pop", (k <= 0 ? 0 : back(k)).toFixed(3));
      });
      rows.forEach((row, i) => row.style.setProperty("--in", soft(seg(sp, 0.32 + i * 0.03, 0.4 + i * 0.03)).toFixed(3)));
      tasks.forEach((task, i) => task.style.setProperty("--in", soft(seg(sp, 0.57 + i * 0.04, 0.66 + i * 0.04)).toFixed(3)));
      el.dataset.act = String(Math.min(3, Math.floor(sp * 4)));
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
      const k = 1 - Math.exp(-dt * 6);                       // ease toward the scroll position
      sp += (p - sp) * k; smx += (mx - smx) * k * 0.5; smy += (my - smy) * k * 0.5;
      if (Math.abs(p - sp) < 0.0005) sp = p;
      render();
      if (visible) raf = requestAnimationFrame(loop);
    };

    el.classList.toggle("is-live", !still);
    const setMode = () => { el.classList.toggle("is-pinned", wide.matches && !still); auto0 = -1; };
    setMode();
    wide.addEventListener("change", setMode);

    if (still) { p = sp = 1; render(); return () => wide.removeEventListener("change", setMode); }
    const onMove = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
    window.addEventListener("pointermove", onMove, { passive: true });

    render();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el.querySelector(".mo-gs-stage") ?? el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); window.removeEventListener("pointermove", onMove); };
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
                    <div key={a} className="mo-gs-task"><small>{a}</small><b>{b}</b><span>{c}</span>
                      {a === "Reminder" && <span className="mo-gs-appr"><i className="a">Approve</i><i className="s">Approved · sent once</i></span>}
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
