"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// How Starlane works with the apps a business already runs, told by scroll.
// On wide screens the section pins and scroll progress (0 to 1) drives four
// acts: the apps fly in from depth and settle into a panel; lines draw from
// them into Starlane, which wakes and does its three jobs; the prepared work
// builds card by card; and the reminder is approved, sent once and recorded.
// Each animated element carries a start (data-s) and length (data-l) on that
// timeline, and gets its own progress as --k. On phones there is no pin: each
// element plays once as it enters the screen. Reduced motion shows the end
// state.

const APPS = [
  "TallyPrime", "QuickBooks Online", "Xero", "Zoho Books",
  "Google Sheets", "Gmail", "WhatsApp Business", "Razorpay",
  "Stripe", "Shopify", "HubSpot", "SAP Business One",
];

const DOES: Array<[string, string]> = [
  ["Reads", "read-only"],
  ["Matches", "invoices, payments, bank"],
  ["Labels", "every figure"],
];

const STEPS: Array<[string, string]> = [
  ["Connect your apps", "Starlane reads from the software you already use. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record, every figure sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents prepare the work", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["You approve, it runs once", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded."],
];

const short = (n: string) => n.replace(" Online", "").replace(" Business One", " B1").replace(" Business", "");

// Where each app starts before it flies into the panel (x, y in px, z depth, turn).
const FROM = APPS.map((_, i) => {
  const a = (i / APPS.length) * Math.PI * 2 + 0.6;
  return { x: Math.round(Math.cos(a) * (260 + (i % 3) * 60)), y: Math.round(Math.sin(a) * (180 + (i % 2) * 50)), z: -500 - (i % 4) * 160, r: ((i * 37) % 60) - 30 };
});

const sk = (s: number, l: number) => ({ "data-s": s, "data-l": l });

export function HowItWorks() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = Array.from(el.querySelectorAll<HTMLElement>("[data-s]"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");

    const setAll = (p: number) => {
      el.style.setProperty("--p", p.toFixed(4));
      el.dataset.act = String(Math.min(3, Math.floor(p * 4)));
      for (const it of items) {
        const s = Number(it.dataset.s), l = Number(it.dataset.l);
        const k = Math.min(1, Math.max(0, (p - s) / l));
        it.style.setProperty("--k", k.toFixed(3));
      }
    };

    if (still) { el.classList.add("is-still"); setAll(1); return; }

    let raf = 0;
    let io: IntersectionObserver | null = null;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const span = r.height - window.innerHeight;
        setAll(Math.min(1, Math.max(0, -r.top / Math.max(1, span))));
      });
    };

    const mode = () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect(); io = null;
      if (wide.matches) {
        el.classList.add("is-pinned"); el.classList.remove("is-reveal");
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      } else {
        // Phones: no pin. Each element plays once as it enters the screen.
        el.classList.remove("is-pinned"); el.classList.add("is-reveal");
        el.dataset.act = "3";
        for (const it of items) it.style.setProperty("--k", "0");
        io = new IntersectionObserver((es) => es.forEach((e) => {
          if (e.isIntersecting) { (e.target as HTMLElement).style.setProperty("--k", "1"); io?.unobserve(e.target); }
        }), { rootMargin: "0px 0px -12% 0px" });
        items.forEach((it) => io!.observe(it));
      }
    };
    mode();
    wide.addEventListener("change", mode);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); io?.disconnect(); wide.removeEventListener("change", mode); };
  }, []);

  return (
    <div ref={root} className="mo-hw" data-act="0">
      <div className="mo-hw-pin">
        <div className="mo-hw-acts" aria-hidden="true">
          {STEPS.map(([t, d], i) => (
            <div key={t} className="mo-hw-act" data-i={i}>
              <em>{String(i + 1).padStart(2, "0")} / 04</em>
              <b>{t}</b>
              <p>{d}</p>
            </div>
          ))}
        </div>

        <div className="mo-how-stage">
          <div className="mo-how-col mo-how-apps" {...sk(0.02, 0.1)}>
            <p className="mo-how-cap">Your apps</p>
            <ul>
              {APPS.map((n, i) => (
                <li key={n} {...sk(0.03 + i * 0.012, 0.09)} style={{ "--fx": `${FROM[i].x}px`, "--fy": `${FROM[i].y}px`, "--fz": `${FROM[i].z}px`, "--fr": `${FROM[i].r}deg` } as React.CSSProperties}>
                  <AppTile name={n} icon={iconForName(n)} size={52} />
                  <span>{short(n)}</span>
                </li>
              ))}
            </ul>
          </div>

          <svg className="mo-how-wire l" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true" {...sk(0.26, 0.1)}>
            {[40, 100, 150, 200, 260].map((y, i) => (
              <g key={y}>
                <path d={`M0 ${y} C 50 ${y}, 50 150, 100 150`} className="w" pathLength={1} />
                <path d={`M0 ${y} C 50 ${y}, 50 150, 100 150`} className="f" pathLength={1} style={{ animationDelay: `${i * -0.5}s` }} />
              </g>
            ))}
          </svg>

          <div className="mo-how-col mo-how-core">
            <div className="mo-how-disc" {...sk(0.32, 0.08)}><StarlaneMark variant="glyph" size={58} /><span className="mo-how-ring" /></div>
            <p className="mo-how-name">Starlane</p>
            <ul>
              {DOES.map(([a, b], i) => <li key={a} {...sk(0.38 + i * 0.035, 0.04)}><b>{a}</b> {b}<i aria-hidden="true">✓</i></li>)}
            </ul>
          </div>

          <svg className="mo-how-wire r" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true" {...sk(0.5, 0.08)}>
            {[60, 150, 240].map((y, i) => (
              <g key={y}>
                <path d={`M0 150 C 50 150, 50 ${y}, 100 ${y}`} className="w" pathLength={1} />
                <path d={`M0 150 C 50 150, 50 ${y}, 100 ${y}`} className="f" pathLength={1} style={{ animationDelay: `${i * -0.6 - 0.3}s` }} />
              </g>
            ))}
          </svg>

          <div className="mo-how-col mo-how-out">
            <p className="mo-how-cap">What you see</p>
            <div className="mo-how-card" {...sk(0.55, 0.07)}>
              <small>Who to call first</small>
              <ol><li><span>Meridian GmbH</span><b>€48,200</b></li><li><span>Arlo Freight</span><b>$31,900</b></li></ol>
            </div>
            <div className="mo-how-card mo-how-rem" {...sk(0.61, 0.07)}>
              <small>Reminder ready</small>
              <p>Second reminder to Arlo Freight, 21 days overdue</p>
              <span className="mo-how-btns"><i className="on">Approve</i><i>Review</i></span>
              <span className="mo-how-stamp" {...sk(0.8, 0.06)}><b>Approved</b> · sent once · recorded 09:41</span>
            </div>
            <div className="mo-how-card" {...sk(0.67, 0.07)}>
              <small>Cash at risk</small>
              <p className="mo-how-v">$212,400</p>
              <span className="mo-how-bar"><i /></span>
            </div>
          </div>
        </div>

        <div className="mo-hw-rail" aria-hidden="true">
          {STEPS.map(([t], i) => <span key={t} data-i={i}>{t}</span>)}
          <i className="mo-hw-fill" />
        </div>
      </div>

      <ol className="mo-how-steps">
        {STEPS.map(([t, d], i) => (
          <li key={t}>
            <em>{String(i + 1).padStart(2, "0")}</em>
            <b>{t}</b>
            <p>{d}</p>
          </li>
        ))}
      </ol>
      <p className="mo-how-note">Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.</p>
    </div>
  );
}
