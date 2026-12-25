"use client";

// The open work by person, with text to paste into an email or a chat. Halvor
// sends nothing itself, so the risk team decides who is told and when.

import { useState } from "react";
import Link from "next/link";
import { count, day, type PersonWork } from "@/lib/modelInventory";

const FIRST = 8;

export function People({ people }: { people: PersonWork[] }) {
  if (!people.length) return <div className="mi-card"><p className="mi-text">Nobody has open work. Owners, validators and approvers appear here as soon as something is due or missing.</p></div>;
  return <>{people.map((p) => <Person key={p.name || ""} p={p} />)}</>;
}

function Person({ p }: { p: PersonWork }) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const id = `mi-who-${(p.name || "nobody").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(p.text); setCopied("yes"); setTimeout(() => setCopied(null), 3000); } catch { setCopied("no"); }
  };
  return (
    <section className="mi-card" aria-labelledby={id}>
      <div className="mi-row">
        <div className="min-w-0"><h2 id={id} className="mi-h2">{p.name || "Nobody is named"}</h2><p className="mi-soft" style={{ marginTop: 3 }}>{count(p.items.length, "open item")}{p.late ? <>, <span className="mi-bad">{p.late} late</span></> : ""}{p.name ? "" : ". Name an owner for these models first."}</p></div>
        <button type="button" className="sp-btn" onClick={copy} aria-live="polite">{copied === "yes" ? "Copied" : "Copy this list"}</button>
      </div>
      {copied === "no" && <textarea readOnly rows={8} value={p.text} aria-label={`List for ${p.name || "nobody"}`} onFocus={(e) => e.target.select()} style={{ width: "100%", marginTop: 12 }} />}
      <ul className="mi-hist">
        {(all ? p.items : p.items.slice(0, FIRST)).map((x, i) => (
          <li key={i}>
            <Link href={x.model_id ? `/models/${x.model_id}${x.tab ? `?tab=${x.tab}` : ""}` : "/models/gaps"} className="mi-row" style={{ alignItems: "flex-start" }}>
              <span className="min-w-0" style={{ flex: "1 1 300px" }}>{x.what}<span className="mi-soft" style={{ display: "block" }}>{[x.model, x.note].filter(Boolean).join(" · ")}</span></span>
              {x.due_on ? <span className={x.late ? "mi-bad" : "mi-soft"}>{x.late ? "was due" : "due"} {day(x.due_on)}</span> : x.late && <span className="mi-bad">never done</span>}
            </Link>
          </li>
        ))}
      </ul>
      {p.items.length > FIRST && <button type="button" className="sp-link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${p.items.length}`}</button>}
    </section>
  );
}
