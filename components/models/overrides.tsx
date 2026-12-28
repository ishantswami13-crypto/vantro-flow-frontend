"use client";

// How often people decided against the model, why, and what became of those
// loans. The server reads the file, keeps the counts and drops the rows.

import { useRef, useState } from "react";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { OVERRIDE_WORD, day, modelsApi, type OverrideReview } from "@/lib/modelInventory";

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const num = (v: number) => v.toLocaleString("en-IN");
const tone = (o: OverrideReview) => (o.state === "Over" ? "mi-bad" : o.state === "Within" ? "mi-check is-good" : undefined);

export function Overrides({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false);
  const [now, ...older] = d.model.life.overrides;
  return (
    <section className="mi-card" aria-labelledby="mi-over-h">
      <div className="mi-row"><h2 id="mi-over-h" className="mi-h2">When people decide against it</h2>{!adding && <button type="button" className={now ? "sp-btn" : "sp-go"} onClick={() => setAdding(true)}>Count the decisions</button>}</div>
      {!now && !adding && <p className="mi-text" style={{ marginTop: 10 }}>See how often staff approve what the model refused, or refuse what it approved, and how those loans turned out. Paragraphs 56 to 59 of the RBI guidance ask you to review these overrides.</p>}
      {adding && <CountForm d={d} onCancel={() => setAdding(false)} onSaved={(r) => { setAdding(false); onSaved(r); }} />}
      {now && <Result o={now} />}
      {older.length > 0 && (
        <div className="mi-group">
          <h3 className="mi-h3">Earlier reviews</h3>
          <div className="mi-scroll"><table className="mi-grid">
            <thead><tr><th>Sample</th><th>Data up to</th><th>Decisions</th><th>Against the model</th><th>Result</th></tr></thead>
            <tbody>{older.map((o) => <tr key={o.id}><td>{o.label}</td><td>{day(o.data_to)}</td><td>{num(o.result.rows)}</td><td>{pct(o.result.over / o.result.rows)}</td><td className={tone(o)}>{OVERRIDE_WORD[o.state]}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
    </section>
  );
}

function Result({ o }: { o: OverrideReview }) {
  const r = o.result;
  return (
    <div role="region" aria-label={`Decisions against the model, ${o.label}`}>
      <p style={{ marginTop: 14 }}><b className={tone(o)} style={{ fontWeight: 500, fontSize: 15 }}>{OVERRIDE_WORD[o.state]}</b></p>
      <p className="mi-soft">{o.label}, data up to {day(o.data_to)}. Counted by {o.run_by}. Your limit is {pct(o.most)}.</p>
      {r.reasons.map((x) => <p key={x} className="mi-text" style={{ marginTop: 8 }}>{x}</p>)}
      {r.referred > 0 && <p className="mi-soft" style={{ marginTop: 8 }}>{num(r.referred)} more went to a person without a decision from the model, so they are not counted.</p>}
      {r.by_reason.length > 0 && (
        <div className="mi-scroll" style={{ marginTop: 14 }}><table className="mi-grid">
          <thead><tr><th>Reason written down</th><th>Approved against it</th><th>Refused against it</th><th style={{ width: "34%" }}>Share of all</th></tr></thead>
          <tbody>{r.by_reason.map((x) => <tr key={x.name}><td>{x.name}</td><td>{num(x.up)}</td><td>{num(x.down)}</td><td><span className="mi-rate">{pct((x.up + x.down) / r.over)}<i aria-hidden="true"><i style={{ width: pct((x.up + x.down) / r.over) }} /></i></span></td></tr>)}</tbody>
        </table></div>
      )}
      {!!r.by_place?.length && (
        <>
          <div className="mi-scroll" style={{ marginTop: 14 }}><table className="mi-grid" aria-label="Branch by branch">
            <thead><tr><th>Branch or team</th><th>Decisions</th><th>Against the model</th><th style={{ width: "34%" }}>Share</th></tr></thead>
            <tbody>{r.by_place.slice(0, 10).map((x) => <tr key={x.name}><td>{x.name}{x.few && <span className="mi-soft" style={{ display: "block" }}>too few to judge</span>}</td><td>{num(x.n)}</td><td>{num(x.over)}</td><td className={x.far ? "mi-bad" : undefined}><span className="mi-rate">{pct(x.rate)}<i aria-hidden="true"><i style={{ width: pct(x.rate) }} /></i></span></td></tr>)}</tbody>
          </table></div>
          {(r.place_count || 0) > 10 && <p className="mi-soft" style={{ marginTop: 8 }}>The first 10 of {num(r.place_count!)}. The highest share comes first.</p>}
        </>
      )}
      <p className="mi-soft" style={{ marginTop: 8 }}>Many overrides can mean that the model is wrong for some customers, or that staff go round it. The count does not say which.</p>
    </div>
  );
}

function CountForm({ d, onSaved, onCancel }: TabProps & { onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0);
  // The first pattern that finds a heading wins, so "model_said" comes before "score".
  const guess = (...re: RegExp[]) => re.map((r) => cols?.find((h) => r.test(h))).find(Boolean) || "";
  const pick = async (f: File | null) => {
    const n = ++seq.current;
    setFile(f); setCols(null); setErr(null);
    if (!f) return;
    try { const r = await modelsApi.overrideColumns(d.model.id, f); if (n === seq.current) setCols(r.headings.filter(Boolean)); } catch (x) { if (n === seq.current) setErr((x as Error).message); }
  };
  return (
    <div className="mi-decide">
      <Labelled label="Decisions (CSV)" required hint="One row per application: what the model said and what was decided in the end, each 1 for approved and 0 for refused. Write refer where the model left it to a person. Leave out names, phone numbers and ID numbers. Up to 20 MB.">
        {(id) => <input id={id} type="file" accept=".csv,.txt,text/csv" style={{ height: "auto" }} onChange={(e) => pick(e.target.files?.[0] || null)} />}
      </Labelled>
      <ErrorLine>{err}</ErrorLine>
      {!cols && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>{file && !err && <span className="mi-soft" role="status">Reading the headings…</span>}</div>}
      {cols && file && (
        <QuickForm submit="Count them" busyText="Counting…" onCancel={onCancel} start={{ model_said: guess(/(model|system).*(said|decision|result|outcome|says)/i, /^(?!.*score).*(model|system)/i, /model|system/i), decided: guess(/final|decided|human|officer/i), reason: guess(/reason|why/i), where: guess(/branch|office|team|region/i), outcome: guess(/bad|default|outcome|npa/i), most: "10" }}
          onSubmit={async (b) => onSaved(await modelsApi.addOverrides(d.model.id, file, b))}
          fields={[
            { key: "model_said", label: "Column with what the model said", type: "choice", options: cols, required: true }, { key: "decided", label: "Column with the final decision", type: "choice", options: cols, required: true },
            { key: "reason", label: "Column with the reason", type: "choice", options: cols, hint: "Only a short list of reasons, not free text. Leave it on Choose if there is none." }, { key: "outcome", label: "Column with the outcome", type: "choice", options: cols, hint: "1 if an approved loan went bad, 0 if not. Leave it on Choose if there is none." }, { key: "where", label: "Column with the branch or team", type: "choice", options: cols, hint: "Optional. Shows a branch that goes its own way while the total looks fine. Use codes, not names of people." },
            { key: "label", label: "Name of this sample", required: true, length: 120, hint: "For example: July to December 2026" }, { key: "data_to", label: "Last date in the data", type: "date", required: true, max: d.today },
            { key: "run_by", label: "Your name", required: true }, { key: "most", label: "Your limit, in percent of decisions", required: true, hint: "10 is only a place to start. The RBI gives no number." }, { key: "most_why", label: "Why the limit is raised", hint: "Needed only when it is higher than the last one, or higher than 10. It is printed with the result." },
          ]} />
      )}
    </div>
  );
}
