"use client";

// Tests for unequal treatment: how often each group of customers was approved,
// next to the group that was approved most. The server reads the file, keeps
// the counts and drops the rows. It shows a gap; a person decides what it means.

import { useRef, useState } from "react";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { FAIR_WORD, day, modelsApi, type Fairness } from "@/lib/modelInventory";

const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v * 1000) / 10}%`);
const tone = (f: Fairness) => (f.state === "Over" ? "mi-bad" : f.state === "Within" ? "mi-check is-good" : undefined);

export function FairnessTab({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false);
  const all = d.model.life.fairness;
  // The newest test of each kind of group is the one that counts.
  const latest = all.filter((f, i) => all.findIndex((x) => x.attribute.toLowerCase() === f.attribute.toLowerCase()) === i);
  const older = all.filter((f) => !latest.includes(f));
  return (
    <section className="mi-card" aria-labelledby="mi-fair-h">
      <div className="mi-row"><h2 id="mi-fair-h" className="mi-h2">Equal treatment of customers</h2>{!adding && <button type="button" className="sp-go" onClick={() => setAdding(true)}>Compare groups</button>}</div>
      <p className="mi-text" style={{ marginTop: 10 }}>{all.length ? "A gap shows where to look. It does not prove that the model is unfair, and no gap does not prove that it is fair." : "Upload a CSV of decisions to see if one group of customers is approved much less often than another, for example by gender, age band or state. The RBI asks for this in paragraph 49(3). Halvor keeps the counts and not the rows."}</p>
      {adding && <GroupForm d={d} onCancel={() => setAdding(false)} onSaved={(r) => { setAdding(false); onSaved(r); }} />}
      {latest.map((f) => <Result key={f.id} f={f} />)}
      {older.length > 0 && (
        <div className="mi-group">
          <h3 className="mi-h3">Earlier tests</h3>
          <div className="mi-scroll"><table className="mi-grid">
            <thead><tr><th>Groups</th><th>Sample</th><th>Data up to</th><th>Result</th></tr></thead>
            <tbody>{older.map((f) => <tr key={f.id}><td>{f.attribute}</td><td>{f.label}</td><td>{day(f.data_to)}</td><td className={tone(f)}>{FAIR_WORD[f.state]}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
    </section>
  );
}

function Result({ f }: { f: Fairness }) {
  // From the counts, so that a share is rounded once and matches the sentence above the table, also on older tests.
  const top = f.result.groups.find((g) => g.name === f.result.top), highest = top ? top.approved / top.n : 0;
  const rate = (g: { n: number; approved: number }) => g.approved / g.n;
  const withBad = f.result.groups.some((g) => g.bad_rate !== null);
  const line = f.least_ratio * highest;
  return (
    <div className="mi-group" role="region" aria-label={f.attribute}>
      <div className="mi-row"><h3 className="mi-h2" style={{ fontSize: 15 }}>{f.attribute}</h3><b className={tone(f)} style={{ fontWeight: 500, fontSize: 13.5 }}>{FAIR_WORD[f.state]}</b></div>
      <p className="mi-soft">{f.label}, data up to {day(f.data_to)}, {f.result.rows.toLocaleString("en-IN")} applications. Run by {f.run_by}.</p>
      {f.result.reasons.map((r) => <p key={r} className="mi-text" style={{ marginTop: 8 }}>{r}</p>)}
      <div className="mi-scroll" style={{ marginTop: 12 }}><table className="mi-grid">
        <thead><tr><th>Group</th><th>Applications</th><th style={{ width: "38%" }}>{f.result.flags ? "Not flagged" : "Approved"}</th><th>Of the highest</th>{withBad && <th>Went bad</th>}</tr></thead>
        <tbody>{f.result.groups.map((g) => (
          <tr key={g.name}>
            <td>{g.name}</td><td>{g.n.toLocaleString("en-IN")}</td>
            <td>{g.few ? <span className="mi-soft">{pct(rate(g))}, too few to judge</span> : <span className="mi-rate">{pct(rate(g))}<i aria-hidden="true"><i className={g.low ? "is-low" : ""} style={{ width: pct(rate(g)) }} /><u style={{ left: pct(line) }} /></i></span>}</td>
            <td className={g.low ? "mi-bad" : undefined}>{pct(g.few || !highest ? null : rate(g) / highest)}</td>{withBad && <td>{pct(g.bad_rate)}</td>}
          </tr>
        ))}</tbody>
      </table></div>
      <p className="mi-soft" style={{ marginTop: 8 }}>The mark on each bar is your limit: {pct(f.least_ratio)} of the highest rate.{withBad ? " Went bad is the share of customers who got a loan and whose outcome is known." : ""}</p>
      {f.result.price && <>
        <div className="mi-scroll" style={{ marginTop: 14 }}><table className="mi-grid" aria-label={`What each group pays, ${f.attribute}`}>
          <thead><tr><th>Group</th><th>Loans with a price</th><th>Pays on average</th><th>Against</th><th>Times as much</th></tr></thead>
          <tbody>{f.result.price.groups.map((g) => <tr key={g.name}><td>{g.name}</td>{g.few ? <td colSpan={4} className="mi-soft">Too few to compare</td> : <><td>{g.n!.toLocaleString("en-IN")}</td><td>{g.mean}</td><td>{g.other} for {g.against}</td><td className={g.far ? "mi-bad" : undefined}>{g.times}</td></>}</tr>)}</tbody>
        </table></div>
        {f.result.price.why.map((w) => <p key={w} className="mi-soft" style={{ marginTop: 8 }}>{w}</p>)}
      </>}
    </div>
  );
}

function GroupForm({ d, onSaved, onCancel }: TabProps & { onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0);
  const guess = (re: RegExp) => cols?.find((h) => re.test(h)) || "";
  const pick = async (f: File | null) => {
    const n = ++seq.current;
    setFile(f); setCols(null); setErr(null);
    if (!f) return;
    try { const r = await modelsApi.fairnessColumns(d.model.id, f); if (n === seq.current) setCols(r.headings.filter(Boolean)); } catch (x) { if (n === seq.current) setErr((x as Error).message); }
  };
  return (
    <div className="mi-decide">
      <Labelled label="Decisions (CSV)" required hint="One row per application: 1 or 0 for the decision, and the customer's group. Use bands instead of exact ages. Leave out names, phone numbers and ID numbers. Up to 20 MB.">
        {(id) => <input id={id} type="file" accept=".csv,.txt,text/csv" style={{ height: "auto" }} onChange={(e) => pick(e.target.files?.[0] || null)} />}
      </Labelled>
      <ErrorLine>{err}</ErrorLine>
      {!cols && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>{file && !err && <span className="mi-soft" role="status">Reading the headings…</span>}</div>}
      {cols && file && (
        <QuickForm submit="Compare the groups" busyText="Comparing…" onCancel={onCancel} start={{ decision: guess(/approv|decision|accept/i) || guess(/flag|alert|reject|refus|declin/i), means: guess(/approv|decision|accept/i) || !guess(/flag|alert|reject|refus|declin/i) ? "Approved" : "Flagged or refused", group: guess(/group|gender|age|band|state|region/i), outcome: guess(/bad|default|outcome|npa/i), price: guess(/interest|^rate|roi|\bapr\b|price/i), band: guess(/risk.?(band|grade|class)/i), least: "80" }}
          onSubmit={async (b) => onSaved(await modelsApi.addFairness(d.model.id, file, b))}
          fields={[
            { key: "decision", label: "Column with the decision", type: "choice", options: cols, required: true }, { key: "means", label: "What 1 means in it", type: "choice", options: ["Approved", "Flagged or refused"], required: true, hint: "For a fraud or alert list, 1 is often the one that was stopped." }, { key: "group", label: "Column with the group", type: "choice", options: cols, required: true },
            { key: "outcome", label: "Column with the outcome", type: "choice", options: cols, hint: "1 if an approved customer went bad, 0 if not. Leave it on Choose if there is none." }, { key: "attribute", label: "What the groups are", required: true, length: 60, hint: "For example: Gender, or Age band" },
            { key: "price", label: "Column with the price", type: "choice", options: cols, hint: "Optional. The interest rate or the charge, to see if one group pays more than another." }, { key: "band", label: "Column with the risk band", type: "choice", options: cols, hint: "With the price. Halvor then compares only people of the same risk." },
            { key: "label", label: "Name of this sample", required: true, length: 120, hint: "For example: July to December 2026" }, { key: "data_to", label: "Last date in the data", type: "date", required: true, max: d.today },
            { key: "run_by", label: "Your name", required: true }, { key: "least", label: "Your limit, in percent of the highest rate", required: true, hint: "80 is a rule of thumb from the United States. The RBI gives no number." }, { key: "least_why", label: "Why the limit is lowered", hint: "Needed only when it is lower than the last one, or lower than 80. It is printed with the result." },
          ]} />
      )}
    </div>
  );
}
