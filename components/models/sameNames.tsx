"use client";

// Names that look like one person, typed in several ways. Halvor only
// suggests. A person says that they are the same, and which name to keep.

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorLine } from "@/components/models/ui";
import { count, modelsApi } from "@/lib/modelInventory";

type Group = { name: string; models: number }[];

export function SameNames({ groups }: { groups: Group[] }) {
  const [not, setNot] = useState<string[]>([]), [done, setDone] = useState<string | null>(null);
  const id = (g: Group) => g.map((x) => x.name).join("|"), left = groups.filter((g) => !not.includes(id(g)));
  if (!left.length) return done ? <p role="status" className="mi-text">{done}</p> : null;
  return (
    <section className="mi-card" aria-labelledby="mi-same-h">
      <h2 id="mi-same-h" className="mi-h2">Is this one person?</h2>
      <p className="mi-text" style={{ marginTop: 6 }}>These names look alike. If they are the same person, choose the name to keep, and it replaces the others on the models. Decisions and findings keep the name that was typed.</p>
      {done && <p role="status" className="mi-text" style={{ marginTop: 8 }}>{done}</p>}
      {left.map((g) => <One key={id(g)} g={g} onNot={() => setNot([...not, id(g)])} onDone={setDone} />)}
    </section>
  );
}

function One({ g, onNot, onDone }: { g: Group; onNot: () => void; onDone: (t: string) => void }) {
  const qc = useQueryClient();
  const [keep, setKeep] = useState(g[0].name), [on, setOn] = useState<string[]>(g.map((x) => x.name));
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const others = on.filter((n) => n !== keep);
  const merge = async () => {
    setBusy(true); setErr(null);
    try { const r = await modelsApi.mergeNames({ keep, names: others }); onDone(`${r.keep} is now the name on ${count(r.models, "more model")}.`); qc.invalidateQueries({ queryKey: ["model-inventory"] }); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <fieldset className="mi-item mi-set-b"><legend className="sr-only">{g.map((x) => x.name).join(", ")}</legend>
      {g.map((x) => (
        <div key={x.name} className="mi-same">
          <label><input type="checkbox" checked={on.includes(x.name)} onChange={() => { const next = on.includes(x.name) ? on.filter((n) => n !== x.name) : [...on, x.name]; setOn(next); if (!next.includes(keep) && next.length) setKeep(next[0]); }} /><span>{x.name} <span className="mi-soft">{count(x.models, "model")}</span></span></label>
          {on.includes(x.name) && <label className="mi-soft"><input type="radio" name={`keep-${g[0].name}`} checked={keep === x.name} onChange={() => setKeep(x.name)} />Keep this name</label>}
        </div>
      ))}
      <div className="mi-buttons" style={{ marginTop: 12 }}><button type="button" className="sp-go" disabled={busy || !others.length} onClick={merge}>{busy ? "Saving…" : `Use ${keep}`}</button><button type="button" className="sp-btn" onClick={onNot}>Not the same</button><ErrorLine>{err}</ErrorLine></div>
    </fieldset>
  );
}
