"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FieldHandle, FieldTile } from "./fieldScene";

// The hero stage. Server-renders the still (children) for every visitor, then,
// on a wide screen with WebGL, loads the 3D scene and lets scroll drive it.
//   • Phones and tablets (< 960px): the still only. No three.js is downloaded.
//   • prefers-reduced-motion: the 3D scene renders one frame in its organized
//     state and never animates, and scrolling does not move it.
//   • Off screen or in a hidden tab: the render loop stops.

const STEPS = [
  { n: "01", t: "Disconnected", b: "Your systems hold the facts. Nothing holds them together." },
  { n: "02", t: "Connected", b: "Governed, read-only connections bring each one in, as it is." },
  { n: "03", t: "Understood", b: "One model of the organization for agents, apps and people to work from." },
];

type Mode = "still" | "motion" | "static3d";

export function IntelligenceField({ tiles, still, children }: { tiles: FieldTile[]; still: ReactNode; children: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("still");
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 960px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!wide.matches) return;
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return;
    setMode(reduce.matches ? "static3d" : "motion");
  }, []);

  useEffect(() => {
    if (mode === "still") return;
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    let field: FieldHandle | null = null;
    let disposed = false;
    let visible = true;
    let ticking = false;
    const cleanups: Array<() => void> = [];

    const progressNow = () => {
      const r = section.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      return Math.min(1, Math.max(0, -r.top / span));
    };

    (async () => {
      try {
        await document.fonts.load("500 44px 'Hanken Grotesk'");
      } catch { /* the canvas falls back to a system face */ }
      const { createField } = await import("./fieldScene");
      if (disposed) return;
      try {
        field = createField(canvas, tiles);
      } catch {
        setMode("still");
        return;
      }

      const ro = new ResizeObserver(() => { field?.resize(); if (mode === "static3d") field?.renderOnce(); });
      ro.observe(canvas);
      cleanups.push(() => ro.disconnect());

      if (mode === "static3d") {
        field.setProgress(1);
        field.renderOnce();
        setStep(2);
        setReady(true);
        return;
      }

      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          const p = progressNow();
          field?.setProgress(p * 1.25);
          setStep(p < 0.3 ? 0 : p < 0.62 ? 1 : 2);
        });
      };
      const onPointer = (e: PointerEvent) => {
        const r = section.getBoundingClientRect();
        field?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY) / window.innerHeight) * 2 - 1));
      };
      const sync = () => { if (visible && document.visibilityState === "visible") field?.start(); else field?.stop(); };
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }, { rootMargin: "120px" });
      io.observe(section);
      window.addEventListener("scroll", onScroll, { passive: true });
      section.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", sync);
      cleanups.push(() => {
        io.disconnect();
        window.removeEventListener("scroll", onScroll);
        section.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", sync);
      });
      onScroll();
      field.setProgress(progressNow() * 1.25);
      field.renderOnce();
      sync();
      setReady(true);
    })();

    return () => {
      disposed = true;
      cleanups.forEach((c) => c());
      field?.dispose();
    };
  }, [mode, tiles]);

  const live = mode !== "still";
  return (
    <section ref={sectionRef} className={`mf-hero${mode === "motion" ? " is-scroll" : mode === "static3d" ? " is-static3d" : ""}`} aria-labelledby="mf-hero-h">
      <div className="mf-stage">
        <div className="mf-w mf-hero-copy">{children}</div>
        <div className={`mf-field ${live && ready ? "is-live" : ""}`}>
          <div className="mf-still" aria-hidden={live && ready ? true : undefined}>{still}</div>
          {live && <canvas ref={canvasRef} className="mf-canvas" aria-hidden="true" />}
        </div>
        <ol className="mf-w mf-steps" aria-label="What the field shows">
          {STEPS.map((s, i) => (
            <li key={s.n} className={!live || i === step ? "on" : ""} aria-current={live && i === step ? "step" : undefined}>
              <span className="mf-mono">{s.n}</span>
              <strong>{s.t}</strong>
              <span>{s.b}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
