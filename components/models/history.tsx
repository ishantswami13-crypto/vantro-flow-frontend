"use client";

// Everything that has happened to one model, newest first, with the value
// before and after each change. The server only ever adds lines.

import { useState } from "react";
import { day, stamp, type Detail, type Factor } from "@/lib/modelInventory";

type Change = { label: string; from: string; to: string };
type Line = { at: string; who: string | null; text: string; extra?: string; changes?: Change[] };
type EventDetail = {
  changes?: Record<string, [unknown, unknown]>; now?: { score?: number; tier?: string; url?: string; fallback_url?: string | null } | null; was?: { score?: number; tier?: string; url?: string } | null;
  points?: [string, number | null, number][]; by?: string; result?: string; tested_on?: string; file?: string; new_key?: boolean;
};

function lines(d: Detail): Line[] {
  const field = (k: string) => d.lists.fields.find((f) => f.key === k);
  const show = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "not set" : field(k)?.type === "date" || k === "scored_on" ? day(String(v)) : String(v));
  // The eleven points, by name, when a file brought new ones.
  const points = (factors: Factor[], [a, z]: [unknown, unknown]) => factors.map((f, i) => ({ label: f.name, from: show("", (a as number[] | null)?.[i]), to: show("", (z as number[] | null)?.[i]) })).filter((c) => c.from !== c.to);
  const OTHER: Record<string, string> = { scored_by: "Scored by", scored_on: "Scored on", score_note: "Why these scores" };
  const changes = (c: EventDetail["changes"]): Change[] => Object.entries(c || {}).flatMap(([k, v]) => (k === "scores" ? points(d.lists.factors, v) : [{ label: field(k)?.label || OTHER[k] || k, from: show(k, v[0]), to: show(k, v[1]) }]));

  const decisions: Line[] = d.decisions.map((t) => ({
    at: t.created_at, who: t.account_email, extra: `Why: ${t.reason}`,
    text: t.action === "Changed" ? `${t.decided_by} changed the tier to ${t.tier_after}. The score gave ${t.calc_tier}.` : `${t.decided_by} approved ${t.tier_after}${t.action === "Imported" ? ` on ${day(t.decided_on)}, as recorded in the workbook` : ""}.`,
  }));
  const switches: Line[] = d.switches.map((s) => ({
    at: s.created_at, who: s.account_email, extra: s.action === "confirmed" ? s.reason : `Why: ${s.reason}`,
    text: s.action === "off" ? `${s.decided_by} switched it off${s.drill ? " for a drill" : ""}.` : s.action === "on" ? `${s.decided_by} switched it on again.` : `${s.decided_by} confirmed that it had stopped, that nothing still called it and that the fallback was working.`,
  }));
  const events: Line[] = d.events.map((e) => {
    const x = e.detail as EventDetail;
    const at = { at: e.created_at, who: e.account_email };
    switch (e.kind) {
      case "added": return { ...at, text: "Added to the inventory." };
      case "scored": return { ...at, text: `${x.by} scored it ${x.now?.score}, which gives ${x.now?.tier}.${x.was ? ` It was ${x.was.score}, ${x.was.tier}.` : ""}`, changes: x.was ? x.points?.map(([label, a, z]) => ({ label, from: String(a), to: String(z) })) : undefined };
      case "switch_test": return { ...at, text: `Switch-off test recorded: ${x.result}, ${day(x.tested_on)}.` };
      case "imported": return { ...at, text: x.changes ? `Updated from ${x.file}.` : `Imported from ${x.file}.`, changes: changes(x.changes) };
      case "gateway": return { ...at, text: !x.now ? "Its calls no longer go through Halvor." : !x.was ? `Its calls now go through Halvor, to ${x.now.url}.` : x.was.url !== x.now.url ? `Its calls now go to ${x.now.url}. They went to ${x.was.url}.` : x.new_key ? "A new key was made for its callers. The old one stopped working." : "Its fallback address changed.", extra: x.now?.fallback_url ? `Fallback: ${x.now.fallback_url}` : undefined };
      default: return { ...at, text: "Changed.", changes: changes(x.changes) };
    }
  });
  return [...decisions, ...switches, ...events].sort((a, b) => b.at.localeCompare(a.at));
}

export function History({ d }: { d: Detail }) {
  const [all, setAll] = useState(false);
  const list = lines(d);
  return (
    <section className="mi-card" aria-labelledby="mi-hist-h">
      <h2 id="mi-hist-h" className="mi-h2">History</h2>
      <p className="mi-soft" style={{ marginTop: 6 }}>Lines are only ever added. Nobody can edit one in Halvor.</p>
      <ul className="mi-hist">
        {(all ? list : list.slice(0, 8)).map((l, i) => (
          <li key={i}>
            {l.text}
            {l.extra && <div className="mi-soft">{l.extra}</div>}
            {!!l.changes?.length && (
              <div className="mi-change">
                {l.changes.map((c) => <div key={c.label} style={{ display: "contents" }}><span>{c.label}</span><span><span className="sr-only">from </span><del>{c.from}</del> to <ins>{c.to}</ins></span></div>)}
              </div>
            )}
            <div className="mi-soft" style={{ marginTop: 4 }}>{stamp(l.at)}{l.who ? `, signed in as ${l.who}` : ""}</div>
          </li>
        ))}
      </ul>
      {list.length > 8 && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </section>
  );
}
