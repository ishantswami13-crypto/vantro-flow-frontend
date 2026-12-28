"use client";

// This model's score next to a second score on the same loans: one way to test
// a bought score whose vendor will not explain it. The server reads the file,
// keeps the results and drops the rows.

import { useRef, useState } from "react";
import { BAD_MEANS, NO_SCORE, QuickForm, useRealScores } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { SECOND_WORD, day, modelsApi, type Challenge } from "@/lib/modelInventory";

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const tone = (c: Challenge) => (c.state === "Over" ? "mi-bad" : c.state === "Within" ? "mi-check is-good" : undefined);
const word = (c: Challenge) => (c.state === "Over" && c.result.mine.gini <= 0 ? "No better than guessing" : SECOND_WORD[c.state]);

export function SecondScore({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false);
  // The newest test of each second score, the worst first. A weak second score must not hide a strong one.
  const all = d.model.life.challenges, key = (c: Challenge) => c.other.trim().toLowerCase(), RANK = ["Over", "Watch", "Within"];
  const latest = all.filter((c, i) => all.findIndex((x) => key(x) === key(c)) === i).sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state));
  const now = latest[0], older = all.filter((c) => !latest.includes(c));
  return (
    <section className="mi-card" aria-labelledby="mi-second-h">
      <div className="mi-row"><h2 id="mi-second-h" className="mi-h2">Against a second score</h2>{!adding && <button type="button" className={now ? "sp-btn" : "sp-go"} onClick={() => setAdding(true)}>Compare two scores</button>}</div>
      {!now && !adding && <p className="mi-text" style={{ marginTop: 10 }}>Put this score next to another one, such as your own or a second bureau’s, on loans whose outcome you know. Halvor shows which one finds the bad loans better. This helps with a bought score that the vendor will not explain, as paragraph 43 of the RBI guidance asks.</p>}
      {adding && <SecondForm d={d} onCancel={() => setAdding(false)} onSaved={(r) => { setAdding(false); onSaved(r); }} />}
      {latest.map((c) => <Result key={c.id} c={c} model={d.model.name} />)}
      {older.length > 0 && (
        <div className="mi-group">
          <h3 className="mi-h3">Earlier tests</h3>
          <div className="mi-scroll"><table className="mi-grid">
            <thead><tr><th>Second score</th><th>Sample</th><th>Data up to</th><th>This model</th><th>Second</th><th>Result</th></tr></thead>
            <tbody>{older.map((c) => <tr key={c.id}><td>{c.other}</td><td>{c.label}</td><td>{day(c.data_to)}</td><td>{c.result.mine.gini.toFixed(2)}</td><td>{c.result.other.gini.toFixed(2)}</td><td className={tone(c)}>{word(c)}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
    </section>
  );
}

function Result({ c, model }: { c: Challenge; model: string }) {
  const r = c.result;
  return (
    <div role="region" aria-label={`${model} against ${c.other}`}>
      <p style={{ marginTop: 14 }}><b className={tone(c)} style={{ fontWeight: 500, fontSize: 15 }}>{word(c)}</b></p>
      <p className="mi-soft">{c.label}, data up to {day(c.data_to)}, {r.rows.toLocaleString("en-IN")} loans of which {r.bads.toLocaleString("en-IN")} went bad. Run by {c.run_by}.</p>
      {r.reasons.map((x) => <p key={x} className="mi-text" style={{ marginTop: 8 }}>{x}</p>)}
      <div className="mi-scroll" style={{ marginTop: 14 }}><table className="mi-grid">
        <thead><tr><th>What we measure</th><th style={{ width: "33%" }}>This model</th><th style={{ width: "33%" }}>{c.other}</th></tr></thead>
        <tbody>
          <tr><td>Tells good from bad (Gini)</td><td>{r.mine.gini.toFixed(2)}</td><td>{r.other.gini.toFixed(2)}</td></tr>
          <tr><td>Widest gap (KS)</td><td>{r.mine.ks.toFixed(2)}</td><td>{r.other.ks.toFixed(2)}</td></tr>
          {r.caught.map((x) => <tr key={x.share}><td>Bad loans in the riskiest {pct(x.share)}</td>{[x.mine, x.other].map((v, i) => <td key={i}><span className="mi-rate">{pct(v)}<i aria-hidden="true"><i style={{ width: pct(v) }} /></i></span></td>)}</tr>)}
        </tbody>
      </table></div>
      <p className="mi-soft" style={{ marginTop: 8 }}>Only loans that were given have an outcome, so this says nothing about people who were refused. A score that was used to choose these loans can look weaker here than it is.</p>
    </div>
  );
}

function SecondForm({ d, onSaved, onCancel }: TabProps & { onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0), odd = useRealScores();
  const pick = async (f: File | null) => {
    const n = ++seq.current;
    setFile(f); setCols(null); setErr(null);
    if (!f) return;
    try { const r = await modelsApi.secondColumns(d.model.id, f); if (n === seq.current) setCols(r.headings.filter(Boolean)); } catch (x) { if (n === seq.current) setErr((x as Error).message); }
  };
  const SAFER = "A safer customer", RISKIER = "A riskier customer";
  const scores = cols?.filter((h) => /score/i.test(h)) || [];
  return (
    <div className="mi-decide">
      <Labelled label="Loans with both scores (CSV)" required hint="One row per loan: both scores as they were when the loan was given, and 1 if it went bad or 0 if not. At least 50 of each. Leave out names, phone numbers and ID numbers. Up to 20 MB.">
        {(id) => <input id={id} type="file" accept=".csv,.txt,text/csv" style={{ height: "auto" }} onChange={(e) => pick(e.target.files?.[0] || null)} />}
      </Labelled>
      <ErrorLine>{err}</ErrorLine>
      {!cols && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>{file && !err && <span className="mi-soft" role="status">Reading the headings…</span>}</div>}
      {cols && file && (
        <QuickForm submit="Compare the scores" busyText="Comparing…" onCancel={onCancel} start={{ score: scores.length === 2 ? "" : scores[0] || "", outcome: cols.find((h) => /bad|default|outcome|npa/i.test(h)) || "", least: "0.05" }}
          onSubmit={({ safer, other_safer, ...b }) => odd.run(async (x) => onSaved(await modelsApi.addSecond(d.model.id, file, { ...b, ...x, higher_is_safer: String(safer === SAFER), other_higher_is_safer: String(other_safer === SAFER) })))}
          fields={[
            { key: "score", label: "Column with this model's score", type: "choice", options: cols, required: true }, { key: "safer", label: "In this model, a higher score means", type: "choice", options: [SAFER, RISKIER], required: true },
            { key: "other_score", label: "Column with the second score", type: "choice", options: cols, required: true }, { key: "other_safer", label: "In the second score, a higher score means", type: "choice", options: [SAFER, RISKIER], required: true },
            { key: "outcome", label: "Column with the outcome", type: "choice", options: cols, required: true }, { key: "other", label: "Name of the second score", required: true, length: 80, hint: "For example: Our own scorecard" },
            NO_SCORE, BAD_MEANS,
            { key: "label", label: "Name of this sample", required: true, length: 120, hint: "For example: Loans given in 2025" }, { key: "data_to", label: "Last date in the data", type: "date", required: true, max: d.today },
            { key: "run_by", label: "Your name", required: true }, { key: "least", label: "Gap in Gini that matters to you", required: true, hint: "0.05 is only a place to start. The RBI gives no number." }, { key: "least_why", label: "Why the gap is raised", hint: "Needed only when it is higher than the last one, or higher than 0.05. It is printed with the result." },
          ]}>{odd.ask}</QuickForm>
      )}
    </div>
  );
}
