"use client";

import { useEffect, useRef } from "react";

// The path every action takes, as a flight through six gates of light. Each
// gate is one stage; scrolling moves you forward through them while a sample
// reminder holds the centre and its status changes as it clears each gate.
// A card beside the tunnel names the stage, the control behind it and the
// line it leaves in the audit record. Narrow screens and reduced motion get
// the six stages as a list of cards instead.
//
// Every stage describes a control that exists today (see /security#controls).

type Stage = { n: string; name: string; tag: string; body: string; log: string; status: string };

const STAGES: Stage[] = [
  { n: "01", name: "Read", tag: "Read-only", body: "Records come from your systems through read-only connections. Nothing is written back.", log: "09:12  14 open invoices read from the TallyPrime export", status: "Read from TallyPrime" },
  { n: "02", name: "Prepare", tag: "Sourced", body: "An agent drafts the step, with every figure labelled fact, calculation, assumption or estimate.", log: "09:13  Second reminder drafted, invoice 21 days overdue (fact)", status: "Draft ready · figures sourced" },
  { n: "03", name: "Check", tag: "Hard limits", body: "A policy check blocks what Starlane may never do: mark payments received, change amounts or delete records.", log: "09:13  Allowed. No amount, status or record changed", status: "Policy check passed" },
  { n: "04", name: "Approve", tag: "Human decision", body: "A person confirms on the page. Opening an approval link changes nothing.", log: "09:41  Approved by the owner on mobile", status: "Approved by the owner" },
  { n: "05", name: "Run once", tag: "Idempotent", body: "The approved action is claimed atomically and runs at most once, with the exact text approved.", log: "09:41  Sent once, identical to the approved draft", status: "Sent once" },
  { n: "06", name: "Record", tag: "Append-only", body: "Who decided, when, and the values before and after, in a log that is only ever added to.", log: "09:41  Before and after written to the audit trail", status: "Recorded · append-only" },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const DEPTH = 760;

export function ActionPath() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const gates = Array.from(el.querySelectorAll<HTMLElement>(".mo-tun-gate"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");
    let raf = 0, visible = false, cur = -1;

    const render = () => {
      if (!el.classList.contains("is-pinned")) return;
      const b = el.getBoundingClientRect();
      const p = clamp(-b.top / Math.max(1, b.height - window.innerHeight));
      const pos = p * (gates.length - 1) + 0.0001;
      gates.forEach((g, i) => {
        const d = i - pos;                                     // gates ahead are positive
        const z = -d * DEPTH;
        const fade = d < 0 ? clamp(1 + d * 2.4) : clamp(1 - (d - 3) * 0.5);
        g.style.transform = `translate3d(-50%,-50%,${z.toFixed(1)}px)`;
        g.style.opacity = fade.toFixed(3);
        g.style.visibility = fade <= 0.01 ? "hidden" : "visible";
      });
      el.style.setProperty("--p", p.toFixed(4));
      el.style.setProperty("--travel", (pos * 120).toFixed(1));
      const act = Math.min(gates.length - 1, Math.round(pos));
      if (act !== cur) { cur = act; el.dataset.act = String(act); }
    };

    const loop = () => { render(); if (visible) raf = requestAnimationFrame(loop); };
    const setMode = () => {
      el.classList.toggle("is-pinned", wide.matches && !still);
      if (!el.classList.contains("is-pinned")) gates.forEach((g) => { g.style.transform = ""; g.style.opacity = ""; g.style.visibility = ""; });
      render();
    };
    setMode();
    wide.addEventListener("change", setMode);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); };
  }, []);

  return (
    <div ref={root} className="mo-tun" data-act="0">
      <div className="mo-tun-pin">
        <div className="mo-tun-space" aria-hidden="true">
          <div className="mo-tun-fog"><i /><i /><i /></div>
          <div className="mo-tun-floor" />
          <div className="mo-tun-depth">
            {STAGES.map((s, i) => (
              <div key={s.n} className="mo-tun-gate" data-i={i}>
                <span className="mo-tun-glow" />
                <span className="mo-tun-ring" />
                <span className="mo-tun-gname"><em>{s.n}</em>{s.name}</span>
              </div>
            ))}
          </div>
          <div className="mo-tun-chip">
            <small>Reminder · Arlo Freight</small>
            <b>$31,900</b>
            <span className="mo-tun-status">{STAGES.map((s) => <i key={s.n}>{s.status}</i>)}</span>
          </div>
        </div>

        <div className="hx-w mo-tun-grid">
          <header className="mo-tun-head">
            <span className="mo-tun-eyebrow">Six stages · One record</span>
            <h2 id="path-h" className="mo-tun-h">The Path Every Action Takes</h2>
            <p className="mo-tun-sub">Agents prepare the work. Every action passes six fixed stages, in order, and leaves a line in the record.</p>
          </header>

          <ol className="mo-tun-cards">
            {STAGES.map((s, i) => (
              <li key={s.n} data-i={i}>
                <span className="mo-tun-mini" aria-hidden="true" />
                <small>Stage {s.n} of 06</small>
                <b>{s.name}</b>
                <em>{s.tag}</em>
                <p>{s.body}</p>
                <code>{s.log}</code>
              </li>
            ))}
          </ol>
        </div>

        <div className="mo-tun-rail" aria-hidden="true">
          <div className="mo-tun-line"><i /></div>
          <ol>{STAGES.map((s) => <li key={s.n}><em>{s.n}</em>{s.name}</li>)}</ol>
        </div>
      </div>
      <p className="hx-w mo-tun-note">Sample data on a fictional business.</p>
    </div>
  );
}
