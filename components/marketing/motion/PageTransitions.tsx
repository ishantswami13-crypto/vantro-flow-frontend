"use client";

import { useLayoutEffect } from "react";

// Page transitions between public pages (styles in app/transitions.css).
//
// Fade and sweep: on a click to another public page, a dark panel sweeps across
// the screen (700ms), the page being left fades out (250ms) and the new page
// fades up into place (from 12px below) once the panel has passed the middle.
// It starts on the click and never waits for it: navigation is Next's own and
// is never held back. Nothing plays on back/forward, on links within the same
// page, on links to the app, or under reduced motion.
//
// One controller is shared by every public page: the click listener is
// installed once, and the new page's shell picks the transition up on mount.

// Public pages, the only places these transitions run between.
const PUBLIC = /^\/(?:platform(?:\/[^/]+)?|solutions(?:\/[^/]+)?|pilots|legal|company|resources|security|integrations|terms|privacy|pricing)?\/?$/;

const FAILSAFE_MS = 5000;

let installed = false;
let nav: { start: number; failsafe: number } | null = null;
let sweep: HTMLDivElement | null = null;

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const scale = () => (window.matchMedia("(max-width: 640px)").matches ? 0.8 : 1);
const html = () => document.documentElement;

// The colour behind what the reader is looking at when they click: the page
// fades into it (its own paper, or its own dark on a dark hero), so leaving a
// page never flashes lighter or darker than the page itself.
function backdrop(root: Element): string {
  const opaque = (el: Element) => {
    const c = getComputedStyle(el).backgroundColor;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const a = m[1].split(",").map((v) => parseFloat(v));
    return a.length < 4 || a[3] >= 0.95 ? c : null;
  };
  for (const el of document.elementsFromPoint(window.innerWidth / 2, Math.min(window.innerHeight * 0.35, 280))) {
    if (!root.contains(el)) continue;
    const c = opaque(el);
    if (c) return c;
  }
  return opaque(root) || "#FAFAF9";
}

function finish() {
  if (nav) window.clearTimeout(nav.failsafe);
  nav = null;
  html().classList.remove("ft-nav");
  html().style.removeProperty("--ft-backdrop");
  document.querySelectorAll(".ft-root.ft-out, .ft-root.ft-in").forEach((el) => el.classList.remove("ft-out", "ft-in"));
}

function begin() {
  const root = document.querySelector(".ft-root:not(.ft-out)");
  if (!root) return;
  if (nav) finish();
  html().style.setProperty("--ft-backdrop", backdrop(root));
  root.classList.add("ft-out");
  html().classList.add("ft-nav");
  if (!sweep) {
    sweep = document.createElement("div");
    sweep.className = "ft-sweep";
    sweep.setAttribute("aria-hidden", "true");
    sweep.addEventListener("animationend", () => sweep?.classList.remove("ft-go"));
    document.body.appendChild(sweep);
  }
  sweep.classList.remove("ft-go");
  void sweep.offsetWidth; // restart the sweep if one is still running
  sweep.classList.add("ft-go");
  // If the new page never arrives (an error, or navigation was cancelled), put
  // the current page back rather than leave it faded.
  nav = { start: performance.now(), failsafe: window.setTimeout(finish, FAILSAFE_MS) };
}

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  let url: URL;
  try { url = new URL(a.href, location.href); } catch { return; }
  if (url.origin !== location.origin || url.pathname === location.pathname) return; // same page: anchors scroll as usual
  if (!PUBLIC.test(url.pathname) || !PUBLIC.test(location.pathname)) return;
  if (still()) return;
  begin();
}

function install() {
  if (installed) return;
  installed = true;
  document.addEventListener("click", onClick, true);
  // Back/forward never animates; drop any transition in progress.
  window.addEventListener("popstate", () => { if (nav) finish(); });
}

/** Rendered in each public shell: installs the controller and plays the new page in. */
export function PageTransitions() {
  useLayoutEffect(() => {
    install();
    if (!nav || !html().classList.contains("ft-nav")) return;
    const root = document.querySelector(".ft-root:not(.ft-out)");
    if (!root) return;
    const sc = scale();
    // Reveal once the panel has passed the middle of the screen.
    const wait = Math.max(0, nav.start + 350 * sc - performance.now());
    const inMs = 500 * sc;
    let t2 = 0;
    const t1 = window.setTimeout(() => {
      requestAnimationFrame(() => {
        root.classList.add("ft-in");
        t2 = window.setTimeout(finish, inMs + 50);
      });
    }, wait);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, []);
  return null;
}
