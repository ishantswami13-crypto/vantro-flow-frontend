"use client";

import { useEffect, useRef } from "react";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// A curved wall of what Northmore does, seen from inside the curve: three rows
// of cards, each labelled with the part of Northmore it shows, on a cylinder that drift slowly in alternate directions and move with
// scroll. Every card is something the product does today, on sample data.
// The stage is laid out at 1280 x 620 and scaled to fit; under reduced motion
// it holds still.

type Body =
  | { k: "stat"; v: string; l: string; bar?: number }
  | { k: "list"; rows: Array<[string, string]> }
  | { k: "apps"; apps: Array<[string, string]> }
  | { k: "approve"; line: string };

type Card = { c: string; t: string; tone: [string, string]; b: Body };

// Each card is one part of Northmore (the small label) doing one job. Thirty
// different cards, ten per row, so nothing repeats on the wall.
const T: Record<string, [string, string]> = {
  Agents: ["#3E5C76", "#7C98B3"], Workflows: ["#4B6B3F", "#97B07A"], Vault: ["#384A63", "#8296B5"],
  Security: ["#2F5D5A", "#76A8A0"], Intelligence: ["#5A3F6E", "#A486BD"], Spaces: ["#6B5B2E", "#BFA764"],
  Decisions: ["#5F4B32", "#B39A73"], Approvals: ["#6E3B3B", "#B97C70"], "Command Center": ["#355B6B", "#7EAFC2"],
  Connectors: ["#5B4A73", "#9F8BC0"], Memory: ["#743F55", "#C08399"], Collections: ["#41613A", "#8CB57E"],
};
const card = (c: string, t: string, b: Body): Card => ({ c, t, tone: T[c], b });

const CARDS: Card[] = [
  // Row 1
  card("Agents", "Agent run", { k: "list", rows: [["Read 6 ledgers", "Done"], ["Matched 4 bank feeds", "Done"], ["Drafted 1 letter", "Waiting"]] }),
  card("Security", "Read-only by design", { k: "list", rows: [["Ledgers", "Read-only"], ["Bank statements", "Read-only"], ["Changes to your books", "None"]] }),
  card("Workflows", "Build your own", { k: "list", rows: [["When an invoice is 21 days late", "Trigger"], ["Draft a polite reminder", "Agent"], ["Wait for my approval", "Step"]] }),
  card("Vault", "Every record, one place", { k: "list", rows: [["Ledgers", "14 entities"], ["Bank statements", "230 lines"], ["Contracts and policies", "38 files"]] }),
  card("Intelligence", "Signal spotted", { k: "stat", v: "3 customers", l: "paying slower than their usual pattern", bar: 46 }),
  card("Spaces", "One account, every company", { k: "list", rows: [["Halden UK", "GBP"], ["Halden GmbH", "EUR"], ["Halden India", "INR"]] }),
  card("Decisions", "Decision with evidence", { k: "approve", line: "Hold new orders for Kestrel Ltd until €22,000 clears" }),
  card("Command Center", "Cash at risk", { k: "stat", v: "$212,400", l: "overdue more than 30 days", bar: 38 }),
  card("Connectors", "Connections", { k: "apps", apps: [["Google Sheets", "Live"], ["TallyPrime", "Live"], ["Gmail", "Live"]] }),
  card("Memory", "What Northmore learned", { k: "list", rows: [["Meridian GmbH", "Pays on the 28th"], ["Arlo Freight", "Replies to email"], ["Dura Imports", "Partial payer"]] }),
  // Row 2
  card("Collections", "Who to call first", { k: "list", rows: [["Meridian GmbH", "€48,200"], ["Arlo Freight", "$31,900"], ["Rivera Retail", "$12,450"]] }),
  card("Approvals", "Reminder ready", { k: "approve", line: "Second reminder to Arlo Freight, 21 days overdue" }),
  card("Agents", "Bank matching", { k: "stat", v: "212 of 230", l: "bank lines matched to invoices", bar: 92 }),
  card("Security", "Audit trail", { k: "list", rows: [["Approved by", "Owner"], ["When", "10:42"], ["Ran", "Once"]] }),
  card("Workflows", "Running for you", { k: "list", rows: [["Weekly overdue review", "On"], ["Promise follow-up", "On"], ["Supplier run check", "Paused"]] }),
  card("Vault", "Ask your files", { k: "list", rows: [["Which invoices are disputed?", "4 found"], ["Show Kestrel's contract", "Opened"], ["Last bank import", "Today"]] }),
  card("Intelligence", "Credit watch", { k: "list", rows: [["Kestrel Ltd", "Over limit"], ["Sato & Co", "Near limit"], ["Bloom Agro", "Clear"]] }),
  card("Command Center", "Morning brief", { k: "list", rows: [["Collected overnight", "$18,240"], ["New overdue", "3"], ["Needs you", "2"]] }),
  card("Spaces", "Currencies, as booked", { k: "list", rows: [["EUR", "€1.12M"], ["GBP", "£402K"], ["INR", "₹3.8Cr"]] }),
  card("Decisions", "Options compared", { k: "list", rows: [["Call today", "Recommended"], ["Email reminder", "Slower"], ["Wait a week", "Risky"]] }),
  // Row 3
  card("Agents", "Month-end close", { k: "stat", v: "72%", l: "reconciled across 14 entities", bar: 72 }),
  card("Collections", "Promises to watch", { k: "list", rows: [["Dura Imports", "Due Fri"], ["Kestrel Ltd", "Missed"], ["Noor Traders", "Kept"]] }),
  card("Security", "You stay in control", { k: "list", rows: [["Messages sent without you", "Never"], ["Each approved step runs", "Once"], ["Every figure", "Sourced"]] }),
  card("Workflows", "Supplier run", { k: "stat", v: "$84,300", l: "bills to pay in the next 7 days", bar: 64 }),
  card("Approvals", "Payment plan ready", { k: "approve", line: "Offer Dura Imports three monthly payments of $6,400" }),
  card("Intelligence", "Stock and cash", { k: "stat", v: "41 days", l: "of stock cover tying up $96,000", bar: 55 }),
  card("Memory", "How your team works", { k: "list", rows: [["Calls before 11am", "Preferred"], ["Reminders", "Polite first"], ["Disputes", "Never chased"]] }),
  card("Collections", "Collections plan", { k: "stat", v: "$1.28M", l: "collected this quarter, 92% of plan", bar: 92 }),
  card("Connectors", "Bring your data", { k: "apps", apps: [["Excel", "Live"], ["Bank statement import", "Live"], ["Razorpay", "Planned"]] }),
  card("Command Center", "Every entity", { k: "list", rows: [["Halden UK", "On plan"], ["Halden GmbH", "2 overdue"], ["Halden India", "On plan"]] }),
];

const ROWS = 3;
const PER_ROW = 10;
const R = 1500;
const STEP = 312 / R;              // card 288 px + 24 px gap, in radians
const SPAN = (STEP * PER_ROW) / 2; // half of the arc the row wraps around
const ROW_Y = [-214, 0, 214];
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
    <ul className="mo-mini mo-rows">{b.apps.map(([n, s]) => <li key={n}><span className="mo-app"><AppTile name={n} icon={iconForName(n)} size={22} />{n}</span><b className={s === "Live" ? "mo-on" : "mo-plan"}>{s}</b></li>)}</ul>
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
      h.style.height = `${Math.round(690 * k)}px`;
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

  const all = CARDS.slice(0, ROWS * PER_ROW);
  return (
    <div ref={host} className="mo-wall" role="img" aria-label="A curved wall of what Northmore does, on sample data: agents, workflows you build, the Vault, security and approvals, intelligence, spaces for each company, decisions with evidence, the Command Center, connectors, memory and collections.">
      <div ref={stage} className="mo-stage" aria-hidden="true">
        {all.map((c, n) => (
          <article key={n} className="mo-card" style={{ "--a": c.tone[0], "--b": c.tone[1] } as React.CSSProperties}>
            <span className="mo-cat">{c.c}</span>
            <h3>{c.t}</h3>
            <Mini b={c.b} />
          </article>
        ))}
      </div>
    </div>
  );
}
