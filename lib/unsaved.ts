// What someone typed on this page and has not saved. It is worked out from the
// fields themselves, so no form has to remember to report it.
//
// A field counts once its value differs from the last value known to be safe:
// the one it had when it was entered, or the one the server took. A field that
// is no longer on the page does not count, so a closed form clears itself.

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const ANY = Symbol("changed"); // a choice whose first value was never seen
const SKIP = "[data-not-typed], .mi-search, .mi-filters, .cc-pill, [role=dialog]";
const safe = new Map<Element, unknown>();
// Only what a person changed counts, not a field that the page itself emptied after a save.
const touched = new Set<Element>();
let scope: Element | null = null;
let ask: ((go: () => void) => void) | null = null;

const isControl = (el: unknown): el is Control => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
const now = (el: Element) => (!isControl(el) ? "chosen" : el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio") ? el.checked : el.value);
const counts = (el: Element) => !!el.closest(".mi") && !el.closest(SKIP) && !(el instanceof HTMLInputElement && el.type === "file");

/** True while something typed here would be lost by leaving. */
export function hasUnsaved(): boolean {
  for (const [el, was] of safe) {
    if (!el.isConnected) { safe.delete(el); touched.delete(el); }
    else if (touched.has(el) && now(el) !== was) return true;
  }
  return false;
}
export const forgetUnsaved = () => { safe.clear(); touched.clear(); };

/** Runs `go`, or first asks the person when something typed would be lost. */
export function leaveSafely(go: () => void) {
  if (ask && hasUnsaved()) ask(go); else go();
}

/** Call just before a save. The function it returns is for when the server has taken it. */
export function saving(): () => void {
  const from = scope, sent = [...safe.keys()].filter((el) => el.isConnected && (!from || from.contains(el))).map((el) => [el, now(el)] as const);
  return () => { for (const [el, v] of sent) if (safe.has(el)) { safe.set(el, v); if (now(el) === v) touched.delete(el); } };
}

/** Watches the page's fields. `onAsk` shows the question. Returns the way to stop. */
export function watchUnsaved(onAsk: (go: () => void) => void): () => void {
  ask = onAsk;
  let path = "", passing = false;
  const enter = (e: Event) => { const el = e.target; if (isControl(el) && counts(el) && !safe.has(el)) safe.set(el, now(el)); };
  const typed = (e: Event) => { const el = e.target; if (isControl(el) && counts(el)) { if (!safe.has(el)) safe.set(el, ANY); touched.add(el); hold(); } };
  // The browser's Back button gives no chance to ask, so it is given one extra step to spend.
  const hold = () => {
    if (path === location.href || !hasUnsaved()) return;
    path = location.href;
    history.pushState(history.state, "", location.href);
  };
  const back = () => {
    if (!path || location.href !== path) return;
    path = "";
    if (!hasUnsaved()) { history.back(); return; }
    hold();
    onAsk(() => history.go(-2));
  };
  const click = (e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target : null;
    if (!el || passing) return;
    scope = el.closest("form, .mi-gap-edit, .mi-decide, .mi-card") || scope;
    const chosen = el.closest(".mi-seg [aria-pressed]");
    if (chosen && chosen.closest("form") && counts(chosen)) setTimeout(() => { if (chosen.isConnected) { safe.set(chosen, ANY); touched.add(chosen); hold(); } });
    const way = el.closest<HTMLElement>("a[href], .mi-tab, [data-leaves]");
    if (!way || e.ctrlKey || e.metaKey || e.shiftKey || way.getAttribute("data-leaves") === "no") return;
    if (way instanceof HTMLAnchorElement && (way.target === "_blank" || way.hasAttribute("download") || /^(#|mailto:|tel:|blob:)/.test(way.getAttribute("href") || ""))) return;
    if (!hasUnsaved()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    onAsk(() => { passing = true; try { way.click(); } finally { passing = false; } });
  };
  const submit = (e: Event) => { if (e.target instanceof Element) scope = e.target; };
  const unload = (e: BeforeUnloadEvent) => { if (hasUnsaved()) { e.preventDefault(); e.returnValue = ""; } };
  document.addEventListener("focusin", enter);
  document.addEventListener("input", typed);
  document.addEventListener("change", typed);
  document.addEventListener("submit", submit, true);
  window.addEventListener("click", click, true);
  window.addEventListener("popstate", back);
  window.addEventListener("beforeunload", unload);
  return () => {
    if (ask === onAsk) ask = null;
    document.removeEventListener("focusin", enter);
    document.removeEventListener("input", typed);
    document.removeEventListener("change", typed);
    document.removeEventListener("submit", submit, true);
    window.removeEventListener("click", click, true);
    window.removeEventListener("popstate", back);
    window.removeEventListener("beforeunload", unload);
  };
}
