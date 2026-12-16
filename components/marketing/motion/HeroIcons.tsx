"use client";

import { useEffect, useRef } from "react";
import { AppTile } from "./AppTile";
import { MOTION_ICONS } from "@/lib/registry/appIcons";

// Real app marks floating in depth around the hero dashboard. Each tile sits at
// its own distance from the viewer, drifts slowly, tilts with the pointer and
// spreads outward as the hero scrolls away. Under reduced motion they hold
// still. Decorative: the hero text says what Northmore reads.

const PLACES: Array<{ x: number; y: number; z: number; s: number; d: number }> = [
  { x: 4, y: 20, z: 110, s: 76, d: 0 },
  { x: 5, y: 56, z: 40, s: 60, d: 1.4 },
  { x: 8, y: 90, z: 140, s: 68, d: 2.6 },
  { x: 94, y: 16, z: 90, s: 68, d: 0.8 },
  { x: 93.5, y: 50, z: 150, s: 80, d: 2.1 },
  { x: 92, y: 86, z: 60, s: 60, d: 3.2 },
  { x: 30, y: 2, z: 30, s: 54, d: 1.1 },
  { x: 70, y: 1, z: 80, s: 58, d: 2.9 },
  { x: 56, y: 99, z: 120, s: 62, d: 1.8 },
];
const PICK = ["Gmail", "Google Sheets", "QuickBooks Online", "Stripe", "WhatsApp Business", "Razorpay", "Xero", "Zoho Books", "HubSpot"];

export function HeroIcons() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let px = 0, py = 0, tx = 0, ty = 0;
    const onMove = (e: PointerEvent) => { tx = (e.clientX / window.innerWidth) * 2 - 1; ty = (e.clientY / window.innerHeight) * 2 - 1; };
    const tick = () => {
      px += (tx - px) * 0.06; py += (ty - py) * 0.06;
      const r = el.getBoundingClientRect();
      const out = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      el.style.setProperty("--px", px.toFixed(3));
      el.style.setProperty("--py", py.toFixed(3));
      el.style.setProperty("--out", out.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([en]) => { cancelAnimationFrame(raf); if (en.isIntersecting) raf = requestAnimationFrame(tick); });
    io.observe(el);
    window.addEventListener("pointermove", onMove, { passive: true });
    el.classList.add("is-live");
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("pointermove", onMove); };
  }, []);
  return (
    <div ref={ref} className="mo-hero-icons" aria-hidden="true">
      {PLACES.map((p, i) => {
        const app = MOTION_ICONS.find((m) => m.name === PICK[i])!;
        return (
          <span key={app.name} className="mo-float" style={{ left: `${p.x}%`, top: `${p.y}%`, "--z": p.z, "--d": `${p.d}s`, "--dx": (p.x - 50) / 50, "--dy": (p.y - 50) / 50 } as React.CSSProperties}>
            <AppTile name={app.name} icon={app.icon} size={p.s} />
          </span>
        );
      })}
    </div>
  );
}
