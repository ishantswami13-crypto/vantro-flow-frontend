"use client";

// New rows of a list that do not say whether they are a model or a fixed rule,
// how they work or who built them. Halvor points at a word in the row and
// suggests an answer. Nothing counts until a person takes it over.

import { useState } from "react";
import { count, useOverview, type AskKey, type RowAnswer, type RowAnswers, type RowAsk } from "@/lib/modelInventory";

const STEP = 25, KEYS: { key: AskKey; label: string; empty: string }[] = [{ key: "kind", label: "Model or rule", empty: "Say later" }, { key: "model_type", label: "How it works", empty: "Say later" }, { key: "source", label: "Who built it", empty: "Say later" }];

export function SayWhat({ ask, used, busy, onChange, go }: { ask: RowAsk[]; used: RowAnswers; busy: boolean; onChange: (unsent: boolean) => void; go: (a: RowAnswers) => void }) {
  const fields = useOverview().data?.lists.fields || [];
  const [mine, setMine] = useState<RowAnswers>(used), [shown, setShown] = useState(STEP);
  const put = (next: RowAnswers) => { setMine(next); onChange(JSON.stringify(tidy(next)) !== JSON.stringify(tidy(used))); };
  const set = (r: RowAsk, key: AskKey, v: string) => put({ ...mine, [r.at]: { ...mine[r.at], [key]: v || undefined } });
  const open = ask.filter((r) => r.need.some((k) => r.suggest[k] && !mine[r.at]?.[k])), silent = ask.filter((r) => !Object.keys(r.suggest).length).length;
  // Only the gaps are filled, so what a person chose stays.
  const all = () => put({ ...mine, ...Object.fromEntries(open.map((r) => [r.at, { ...Object.fromEntries(r.need.filter((k) => r.suggest[k]).map((k) => [k, r.suggest[k]!.value])), ...mine[r.at] }])) });
  const ready = tidy(mine), changed = JSON.stringify(ready) !== JSON.stringify(tidy(used));
  return (
    <section className="mi-card" aria-labelledby="mi-say-h">
      <h2 id="mi-say-h" className="mi-h2">Say what {ask.length === 1 ? "this row is" : `these ${ask.length} rows are`}</h2>
      <p className="mi-text" style={{ marginTop: 6 }}>Your list leaves this out. Halvor suggests an answer where a word in the row gives one{silent > 0 && `, and has none for ${silent}`}. You decide, and you can also do it later.</p>
      {open.length > 0 && <div className="mi-buttons" style={{ marginTop: 12 }}><button type="button" className="sp-btn" disabled={busy} onClick={all}>Fill in the suggestions for {count(open.length, "row")}</button></div>}
      <ul className="mi-say">
        {ask.slice(0, shown).map((r) => {
          const a = mine[r.at] || {}, why = r.need.map((k) => r.suggest[k]?.because).filter(Boolean);
          return (
            <li key={r.at}>
              <span className="min-w-0"><span className="mi-name">{r.name}</span><span className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{[`Row ${r.line}`, r.used_for].filter(Boolean).join(". ")}</span>{why.length > 0 && <span className="mi-soft" style={{ display: "block" }}>Suggested from {[...new Set(why)].join(" and ")}</span>}</span>
              <span className="mi-say-set">
                {KEYS.filter(({ key }) => r.need.includes(key) && !(key === "model_type" && a.kind === "Rule")).map(({ key, label, empty }) => (
                  <label key={key} className="mi-field"><span>{label}</span>
                    <select value={a[key] || ""} aria-label={`${label}, ${r.name}`} onChange={(e) => set(r, key, e.target.value)}>
                      <option value="">{r.suggest[key] ? `${r.suggest[key]!.value}?` : empty}</option>
                      {fields.find((f) => f.key === key)?.options?.map((o) => <option key={o}>{o}</option>)}
                    </select></label>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
      {ask.length > shown && <button type="button" className="sp-link" onClick={() => setShown(shown + STEP * 4)}>Show {Math.min(STEP * 4, ask.length - shown)} more of {ask.length - shown}</button>}
      <div className="mi-buttons">
        <button type="button" className="sp-go" disabled={busy || !changed} onClick={() => go(ready)}>{busy ? "Reading…" : "Use these answers"}</button>
        <span className="mi-soft" role="status">{changed ? "Not used yet." : Object.keys(ready).length ? `Answers for ${count(Object.keys(ready).length, "row")} are part of this import.` : ""}</span>
      </div>
    </section>
  );
}

/** Without the empty answers, so that an answer that was taken back counts as none. */
function tidy(a: RowAnswers): RowAnswers {
  return Object.fromEntries(Object.entries(a).map(([at, v]) => [at, Object.fromEntries(KEYS.map(({ key }) => [key, v[key]]).filter(([k, x]) => x && !(k === "model_type" && v.kind === "Rule"))) as RowAnswer]).filter(([, v]) => Object.keys(v as RowAnswer).length).sort(([x], [y]) => String(x).localeCompare(String(y))));
}
