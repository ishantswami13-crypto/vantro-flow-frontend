"use client";

import { useEffect, useRef } from "react";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// A curved wall of Starlane work, seen from inside the curve: three rows of
// cards on a cylinder that drift slowly in alternate directions and move with
// scroll. Every card is something the product does today, on sample data.
// The stage is laid out at 1280 x 620 and scaled to fit; under reduced motion
// it holds still.

type Body =
  | { k: "stat"; v: string; l: string; bar?: number }
  | { k: "list"; rows: Array<[string, string]> }
  | { k: "apps"; apps: Array<[string, string]> }
  | { k: "approve"; line: string };

type Card = { t: string; tone: [string, string]; b: Body };

const CARDS: Card[] = [
  { t: "Who to call first", tone: ["#3E5C76", "#7C98B3"], b: { k: "list", rows: [["Meridian GmbH", "€48,200"], ["Arlo Freight", "$31,900"], ["Rivera Retail", "$12,450"]] } },
  { t: "Bank matching", tone: ["#4B6B3F", "#97B07A"], b: { k: "stat", v: "212 of 230", l: "bank lines matched to invoices", bar: 92 } },
  { t: "Promises to watch", tone: ["#7A4E2D", "#C9956A"], b: { k: "list", rows: [["Dura Imports", "Due Fri"], ["Kestrel Ltd", "Missed"], ["Noor Traders", "Kept"]] } },
  { t: "Connections", tone: ["#5B4A73", "#9F8BC0"], b: { k: "apps", apps: [["Google Sheets", "Live"], ["TallyPrime", "Live"], ["Gmail", "Live"]] } },
  { t: "Supplier run", tone: ["#2F5D5A", "#76A8A0"], b: { k: "stat", v: "$84,300", l: "bills to pay in the next 7 days", bar: 64 } },
  { t: "Reminder ready", tone: ["#6E3B3B", "#B97C70"], b: { k: "approve", line: "Second reminder to Arlo Freight, 21 days overdue" } },
  { t: "Morning brief", tone: ["#384A63", "#8296B5"], b: { k: "list", rows: [["Collected overnight", "$18,240"], ["New overdue", "3"], ["Needs you", "2"]] } },
  { t: "Cash at risk", tone: ["#6B5B2E", "#BFA764"], b: { k: "stat", v: "$212,400", l: "overdue more than 30 days", bar: 38 } },
  { t: "Month-end close", tone: ["#3F5E4B", "#88AE93"], b: { k: "stat", v: "72%", l: "reconciled across 14 entities", bar: 72 } },
  { t: "Currencies, as booked", tone: ["#4E4A6B", "#9893C1"], b: { k: "list", rows: [["EUR", "€1.12M"], ["GBP", "£402K"], ["INR", "₹3.8Cr"]] } },
  { t: "Credit watch", tone: ["#743F55", "#C08399"], b: { k: "list", rows: [["Kestrel Ltd", "Over limit"], ["Sato & Co", "Near limit"], ["Bloom Agro", "Clear"]] } },
  { t: "Agent run", tone: ["#2E4F63", "#6F9DB8"], b: { k: "list", rows: [["Read 6 ledgers", "Done"], ["Matched 4 bank feeds", "Done"], ["Drafted 1 letter", "Waiting"]] } },
  { t: "Decision with evidence", tone: ["#5F4B32", "#B39A73"], b: { k: "approve", line: "Hold new orders for Kestrel Ltd until €22,000 clears" } },
  { t: "Collections plan", tone: ["#41613A", "#8CB57E"], b: { k: "stat", v: "$1.28M", l: "collected this quarter, 92% of plan", bar: 92 } },
  { t: "What Starlane learned", tone: ["#5A3F6E", "#A486BD"], b: { k: "list", rows: [["Meridian GmbH", "Pays on the 28th"], ["Arlo Freight", "Replies to email"], ["Dura Imports", "Partial payer"]] } },
  { t: "Stock and cash", tone: ["#355B6B", "#7EAFC2"], b: { k: "stat", v: "41 days", l: "of stock cover tying up $96,000", bar: 55 } },
];

const ROWS = 3;
const PER_ROW = 10;
const R = 1500;
const STEP = 312 / R;              // card 288 px + 24 px gap, in radians
const SPAN = (STEP * PER_ROW) / 2; // half of the arc the row wraps around
const ROW_Y = [-206, 0, 206];
const DRIFT = [0.012, -0.009, 0.014];

function Mini({ b }: { b: Body }) {
  if (b.k === "stat") return (
    <div className="mo-mini">
      <p className="mo-v">{b.v}</p>
      <p className="mo-l">{b.l}</p>
      {b.bar != null && <span className="mo-bar"><i style={{ width: `${b.bar}%` }} /></span>}
    </div>
  );
  if (b.k === "list") return (
    <ul className="mo-mini mo-rows">{b.rows.map(([a, v]) => <li key={a}><span>{a}</span><b>{v}</b></li>)}</ul>
  );
  if (b.k === "apps") return (
    <ul className="mo-mini mo-rows">{b.apps.map(([n, s]) => <li key={n}><span className="mo-app"><AppTile name={n} icon={iconForName(n)} size={22} />{n}</span><b className="mo-on">{s}</b></li>)}</ul>
  );
  return (
    <div className="mo-mini">
      <p className="mo-l" style={{ color: "#1A1B1E", fontSize: 13 }}>{b.line}</p>
      <p className="mo-btns"><span className="on">Approve</span><span>Review</span></p>
    </div>
  );
}

export function CardWall() {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = host.current, s = stage.current;
    if (!h || !s) return;
    const cards = Array.from(s.querySelectorAll<HTMLElement>(".mo-card"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = [0.3, 0.1, 0.45];
    const fit = () => {
      // Narrow screens keep the cards legible and let the curve run past the edges.
      const k = Math.max(0.52, Math.min(1, h.clientWidth / 1280));
      s.style.transform = `scale(${k})`;
      h.style.height = `${Math.round(640 * k)}px`;
    };
    const place = (scroll: number) => {
      cards.forEach((c, n) => {
        const row = Math.floor(n / PER_ROW), i = n % PER_ROW;
        let a = i * STEP - SPAN + off[row] + scroll * (row % 2 ? -0.35 : 0.35);
        a = ((((a + SPAN) % (2 * SPAN)) + 2 * SPAN) % (2 * SPAN)) - SPAN;
        const fade = Math.max(0, Math.min(1, (SPAN - Math.abs(a)) / (STEP * 1.2)));
        c.style.transform = `translate3d(-50%, calc(-50% + ${ROW_Y[row]}px), ${R}px) rotateY(${a}rad) translateZ(${-R}px)`;
        c.style.opacity = fade.toFixed(3);
      });
    };
    const scrollT = () => {
      const r = h.getBoundingClientRect();
      return (window.innerHeight - r.top) / (window.innerHeight + r.height);
    };
    fit();
    place(scrollT());
    if (still) { const ro = new ResizeObserver(fit); ro.observe(h); return () => ro.disconnect(); }
    let raf = 0, last = 0, on = false;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (let r = 0; r < ROWS; r++) off[r] += DRIFT[r] * dt * 2.2;
      place(scrollT());
      if (on) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([en]) => {
      if (en.isIntersecting && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(loop); }
      else if (!en.isIntersecting) { on = false; cancelAnimationFrame(raf); }
    });
    io.observe(h);
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); };
  }, []);

  const all = Array.from({ length: ROWS * PER_ROW }, (_, n) => CARDS[(n * 7 + Math.floor(n / PER_ROW) * 3) % CARDS.length]);
  return (
    <div ref={host} className="mo-wall" role="img" aria-label="A curved wall of Starlane work on sample data: who to call first, bank matching, promises to watch, supplier runs, reminders waiting for approval, the morning brief, cash at risk and more.">
      <div ref={stage} className="mo-stage" aria-hidden="true">
        {all.map((c, n) => (
          <article key={n} className="mo-card" style={{ "--a": c.tone[0], "--b": c.tone[1] } as React.CSSProperties}>
            <h3>{c.t}</h3>
            <Mini b={c.b} />
          </article>
        ))}
      </div>
    </div>
  );
}
