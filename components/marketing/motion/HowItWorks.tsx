"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";
import StarlaneMark from "@/components/brand/StarlaneMark";

// How Starlane works, in white glass. One frosted Starlane window sits on a
// soft pastel aura and changes scene with each step: your apps connect, they
// become one record, agents prepare the day's work, and you approve the
// reminder, which runs once. Tinted glass notes float in beside the window
// for each step. Desktop (1100px and up) is pinned and driven by scroll, and
// the step tabs jump to their scene. Narrower screens cycle the scenes on
// their own while in view, and the tabs switch them. Under reduced motion the
// tabs switch scenes and nothing plays by itself.

const STEPS: Array<[string, string, string]> = [
  ["Your apps", "Connect what you already run", "Starlane reads from the software your business uses today. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record", "Every figure, sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents", "The day's work, prepared", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["Approval", "You approve. It runs once.", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded with who, when and what changed."],
];

const APPS: Array<[string, string]> = [
  ["TallyPrime", "Ledgers and vouchers"],
  ["Zoho Books", "Invoices and payments"],
  ["Google Sheets", "Collections tracker"],
  ["Razorpay", "Payment links"],
  ["WhatsApp Business", "Customer replies"],
];

const ROWS: Array<[string, string, string]> = [
  ["Invoice INV-2041 · Meridian GmbH", "€48,200", "fact"],
  ["Bank line matched to INV-1988", "$12,450", "fact"],
  ["Days late, Meridian GmbH", "34 days", "calculation"],
  ["Promise to pay · Arlo Freight", "due Fri", "assumption"],
  ["Cash in next 14 days", "$61,300", "estimate"],
];

const TASKS: Array<[string, string, string, string]> = [
  ["Call first", "Meridian GmbH", "€48,200 · 34 days late · promise broken twice", "blue"],
  ["Reminder", "Arlo Freight", "2nd reminder · 21 days late · replies on WhatsApp", "peach"],
  ["Hold", "Kestrel Ltd", "Invoice disputed · no chasing until resolved", "rose"],
];

// Notes that float beside the window: [step, side, tint, title, detail]
const NOTES: Array<[number, "l" | "r", string, string, string]> = [
  [0, "l", "blue", "TallyPrime connected", "Read-only · synced 2 min ago"],
  [0, "r", "mint", "5 apps, one view", "Nothing in your books changes"],
  [1, "l", "peach", "INV-1988 matched", "Bank line · $12,450"],
  [1, "r", "lilac", "Every figure labelled", "Fact · calculation · assumption · estimate"],
  [2, "l", "blue", "Meridian GmbH", "Call first · evidence attached"],
  [2, "r", "rose", "Kestrel Ltd on hold", "Disputed, so no chasing"],
  [3, "l", "gold", "Approved · runs once", "Second press does nothing"],
  [3, "r", "mint", "Recorded", "Who, when and what changed"],
];

const TITLES = ["Connections", "Record", "Today", "Approval"];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function HowItWorks() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const tabs = Array.from(el.querySelectorAll<HTMLButtonElement>(".mo-lw-tab"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");
    const N = STEPS.length;

    let step = -1, raf = 0, visible = false, last = performance.now(), sp = 0, auto = 0, manual = false;
    const show = (s: number) => {
      if (s === step) return;
      step = s;
      el.dataset.step = String(s);
      tabs.forEach((t, i) => t.setAttribute("aria-selected", String(i === s)));
    };
    const fill = (i: number, v: number) => tabs[i]?.style.setProperty("--fill", v.toFixed(4));

    const fromScroll = () => {
      const b = el.getBoundingClientRect();
      return clamp(-b.top / Math.max(1, b.height - window.innerHeight));
    };

    const loop = (now: number) => {
      const real = Math.min(0.25, (now - last) / 1000); last = now;
      const dt = Math.min(0.05, real);
      if (wide.matches && !still) {
        const p = fromScroll();
        sp += (p - sp) * (1 - Math.exp(-dt * 8));
        if (Math.abs(p - sp) < 0.0005) sp = p;
        const x = Math.min(N - 0.0001, sp * N);
        const s = Math.floor(x);
        show(s);
        for (let i = 0; i < N; i++) fill(i, i < s ? 1 : i === s ? x - s : 0);
        el.style.setProperty("--approve", clamp((x - 3.25) / 0.3).toFixed(4));
      } else if (!still && !manual) {
        auto += real / 4.2;                                   // 4.2 s per scene
        const s = Math.floor(auto) % N;
        show(s);
        for (let i = 0; i < N; i++) fill(i, i === s ? auto % 1 : 0);
        el.style.setProperty("--approve", s === 3 ? clamp(((auto % 1) - 0.35) / 0.2).toFixed(4) : "0");
      }
      if (visible) raf = requestAnimationFrame(loop);
    };

    const onTab = (i: number) => () => {
      if (wide.matches && !still) {
        const b = el.getBoundingClientRect();
        const top = window.scrollY + b.top + (b.height - window.innerHeight) * ((i + 0.55) / N);
        window.scrollTo({ top, behavior: "smooth" });
      } else {
        manual = true;
        show(i);
        tabs.forEach((_, j) => fill(j, j === i ? 1 : 0));
        el.style.setProperty("--approve", i === 3 ? "1" : "0");
      }
    };
    const handlers = tabs.map((t, i) => { const h = onTab(i); t.addEventListener("click", h); return h; });

    const setMode = () => { el.classList.toggle("is-pinned", wide.matches && !still); };
    setMode();
    wide.addEventListener("change", setMode);
    el.classList.toggle("is-live", !still);
    show(0); fill(0, still ? 1 : 0);
    el.style.setProperty("--approve", "0");

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el.querySelector(".mo-lw-win") ?? el);
    return () => {
      io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode);
      tabs.forEach((t, i) => t.removeEventListener("click", handlers[i]));
    };
  }, []);

  return (
    <div ref={root} className="mo-lw" data-step="3">
      <div className="mo-lw-pin">
        <div className="mo-lw-aura" aria-hidden="true"><i /><i /><i /><i /></div>

        <div className="hx-w mo-lw-inner">
          <header className="mo-lw-head">
            <span className="mo-lw-eyebrow">How it works</span>
            <h2 id="how-h" className="mo-lw-h">How Starlane works with your apps</h2>
          </header>

          <div className="mo-lw-tabs" role="tablist" aria-label="How it works, step by step">
            {STEPS.map(([k], i) => (
              <button key={k} type="button" role="tab" className="mo-lw-tab" aria-selected={i === 3} aria-controls="mo-lw-desc">
                <span><em>{String(i + 1).padStart(2, "0")}</em>{k}</span>
                <i aria-hidden="true"><b /></i>
              </button>
            ))}
          </div>

          <div className="mo-lw-stage">
            {NOTES.map(([s, side, tint, t, d], i) => (
              <div key={i} className={`mo-lw-note ${side} t-${tint}`} data-s={s} aria-hidden="true">
                <b>{t}</b><span>{d}</span>
              </div>
            ))}

            <div className="mo-lw-win" aria-hidden="true">
              <div className="mo-lw-bar">
                <span className="dots"><i /><i /><i /></span>
                <span className="ttl"><StarlaneMark variant="mark" size={14} />Starlane <em>·</em> <span className="mo-lw-ttl">{TITLES.map((t, i) => <i key={t} data-s={i}>{t}</i>)}</span></span>
                <span className="live">Sample data</span>
              </div>

              <div className="mo-lw-scenes">
                <div className="mo-lw-scene apps" data-s="0">
                  {APPS.map(([n, d], i) => (
                    <div key={n} className="mo-lw-app" style={{ "--i": i } as React.CSSProperties}>
                      <AppTile name={n} icon={iconForName(n)} size={31} />
                      <span><b>{n}</b><small>{d}</small></span>
                      <em>Read-only</em>
                      <i className="ok">Connected</i>
                    </div>
                  ))}
                </div>

                <div className="mo-lw-scene rec" data-s="1">
                  <div className="mo-lw-th"><span>Item</span><span>Value</span><span>Label</span></div>
                  {ROWS.map(([a, b, c], i) => (
                    <div key={a} className="mo-lw-row" style={{ "--i": i } as React.CSSProperties}>
                      <span>{a}</span><b>{b}</b><i data-k={c}>{c}</i>
                    </div>
                  ))}
                </div>

                <div className="mo-lw-scene tasks" data-s="2">
                  {TASKS.map(([k, who, why, tint], i) => (
                    <div key={k} className={`mo-lw-task t-${tint}`} style={{ "--i": i } as React.CSSProperties}>
                      <small>{k}</small><b>{who}</b><span>{why}</span>
                      <em>Evidence</em>
                    </div>
                  ))}
                </div>

                <div className="mo-lw-scene appr" data-s="3">
                  <div className="mo-lw-msg">
                    <small>Reminder to Arlo Freight · WhatsApp</small>
                    <p>Hello, a gentle reminder that invoice INV-2017 for $9,800 is now 21 days past due. Could you share a payment date? Thank you.</p>
                    <ul>
                      <li>Invoice INV-2017 <b>fact</b></li>
                      <li>21 days late <b>calculation</b></li>
                      <li>Usually pays after a 2nd reminder <b>estimate</b></li>
                    </ul>
                  </div>
                  <div className="mo-lw-act">
                    <span className="mo-lw-approve"><i className="a">Approve and send</i><i className="s">Approved · sent once</i></span>
                    <span className="mo-lw-log">Logged at 10:42 · approved by the owner · runs at most once</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mo-lw-desc" id="mo-lw-desc" aria-live="polite">
            {STEPS.map(([k, h, d], i) => (
              <div key={k} data-s={i}><b>{h}</b><p>{d}</p></div>
            ))}
          </div>
          <p className="mo-lw-foot">
            Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
