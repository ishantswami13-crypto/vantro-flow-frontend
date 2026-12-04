"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Filter = "all" | "live" | "early" | "soon";
const FILTERS: Array<[Filter, string]> = [["all", "All"], ["live", "Available"], ["early", "Early access"], ["soon", "Coming soon"]];

// Search and status filter for the server-rendered registry: hides rows and
// empty categories in place.
export function RegistryFilter({ total, children }: { total: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("all");
  const [count, setCount] = useState(total);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const needle = q.trim().toLowerCase();
    let n = 0;
    root.querySelectorAll<HTMLElement>("[data-cat]").forEach((cat) => {
      let shown = 0;
      cat.querySelectorAll<HTMLElement>("[data-app]").forEach((row) => {
        const ok = (f === "all" || row.dataset.status === f) && (!needle || (row.dataset.app ?? "").includes(needle));
        row.hidden = !ok;
        if (ok) shown++;
      });
      cat.hidden = shown === 0;
      n += shown;
    });
    setCount(n);
  }, [q, f]);

  return (
    <div ref={ref}>
      <div className="mf-reg-tools">
        <label className="sr-only" htmlFor="mf-q">Search apps</label>
        <input id="mf-q" className="mf-search" type="search" placeholder={`Search ${total} apps`} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mf-seg" role="group" aria-label="Filter by status">
          {FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{label}</button>)}
        </div>
      </div>
      <p className="mf-shown" aria-live="polite">{count} of {total} shown</p>
      {children}
      {count === 0 && <p className="mf-note">Nothing matches. If you run it, it can very likely be connected through a webhook, an API or an export: <a href="/access" style={{ textDecoration: "underline" }}>tell us what you use</a>.</p>}
    </div>
  );
}
