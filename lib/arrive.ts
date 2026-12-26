// Going to one part of a page that is still loading: a link such as
// /models/<id>#mi-live-h, or a stop of the demo tour. Waits for the part to be
// there, scrolls to it and gives it the focus, and marks its card for a moment.

let turn = 0;
export function arrive(id: string | null) {
  const mine = ++turn;
  if (!id || typeof window === "undefined") return;
  const until = Date.now() + 8000;
  const look = () => {
    if (mine !== turn) return;
    const el = document.getElementById(id) || document.getElementById(`mi-gap-${id}`);
    if (!el) { if (Date.now() < until) setTimeout(look, 120); return; }
    const box = el.closest<HTMLElement>(".mi-card, .mi-gap") || el;
    box.scrollIntoView({ block: "start" });
    if (!el.matches("a, button, input, select, textarea")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
    box.classList.add("mi-arrived");
    setTimeout(() => box.classList.remove("mi-arrived"), 2200);
  };
  setTimeout(look, 60);
}
/** The part named in the address, without the #. */
export const partInAddress = () => (typeof window === "undefined" ? null : decodeURIComponent(window.location.hash.slice(1)) || null);
