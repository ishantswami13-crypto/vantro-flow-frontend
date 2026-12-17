"use client";

import { useEffect, useRef } from "react";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { MOTION_ICONS } from "@/lib/registry/appIcons";

// A field of real app marks travelling through depth toward the viewer, each
// joined to Northmore at the centre by a line of light. Drawn on one canvas with
// a hand-rolled perspective projection, so 24 marks cost one draw per frame.
// Pauses off screen; under reduced motion it draws one still frame.

type P = { a: number; r: number; z: number; img: HTMLImageElement };

const NEAR = 420;     // camera distance from the z = 0 plane
const FAR = -2200;    // where a mark starts
const SPEED = 70;     // depth units per second

function markImage(path: string, hex: string): HTMLImageElement {
  // A porcelain tile with the mark in its brand colour, as an SVG image.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EFEBE4"/></linearGradient></defs>
<rect x="4" y="4" width="120" height="120" rx="28" fill="url(#g)" stroke="#D9D3C9"/>
<g transform="translate(36 36) scale(2.3333)"><path d="${path}" fill="${hex}"/></g></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return img;
}

function rand(seed: number) {
  const x = Math.sin(seed * 91.7 + 13.3) * 43758.5453;
  return x - Math.floor(x);
}

export function ConnectorField() {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = cv.current;
    const host = wrap.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const pts: P[] = MOTION_ICONS.map((m, i) => ({
      a: rand(i + 1) * Math.PI * 2,
      r: 260 + rand(i + 40) * 620,
      z: FAR + ((i / MOTION_ICONS.length) * (NEAR - 220 - FAR)),
      img: markImage(m.icon.path, m.icon.hex),
    }));
    const rays = Array.from({ length: 90 }, (_, i) => ({ a: rand(i + 300) * Math.PI * 2, l: 0.35 + rand(i + 500) * 0.65, w: rand(i + 700) }));

    let w = 0, h = 0, dpr = 1, clock = 0;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth; h = host.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    };
    size();

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2;
      const fit = Math.min(1, w / 1200);
      // Faint rays of light from the centre.
      ctx.lineWidth = 1;
      for (const r of rays) {
        const len = Math.max(w, h) * r.l;
        const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(r.a) * len, cy + Math.sin(r.a) * len);
        g.addColorStop(0, `rgba(255,255,255,${0.5 + r.w * 0.4})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(r.a) * len, cy + Math.sin(r.a) * len); ctx.stroke();
      }
      // Marks, far to near, each with its line to the centre.
      const order = [...pts].sort((p, q) => p.z - q.z);
      for (const p of order) {
        const s = NEAR / (NEAR - p.z);
        const x = cx + Math.cos(p.a) * p.r * s * fit;
        const y = cy + Math.sin(p.a) * p.r * 0.62 * s * fit;
        const t = (p.z - FAR) / (NEAR - 220 - FAR);
        const fadeIn = Math.min(1, Math.max(0, (t - 0.08) / 0.3));
        const alpha = fadeIn * fadeIn * (3 - 2 * fadeIn) * Math.min(1, (1 - t) * 14);
        ctx.strokeStyle = `rgba(120,98,70,${0.28 * alpha})`;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
        // A pulse of light travelling along the line toward Northmore.
        if (alpha > 0.4) {
          const k = (clock * 0.35 + p.a) % 1;
          const qx = x + (cx - x) * k, qy = y + (cy - y) * k;
          ctx.fillStyle = `rgba(255,250,240,${0.9 * alpha * (1 - k)})`;
          ctx.beginPath(); ctx.arc(qx, qy, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        const d = 64 * s * fit;
        if (p.img.complete && d > 2) {
          ctx.globalAlpha = alpha;
          ctx.shadowColor = "rgba(40,30,20,0.18)"; ctx.shadowBlur = 18 * s; ctx.shadowOffsetY = 6 * s;
          ctx.drawImage(p.img, x - d / 2, y - d / 2, d, d);
          ctx.shadowColor = "transparent"; ctx.globalAlpha = 1;
        }
      }
    };

    let raf = 0, last = 0, on = false;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      clock += dt;
      for (const p of pts) {
        p.z += SPEED * dt;
        if (p.z > NEAR - 220) { p.z = FAR; p.a = (p.a + 2.4) % (Math.PI * 2); }
      }
      draw();
      if (on) raf = requestAnimationFrame(loop);
    };
    const start = () => { if (on || still) return; on = true; last = performance.now(); raf = requestAnimationFrame(loop); };
    const stop = () => { on = false; cancelAnimationFrame(raf); };

    let loaded = 0;
    pts.forEach((p) => { p.img.onload = () => { loaded++; if (still || loaded === pts.length) draw(); }; });
    const io = new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop()));
    io.observe(host);
    const ro = new ResizeObserver(() => { size(); draw(); });
    ro.observe(host);
    draw();
    return () => { stop(); io.disconnect(); ro.disconnect(); };
  }, []);

  return (
    <div ref={wrap} className="mo-field">
      <canvas ref={cv} aria-hidden="true" />
      <div className="mo-core"><StarlaneMark variant="glyph" size={54} /></div>
    </div>
  );
}
