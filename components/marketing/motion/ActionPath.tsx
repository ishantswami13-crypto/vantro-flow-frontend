"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";

// The path every action takes, hung as a gallery. Six stages, six paintings
// from the European collections, each with a museum label that names the
// stage, the control behind it and the line it leaves in the audit record.
// On wide screens the section pins and scrolling walks the gallery: the
// painting in front of you is lit, the others sit in the dark, and a gold rail
// shows a sample reminder moving through the stages. Narrow screens and
// reduced motion get a swipeable row instead.
//
// Every stage describes a control that exists today (see /security#controls).
// Paintings: images of works in the State Hermitage Museum, public domain,
// published as CC0.

type Stage = {
  n: string; name: string; tag: string; body: string; log: string;
  src: string; w: number; h: number; art: string; artist: string; year: string;
};

const STAGES: Stage[] = [
  { n: "I", name: "Read", tag: "Read-only", body: "Records come from your systems through read-only connections. Nothing is written back.", log: "09:12  14 open invoices read from the TallyPrime export",
    src: "/art/monet-waterloo-bridge.webp", w: 1400, h: 897, art: "Waterloo Bridge, Effect of Fog", artist: "Claude Monet", year: "1903" },
  { n: "II", name: "Prepare", tag: "Sourced", body: "An agent drafts the step, with every figure labelled fact, calculation, assumption or estimate.", log: "09:13  Second reminder drafted, invoice 21 days overdue (fact)",
    src: "/art/pissarro-boulevard-montmartre.webp", w: 1400, h: 1102, art: "Boulevard Montmartre in Paris", artist: "Camille Pissarro", year: "1897" },
  { n: "III", name: "Check", tag: "Hard limits", body: "A policy check blocks what Starlane may never do: mark payments received, change amounts or delete records.", log: "09:13  Allowed. No amount, status or record changed",
    src: "/art/lorrain-morning-harbour.webp", w: 1400, h: 1071, art: "Morning in the Harbour", artist: "Claude Lorrain", year: "c. 1634" },
  { n: "IV", name: "Approve", tag: "Human decision", body: "A person confirms on the page. Opening an approval link changes nothing.", log: "09:41  Approved by the owner on mobile",
    src: "/art/rembrandt-old-man-red.webp", w: 1067, h: 1400, art: "Portrait of an Old Man in Red", artist: "Rembrandt", year: "c. 1652" },
  { n: "V", name: "Run once", tag: "Idempotent", body: "The approved action is claimed atomically and runs at most once, with the exact text approved.", log: "09:41  Sent once, identical to the approved draft",
    src: "/art/friedrich-sailing-ship.webp", w: 1087, h: 1400, art: "On a Sailing Ship", artist: "Caspar David Friedrich", year: "1818" },
  { n: "VI", name: "Record", tag: "Append-only", body: "Who decided, when, and the values before and after, in a log that is only ever added to.", log: "09:41  Before and after written to the audit trail",
    src: "/art/robert-arch-st-peters.webp", w: 872, h: 1400, art: "Landscape with an Arch and the Dome of St Peter's", artist: "Hubert Robert", year: "1760s" },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function ActionPath() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const track = el.querySelector<HTMLElement>(".mo-gal-track")!;
    const items = Array.from(el.querySelectorAll<HTMLElement>(".mo-gal-item"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 1100px)");
    let raf = 0, visible = false, centers: number[] = [], cur = -1;

    const measure = () => {
      track.style.transform = "none";
      centers = items.map((it) => it.offsetLeft + it.offsetWidth / 2);
    };

    const render = () => {
      if (!el.classList.contains("is-pinned")) return;
      const b = el.getBoundingClientRect();
      const p = clamp(-b.top / Math.max(1, b.height - window.innerHeight));
      const last = centers.length - 1;
      const pos = p * last;                                  // 0..5, which painting is in front
      const i0 = Math.floor(pos), k = pos - i0;
      const c = centers[i0] + (centers[Math.min(last, i0 + 1)] - centers[i0]) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
      track.style.transform = `translate3d(${(window.innerWidth / 2 - c).toFixed(1)}px,0,0)`;
      items.forEach((it, i) => {
        const d = i - pos;
        it.style.setProperty("--f", Math.max(0, 1 - Math.abs(d) * 1.15).toFixed(3));
        it.style.setProperty("--d", Math.max(-1, Math.min(1, d)).toFixed(3));
      });
      el.style.setProperty("--p", p.toFixed(4));
      const act = Math.round(pos);
      if (act !== cur) { cur = act; el.dataset.act = String(act); }
    };

    const loop = () => { render(); if (visible) raf = requestAnimationFrame(loop); };

    const setMode = () => {
      const pin = wide.matches && !still;
      el.classList.toggle("is-pinned", pin);
      if (pin) { measure(); render(); }
      else { track.style.transform = ""; items.forEach((it) => { it.style.removeProperty("--f"); it.style.removeProperty("--d"); }); }
    };
    setMode();
    wide.addEventListener("change", setMode);
    const onResize = () => { if (el.classList.contains("is-pinned")) { measure(); render(); } };
    window.addEventListener("resize", onResize);

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); wide.removeEventListener("change", setMode); window.removeEventListener("resize", onResize); };
  }, []);

  return (
    <div ref={root} className="mo-gal" data-act="0">
      <div className="mo-gal-pin">
        <header className="hx-w mo-gal-head">
          <div>
            <span className="mo-gal-eyebrow">Six stages · One record</span>
            <h2 id="path-h" className="mo-gal-h">The Path Every Action Takes</h2>
          </div>
          <p className="mo-gal-sub">Agents prepare the work. Every action passes six fixed stages, in order, and leaves a line in the record.</p>
        </header>

        <div className="mo-gal-view">
          <ol className="mo-gal-track">
            {STAGES.map((s, i) => (
              <li key={s.n} className="mo-gal-item" data-i={i}>
                <span className="mo-gal-num" aria-hidden="true">{s.n}</span>
                <figure className="mo-gal-frame" style={{ aspectRatio: `${s.w} / ${s.h}` }}>
                  <span><Image src={s.src} alt={`${s.artist}, ${s.art}`} width={s.w} height={s.h} sizes="(min-width: 1100px) 40vw, 80vw" /></span>
                </figure>
                <div className="mo-gal-label">
                  <small>Stage {s.n} of VI</small>
                  <b>{s.name}</b>
                  <em>{s.tag}</em>
                  <p>{s.body}</p>
                  <code>{s.log}</code>
                  <cite><i>{s.art}</i>, {s.artist}, {s.year}</cite>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="hx-w mo-gal-rail" aria-hidden="true">
          <span className="mo-gal-packet"><b>Reminder</b> Arlo Freight · $31,900</span>
          <div className="mo-gal-line"><i /></div>
          <ol>{STAGES.map((s) => <li key={s.n}><em>{s.n}</em>{s.name}</li>)}</ol>
        </div>
        <p className="hx-w mo-gal-credit">Sample data on a fictional business. Paintings: State Hermitage Museum collection, public domain.</p>
      </div>
    </div>
  );
}
