"use client";

import { useEffect, useRef } from "react";

// A rotating 3D globe of the systems Starlane connects to, drawn on a canvas
// with no 3D library. Every node carries the status from integrationsData.ts:
// solid and linked to the hub = working today, hollow = planned. Names, not
// logos: a vendor's logo is shown only once its use is authorised (see
// LOGO_APPROVALS in the Operation First Revenue notes). The canvas is
// decorative; the same information is in the list rendered next to it.

export type GlobeNode = { n: string; live: boolean };

type P = { lat: number; lon: number };
const HUB: P = { lat: 21, lon: 78 };
const R2D = Math.PI / 180;

function spread(i: number, total: number): P {
  // Fibonacci lattice, so nodes sit evenly over the sphere.
  const y = 1 - ((i + 0.5) / total) * 2;
  const lon = ((i * 137.508) % 360) - 180;
  return { lat: Math.asin(y) / R2D * 0.78, lon };
}

function project(p: P, rot: number, tilt: number) {
  const la = p.lat * R2D;
  const lo = (p.lon + rot) * R2D;
  const x = Math.cos(la) * Math.sin(lo);
  const y0 = Math.sin(la);
  const z0 = Math.cos(la) * Math.cos(lo);
  const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
  const z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);
  return { x, y: -y, z };
}

function slerp(a: P, b: P, t: number): P {
  const v = (p: P) => [Math.cos(p.lat * R2D) * Math.cos(p.lon * R2D), Math.cos(p.lat * R2D) * Math.sin(p.lon * R2D), Math.sin(p.lat * R2D)];
  const A = v(a); const B = v(b);
  const d = Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))) || 1e-6;
  const s1 = Math.sin((1 - t) * d) / Math.sin(d); const s2 = Math.sin(t * d) / Math.sin(d);
  const x = s1 * A[0] + s2 * B[0]; const y = s1 * A[1] + s2 * B[1]; const z = s1 * A[2] + s2 * B[2];
  return { lat: Math.atan2(z, Math.hypot(x, y)) / R2D, lon: Math.atan2(y, x) / R2D };
}

export function ConnectivityGlobe({ nodes, className = "" }: { nodes: GlobeNode[]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots: P[] = Array.from({ length: 900 }, (_, i) => {
      const y = 1 - ((i + 0.5) / 900) * 2;
      return { lat: Math.asin(y) / R2D, lon: ((i * 137.508) % 360) - 180 };
    });
    // Spread the working connections evenly over the sphere, then fill the
    // remaining slots with planned ones, so neither kind bunches together.
    const total = nodes.length;
    const live = nodes.filter((nd) => nd.live);
    const planned = nodes.filter((nd) => !nd.live);
    const step = live.length ? total / live.length : total;
    const liveSlots = new Set(live.map((_, j) => Math.min(total - 1, Math.floor(j * step + step / 2))));
    const free = Array.from({ length: total }, (_, i) => i).filter((i) => !liveSlots.has(i));
    const placed = [
      ...live.map((nd, j) => ({ ...nd, p: spread([...liveSlots][j], total) })),
      ...planned.map((nd, j) => ({ ...nd, p: spread(free[j], total) })),
    ];
    let w = 0; let h = 0; let dpr = 1;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      if (reduce) draw(0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);

    let raf = 0; let visible = true; let start = performance.now(); let elapsed = 0;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduce && !raf) { start = performance.now() - elapsed; raf = requestAnimationFrame(frame); }
    });
    io.observe(canvas);
    const tilt = 0.18;

    function draw(t: number) {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * (w < 520 ? 0.3 : 0.36);
      const cx = w / 2; const cy = h / 2;
      const rot = -HUB.lon + 20 + t * 0.006;
      const xy = (q: { x: number; y: number }) => [cx + q.x * R, cy + q.y * R] as const;

      // Atmosphere and limb.
      const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.25);
      g.addColorStop(0, "rgba(176,132,106,0.10)"); g.addColorStop(1, "rgba(176,132,106,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(250,250,249,0.14)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

      // Dotted sphere, front half brighter.
      for (const d of dots) {
        const q = project(d, rot, tilt);
        if (q.z < -0.05) continue;
        const [x, y] = xy(q);
        ctx.fillStyle = `rgba(250,250,249,${0.06 + q.z * 0.22})`;
        ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      }

      // Arcs from the hub to working connections, with a moving pulse.
      const hub = project(HUB, rot, tilt);
      placed.forEach((nd, i) => {
        if (!nd.live) return;
        ctx.beginPath();
        let started = false;
        for (let s = 0; s <= 40; s++) {
          const m = slerp(HUB, nd.p, s / 40);
          const lift = 1 + Math.sin((s / 40) * Math.PI) * 0.08;
          const q = project(m, rot, tilt);
          if (q.z < 0) { started = false; continue; }
          const [x, y] = [cx + q.x * R * lift, cy + q.y * R * lift];
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = "rgba(214,178,150,0.45)"; ctx.lineWidth = 1; ctx.stroke();
        const ph = ((t / 2400) + i * 0.17) % 1;
        const m = slerp(HUB, nd.p, ph);
        const q = project(m, rot, tilt);
        if (q.z > 0) {
          const lift = 1 + Math.sin(ph * Math.PI) * 0.08;
          ctx.fillStyle = "rgba(240,214,190,0.95)";
          ctx.beginPath(); ctx.arc(cx + q.x * R * lift, cy + q.y * R * lift, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Nodes with their names.
      ctx.font = `${Math.max(11, Math.round(R * 0.045))}px Inter, system-ui, sans-serif`;
      ctx.textBaseline = "middle";
      for (const nd of placed) {
        const q = project(nd.p, rot, tilt);
        if (q.z < 0.02) continue;
        const [x, y] = xy(q);
        const a = Math.min(1, q.z * 1.6);
        ctx.beginPath(); ctx.arc(x, y, nd.live ? 3.2 : 2.8, 0, Math.PI * 2);
        if (nd.live) { ctx.fillStyle = `rgba(250,250,249,${a})`; ctx.fill(); }
        else { ctx.strokeStyle = `rgba(201,198,192,${a * 0.8})`; ctx.lineWidth = 1; ctx.stroke(); }
        ctx.fillStyle = nd.live ? `rgba(250,250,249,${a * 0.92})` : `rgba(156,152,145,${a * 0.85})`;
        const right = q.x >= 0;
        ctx.textAlign = right ? "left" : "right";
        ctx.fillText(nd.n, x + (right ? 8 : -8), y);
      }

      // The hub.
      if (hub.z > 0) {
        const [x, y] = xy(hub);
        ctx.fillStyle = "rgba(176,132,106,0.25)"; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#F0D6BE"; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    function frame(now: number) {
      raf = 0;
      if (!visible) return;
      elapsed = now - start;
      draw(elapsed);
      raf = requestAnimationFrame(frame);
    }
    if (reduce) draw(0); else raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [nodes]);

  return <canvas ref={ref} className={`hx-globe ${className}`} aria-hidden="true" />;
}
