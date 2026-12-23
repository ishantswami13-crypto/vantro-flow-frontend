"use client";

import { useLayoutEffect } from "react";

// Page transitions and entrance reveals for the public site (styles in
// app/transitions.css; the first-load cover is SiteCover.tsx).
//
// Between pages, on a click:
//   - Colour stack, between the major pages (Home, Platform, Company): the page
//     being left (a still copy of it) scales to 0.98 and dims to 60% while the
//     new page slides up over it from 40px below, with a soft shadow edge, 750ms.
//   - Fade and sweep, everywhere else: a dark panel sweeps across (700ms), the
//     page being left fades out (250ms) into the colour behind it, and the new
//     page rises in from 12px below as the panel passes.
// Both start on the click and never hold navigation back. Nothing plays on
// back/forward, on links within the same page, on links into the app, or
// under reduced motion.
//
// On each page, once:
//   - Clip reveal: the hero headline, the hero visual and each major section
//     heading are uncovered top to bottom (clip-path inset, 800ms) when 20% of
//     them is on screen, 60ms apart.
//   - Diagonal wipe: the homepage's product section, the one signature moment.
// Pages reached with back/forward show everything at once.

// Public pages, the only places these transitions run between.
const PUBLIC = /^\/(?:platform(?:\/[^/]+)?|solutions(?:\/[^/]+)?|pilots|legal|company|resources|security|integrations|terms|privacy|pricing)?\/?$/;
const MAJOR = new Set(["/", "/platform", "/company"]);

// What reveals; app/transitions.css hides exactly these until they play.
const REVEAL = [
  ".hx-hero h1", ".hx-hero-media", ".hx-c-h1", ".ph-h", ".ph-visual",
  ".hx-ch > h1", ".hx-ch > h2", ".hx-split-h", ".hx-feat-h > h2", ".hx-ctl-l > h2", ".hx-spot-t > h2",
  ".hx-faq-l > h2", ".hx-tools > h2", ".hx-stack-stats > h2", ".hx-w > h2", "h2.f-h2",
].map((s) => `.ft-root ${s}:not([id="inn-h"])`).join(", ");
const WIPE = '.ft-root section[aria-labelledby="inn-h"] > .hx-w';

const FAILSAFE_MS = 5000;
const STEP_MS = 60;

type Mode = "sweep" | "stack";
let installed = false;
let nav: { start: number; mode: Mode; failsafe: number } | null = null;
let fromHistory = false;
let sweep: HTMLDivElement | null = null;
let still: HTMLDivElement | null = null;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const scale = () => (window.matchMedia("(max-width: 640px)").matches ? 0.8 : 1);
const html = () => document.documentElement;
const norm = (p: string) => (p.length > 1 ? p.replace(/\/$/, "") : p);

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
  html().classList.remove("ft-nav", "ft-nav-stack");
  html().style.removeProperty("--ft-backdrop");
  still?.remove();
  still = null;
  document.querySelectorAll(".ft-root.ft-out, .ft-root.ft-in").forEach((el) => el.classList.remove("ft-out", "ft-in"));
}

// A still copy of the page being left, pinned where it was on screen, so it can
// sit under the new page while that slides up over it.
function freeze(root: Element) {
  const box = document.createElement("div");
  box.className = "ft-still";
  box.setAttribute("aria-hidden", "true");
  box.inert = true;
  const copy = root.cloneNode(true) as HTMLElement;
  copy.classList.remove("ft-root");
  copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  copy.style.cssText = `position:absolute;left:0;top:${-window.scrollY}px;width:${root.clientWidth}px;margin:0`;
  box.appendChild(copy);
  document.body.appendChild(box);
  void box.offsetWidth;
  box.classList.add("ft-go");
  return box;
}

function begin(mode: Mode) {
  const root = document.querySelector(".ft-root:not(.ft-out)");
  if (!root) return;
  if (nav) finish();
  html().style.setProperty("--ft-backdrop", backdrop(root));
  if (mode === "stack") {
    still = freeze(root);
    html().classList.add("ft-nav", "ft-nav-stack");
    root.classList.add("ft-out");
  } else {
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
  }
  // If the new page never arrives (an error, or navigation was cancelled), put
  // the current page back rather than leave it faded.
  nav = { start: performance.now(), mode, failsafe: window.setTimeout(finish, FAILSAFE_MS) };
}

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  let url: URL;
  try { url = new URL(a.href, location.href); } catch { return; }
  if (url.origin !== location.origin || norm(url.pathname) === norm(location.pathname)) return; // same page: anchors scroll as usual
  if (!PUBLIC.test(url.pathname) || !PUBLIC.test(location.pathname)) return;
  if (reduced()) return;
  const stack = MAJOR.has(norm(url.pathname)) && MAJOR.has(norm(location.pathname)) && !url.hash;
  begin(stack ? "stack" : "sweep");
}

function install() {
  if (installed) return;
  installed = true;
  (window as unknown as { __ftReveal?: boolean }).__ftReveal = true;
  document.addEventListener("click", onClick, true);
  // Back/forward never animates: drop any transition in progress, and show the
  // page reached at once.
  window.addEventListener("popstate", () => { fromHistory = true; if (nav) finish(); });
}

// Clip reveals and the one diagonal wipe, starting no earlier than `startAt`.
//
// A fully clipped element reads as invisible to IntersectionObserver, so each
// target's unclipped parent is observed instead; while a parent is on screen,
// the target's own box (which clip-path does not change) decides when 20% of
// it is visible.
function reveals(startAt: number, instant: boolean) {
  const targets = Array.from(document.querySelectorAll<HTMLElement>(REVEAL)).filter((el) => !el.classList.contains("ft-shown"));
  const wipe = document.querySelector<HTMLElement>(WIPE);
  const wipeTitle = wipe?.querySelector<HTMLElement>('[id="inn-h"]') ?? null;
  const showAll = () => {
    for (const el of targets) el.classList.add("ft-shown", "ft-done");
    if (wipe) { wipe.classList.add("ft-wiped", "ft-done"); wipeTitle?.classList.add("ft-done"); }
  };
  if (instant || reduced() || !("IntersectionObserver" in window)) { showAll(); return () => {}; }

  const timers: number[] = [];
  const done = (el: Element, ms: number) => timers.push(window.setTimeout(() => el.classList.add("ft-done"), ms));
  const reveal = (els: HTMLElement[]) => {
    const wait = Math.max(0, startAt - performance.now());
    const ms = 800 * scale();
    els.forEach((el, i) => {
      const d = wait + i * STEP_MS;
      el.style.setProperty("--ft-d", `${d}ms`);
      el.classList.add("ft-shown");
      done(el, d + ms + 50);
    });
  };
  const playWipe = () => {
    if (!wipe) return;
    const wait = Math.max(0, startAt - performance.now());
    wipe.style.setProperty("--ft-d", `${wait}ms`);
    wipe.classList.add("ft-wiped");
    done(wipe, wait + 900 * scale() + 50);
    if (wipeTitle) done(wipeTitle, wait + 900 * scale() + 50);
  };

  // parent -> targets still waiting inside it
  const waiting = new Map<Element, HTMLElement[]>();
  for (const el of [...targets, ...(wipe && !wipe.classList.contains("ft-wiped") ? [wipe] : [])]) {
    const parent = el.parentElement;
    if (!parent) continue;
    waiting.set(parent, [...(waiting.get(parent) || []), el]);
  }
  const live = new Set<Element>();
  const seen = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const visible = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return r.height > 0 && visible >= 0.2 * Math.min(r.height, window.innerHeight);
  };
  let frame = 0;
  const check = () => {
    frame = 0;
    const batch: HTMLElement[] = [];
    for (const parent of live) {
      const left = (waiting.get(parent) || []).filter((el) => {
        if (!seen(el)) return true;
        if (el === wipe) playWipe(); else batch.push(el);
        return false;
      });
      if (left.length) waiting.set(parent, left);
      else { waiting.delete(parent); live.delete(parent); io.unobserve(parent); }
    }
    if (batch.length) reveal(batch.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top));
    if (!waiting.size) stopListening();
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) { if (e.isIntersecting) live.add(e.target); else live.delete(e.target); }
    schedule();
  });
  waiting.forEach((_, parent) => io.observe(parent));
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  const stopListening = () => { window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  return () => { io.disconnect(); stopListening(); if (frame) cancelAnimationFrame(frame); timers.forEach((t) => window.clearTimeout(t)); };
}

/** Rendered in each public shell: installs the controller, plays the new page in and runs its reveals. */
export function PageTransitions() {
  useLayoutEffect(() => {
    install();
    const sc = scale();
    const instant = fromHistory;
    fromHistory = false;

    // First load: reveals wait until the logo cover is lifting off the hero.
    const coverOn = html().classList.contains("ft-cover-on") && !html().classList.contains("ft-cover-done");
    let revealAt = performance.now() + (coverOn ? 1100 * sc : 0);
    const timers: number[] = [];

    if (nav && html().classList.contains("ft-nav")) {
      const root = document.querySelector(".ft-root:not(.ft-out)");
      if (root) {
        const mode = nav.mode;
        // Sweep: reveal once the panel has passed the middle of the screen.
        // Stack: the new page starts sliding up straight away.
        const wait = mode === "stack" ? 0 : Math.max(0, nav.start + 350 * sc - performance.now());
        const inMs = (mode === "stack" ? 750 : 500) * sc;
        revealAt = performance.now() + wait + 120 * sc;
        timers.push(window.setTimeout(() => {
          requestAnimationFrame(() => {
            root.classList.add("ft-in");
            timers.push(window.setTimeout(finish, inMs + 50));
          });
        }, wait));
      }
    }
    // The homepage's own logo intro (Intro.tsx) covers the hero on a first
    // visit: reveals start as it lifts away, including when it is skipped.
    let stop = () => {};
    let watch: MutationObserver | null = null;
    if (document.querySelector(".sl-intro") && !html().classList.contains("sl-intro-seen")) {
      watch = new MutationObserver(() => {
        const c = html().classList;
        if (!c.contains("sl-intro-lift") && !c.contains("sl-intro-seen")) return;
        watch?.disconnect();
        stop = reveals(performance.now() + 300 * sc, instant);
      });
      watch.observe(html(), { attributes: true, attributeFilter: ["class"] });
    } else {
      stop = reveals(revealAt, instant);
    }
    return () => { watch?.disconnect(); stop(); timers.forEach((t) => window.clearTimeout(t)); };
  }, []);
  return null;
}
