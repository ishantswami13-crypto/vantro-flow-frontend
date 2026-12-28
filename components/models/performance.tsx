"use client";

// Performance checks of one model: upload its scores, compare them with a
// reference sample. The server reads the file, keeps the results and drops the
// rows.

import { useRef, useState } from "react";
import { BAD_MEANS, NO_SCORE, QuickForm, useRealScores } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { checkWord, count, day, modelsApi, type Check } from "@/lib/modelInventory";

const ONLY_GIVEN = "The Gini and the share that went bad cover only loans that were given and whose outcome is known. They say nothing about people who were refused.";

const two = (v: number | null) => (v === null ? "–" : v.toFixed(2));
const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const tone = (c: Check) => (c.state === "Over" ? "mi-bad" : c.state === "Within" ? "mi-check is-good" : undefined);

/** The share of rows that had no score, or only a code that stands for one. */
const without = (c: Check) => { const none = (c.result.blank || 0) + (c.result.coded || 0), all = c.result.rows + none; return all ? none / all : null; };

export function PerformanceTab({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState<"check" | "reference" | null>(null);
  const checks = d.model.life.checks;
  const latest = checks.find((c) => !c.is_reference);
  const ref = checks.find((c) => c.id === latest?.reference_id);
  const hasRef = checks.some((c) => c.is_reference);
  return (
    <section className="mi-card" aria-labelledby="mi-perf-h">
      <div className="mi-row">
        <h2 id="mi-perf-h" className="mi-h2">Performance checks</h2>
        {!adding && <div className="flex gap-2 flex-wrap">{hasRef && <button type="button" className="sp-btn" onClick={() => setAdding("reference")}>New reference</button>}<button type="button" className="sp-go" onClick={() => setAdding(hasRef ? "check" : "reference")}>{hasRef ? "Check new scores" : "Add a reference sample"}</button></div>}
      </div>
      {!checks.length && !adding && <p className="mi-text" style={{ marginTop: 10 }}>Upload a CSV of scores to see if the model still sees the same kind of customers and still tells good from bad. Start with a reference: the sample it was built on or, better, a later one that it was not built on. Halvor keeps the results and not the rows.</p>}
      {hasRef && !latest && !adding && <p className="mi-text" style={{ marginTop: 10 }}>The reference is ready. Check newer scores against it.</p>}
      {!adding && d.model.next_check_on && <p className={d.model.next_check_on < d.today ? "mi-text" : "mi-soft"} style={{ marginTop: 6 }}>{d.model.next_check_on < d.today ? <span className="mi-bad">The next check was due on {day(d.model.next_check_on)}.</span> : `Next check due by ${day(d.model.next_check_on)}.`}</p>}
      {adding && <CheckForm key={adding} d={d} reference={adding === "reference"} onCancel={() => setAdding(null)} onSaved={(r) => { setAdding(null); onSaved(r); }} />}
      {latest && (
        <>
          <p style={{ marginTop: 14, fontSize: 15 }}><b className={tone(latest)} style={{ fontWeight: 500, fontSize: 15 }}>{checkWord(latest.state, latest.result.gini)}</b></p>
          <p className="mi-soft">{latest.label}, data up to {day(latest.data_to)}, {latest.result.rows.toLocaleString("en-IN")} scores{latest.result.known ? `, ${latest.result.known.toLocaleString("en-IN")} with a known outcome, ${latest.result.bads.toLocaleString("en-IN")} of them bad` : ""}.{latest.result.coded ? ` ${latest.result.coded.toLocaleString("en-IN")} rows with a code for no score were left out.` : ""}{ref && ` Held against ${ref.label}, data up to ${day(ref.data_to)}${ref.result.source?.version ? `, version ${ref.result.source.version}` : ""}.`}</p>
          {latest.result.left?.said?.map((r) => <p key={r} className="mi-soft" style={{ marginTop: 4 }}>{r}</p>)}
          {latest.result.reasons.map((r) => <p key={r} className="mi-text" style={{ marginTop: 6 }}>{r}</p>)}
          <dl className="mi-dl mi-three" style={{ marginTop: 18 }}>
            <div><dt>Shift in scores (PSI)</dt><dd>{two(latest.result.psi)}<span className="mi-soft">, watch from {latest.limits.psiWatch}, limit {latest.limits.psiOver}</span>{!!latest.result.psiLuck && <span className="mi-soft" style={{ display: "block" }}>chance alone reaches {two(latest.result.psiLuck)}</span>}</dd></div>
            <div><dt>Tells good from bad (Gini)</dt><dd>{two(latest.result.gini)}{ref && <span className="mi-soft">, reference {two(ref.result.gini)}</span>}{latest.result.giniRange && <span className="mi-soft" style={{ display: "block" }}>95% range {two(latest.result.giniRange[0])} to {two(latest.result.giniRange[1])}</span>}</dd></div>
            <div><dt>Widest gap (KS)</dt><dd>{two(latest.result.ks)}{ref && <span className="mi-soft">, reference {two(ref.result.ks)}</span>}</dd></div>
          </dl>
          {ref && <p className="mi-soft" style={{ marginTop: 8 }}>{without(latest) !== null && without(ref) !== null && <>Without a score: {pct(without(latest)!)} of the rows, reference {pct(without(ref)!)}. </>}{!!latest.result.known && !!ref.result.known && <>Turned out bad: {pct(latest.result.bads / latest.result.known)} of the known outcomes, reference {pct(ref.result.bads / ref.result.known)}.</>}</p>}
          {latest.result.cut && <p className="mi-soft" style={{ marginTop: 8 }}>{latest.result.cut.own ? "Flagged" : `On the risky side of the cut-off, ${latest.result.cut.at.toLocaleString("en-IN")}`}: {pct(latest.result.cut.share)} of the scores{ref?.result.cut ? `, reference ${pct(ref.result.cut.share)}` : ""}.{latest.result.cut.caught !== null && ` It finds ${pct(latest.result.cut.caught)} of the bad ones${ref?.result.cut && ref.result.cut.caught !== null ? `, reference ${pct(ref.result.cut.caught)}` : ""}.`}{latest.result.cut.right !== null && ` ${pct(latest.result.cut.right)} of those it flags are bad.`}</p>}
          {latest.result.powerNote && <p className="mi-soft" style={{ marginTop: 8 }}>Gini and KS: {latest.result.powerNote}</p>}
          {latest.result.notice && <p className="mi-soft" style={{ marginTop: 8 }}>The warning came before {pct(latest.result.notice.share)} of the {latest.result.notice.bads.toLocaleString("en-IN")} loans that went bad{latest.result.notice.days !== null && `, half of them ${count(latest.result.notice.days, "day")} or more before`}{ref?.result.notice ? `. Reference ${pct(ref.result.notice.share)}${ref.result.notice.days !== null ? `, ${count(ref.result.notice.days, "day")}` : ""}` : ""}.</p>}
          {!!latest.result.known && <p className="mi-soft" style={{ marginTop: 8 }}>{ONLY_GIVEN}</p>}
          {!!latest.result.by_product?.length && (
            <div className="mi-scroll" style={{ marginTop: 18 }}><table className="mi-grid" aria-label="Product by product">
              <thead><tr><th>Product</th><th>Scores</th><th>PSI</th><th>Gini</th><th>Reference</th><th>Result</th></tr></thead>
              <tbody>{latest.result.by_product.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.rows.toLocaleString("en-IN")}</td><td>{two(p.psi ?? null)}</td><td>{two(p.gini ?? null)}</td><td>{two(p.was?.gini ?? null)}</td><td className={p.state === "Over" ? "mi-bad" : undefined}>{p.few ? "Too few to judge" : p.state ? checkWord(p.state, p.gini ?? null) : "No reference"}</td></tr>)}</tbody>
            </table></div>
          )}
          {!!latest.result.vintage?.rows.length && (
            <div className="mi-scroll" style={{ marginTop: 18 }}><table className="mi-grid" aria-label="Went bad, by when the loan was given">
              <thead><tr><th>Loans given</th><th>Loans</th>{latest.result.vintage.ages.map((a) => <th key={a}>Bad within {a} months</th>)}</tr></thead>
              <tbody>{latest.result.vintage.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.loans.toLocaleString("en-IN")}</td>{r.bad.map((b, i) => <td key={latest.result.vintage!.ages[i]}>{b === null ? <span className="mi-soft">Too young</span> : pct(b)}</td>)}</tr>)}</tbody>
            </table></div>
          )}
          {!!latest.result.feeds?.length && (
            <div className="mi-scroll" style={{ marginTop: 18 }}><table className="mi-grid" aria-label="What goes into the score">
              <thead><tr><th>Input</th><th>Missing now</th><th>In the reference</th><th>PSI</th><th>Result</th></tr></thead>
              <tbody>{latest.result.feeds.map((f) => <tr key={f.name}><td>{f.name}</td><td>{f.state ? pct(f.blank) : "–"}</td><td>{f.was === undefined ? "–" : pct(f.was)}</td><td>{two(f.psi ?? null)}</td><td className={f.state === "Over" ? "mi-bad" : undefined}>{f.state ? { Within: "As before", Watch: "Watch", Over: "Look at the feed" }[f.state] : "Not in this file"}</td></tr>)}</tbody>
            </table></div>
          )}
          {ref && <Spread latest={latest} reference={ref} />}
        </>
      )}
      {checks.length > 0 && (
        <div className="mi-group">
          <h3 className="mi-h3">All checks</h3>
          <div className="mi-scroll"><table className="mi-grid">
            <thead><tr><th>Sample</th><th>Data up to</th><th>Scores</th><th>PSI</th><th>Gini</th><th>KS</th><th>Result</th></tr></thead>
            <tbody>{checks.map((c) => <tr key={c.id}><td>{c.label}<span className="mi-soft" style={{ display: "block" }}>by {c.run_by}</span>{c.result.replaces && <span className="mi-soft" style={{ display: "block" }}>Took the place of {c.result.replaces.label}: {c.result.replaces.why}</span>}</td><td>{day(c.data_to)}</td><td>{c.result.rows.toLocaleString("en-IN")}{c.result.known ? <span className="mi-soft" style={{ display: "block" }}>{c.result.bads.toLocaleString("en-IN")} of {c.result.known.toLocaleString("en-IN")} bad</span> : null}</td><td>{two(c.result.psi)}</td><td>{two(c.result.gini)}</td><td>{two(c.result.ks)}</td><td className={tone(c)}>{checkWord(c.state, c.result.gini)}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
    </section>
  );
}

/** Where the scores fall now, next to the reference, over the reference's own bands. */
function Spread({ latest, reference }: { latest: Check; reference: Check }) {
  const [at, setAt] = useState<number | null>(null);
  const a = reference.result.spread, b = latest.result.spread, e = reference.result.edges;
  const top = Math.max(...a, ...b, 0.01);
  const num = (v: number) => Number(v.toPrecision(4)).toLocaleString("en-IN");
  const band = (i: number) => (!e.length ? "All" : i === 0 ? `up to ${num(e[0])}` : i === e.length ? `over ${num(e[i - 1])}` : `${num(e[i - 1])} to ${num(e[i])}`);
  return (
    <figure className="mi-spread">
      <figcaption className="mi-row"><span className="mi-h3" style={{ margin: 0 }}>Share of scores in each band</span><span className="mi-legend"><i className="is-ref" />{reference.label}<i className="is-now" />{latest.label}</span></figcaption>
      <div className="mi-bars" onMouseLeave={() => setAt(null)}>
        {a.map((x, i) => (
          <div key={i} className="mi-band" tabIndex={0} role="img" aria-label={`Scores ${band(i)}: reference ${pct(x)}, latest ${pct(b[i])}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
            <span className="is-ref" style={{ height: `${(x / top) * 100}%` }} /><span className="is-now" style={{ height: `${(b[i] / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mi-axis"><span>Lowest scores</span><span>Highest scores</span></div>
      <p className="mi-soft" aria-hidden="true" style={{ minHeight: 19 }}>{at === null ? "Point at a band to see its numbers." : `Scores ${band(at)}: ${pct(a[at])} in the reference, ${pct(b[at])} now.`}</p>
    </figure>
  );
}

function CheckForm({ d, reference, onSaved, onCancel }: TabProps & { reference: boolean; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState<string[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(0), odd = useRealScores();
  const guess = (list: string[], re: RegExp) => list.find((h) => re.test(h)) || "";
  const pick = async (f: File | null) => {
    const n = ++seq.current;
    setFile(f); setCols(null); setErr(null);
    if (!f) return;
    try { const r = await modelsApi.checkColumns(d.model.id, f); if (n === seq.current) setCols(r.headings.filter(Boolean)); } catch (x) { if (n === seq.current) setErr((x as Error).message); }
  };
  // The one in use is the last one added, whatever dates its loans have.
  const ref = d.model.life.checks.filter((c) => c.is_reference).sort((a, b) => b.created_at.localeCompare(a.created_at))[0], was: Record<string, string | null> = ref?.result.source?.columns || {};
  // The columns the reference used are the first guess for every later file.
  const kept = (k: string, re?: RegExp) => { const w = was[k]?.toLowerCase(); return (w && cols?.find((c) => c.toLowerCase() === w)) || (re ? guess(cols || [], re) : ""); };
  const known = ["id", "decision", "booked", "bad_on", "warned_on"].some((k) => was[k]);
  const [open, setOpen] = useState(known), [inputs, setInputs] = useState<string[]>([]);
  // A new reference after an alarm needs a reason. The server has the last word.
  const alarm = reference && ref ? d.model.life.checks.find((c) => c.reference_id === ref.id) : null, sad = !!alarm && (alarm.state === "Watch" || alarm.state === "Over");
  const col = (key: string, label: string, hint: string) => ({ key, label, hint, type: "choice" as const, options: cols || [] });
  const SAFER = "A safer customer", RISKIER = "A riskier customer";
  return (
    <div className="mi-decide">
      <Labelled label={reference ? "Reference sample (CSV)" : "New scores (CSV)"} required hint="One row per customer, with a score. Add a column with 1 for those that turned out bad, such as a default or a fraud, and 0 for the rest, if you know it. Leave out names, phone numbers and ID numbers: they are not needed. Up to 20 MB.">
        {(id) => <input id={id} type="file" accept=".csv,.txt,text/csv" style={{ height: "auto" }} onChange={(e) => pick(e.target.files?.[0] || null)} />}
      </Labelled>
      <ErrorLine>{err}</ErrorLine>
      {!cols && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>{file && !err && <span className="mi-soft" role="status">Reading the headings…</span>}</div>}
      {cols && file && (
        <QuickForm submit={reference ? "Save as the reference" : "Run the check"} busyText="Checking…" onCancel={onCancel} start={{ score: kept("score", /score/i), outcome: kept("outcome", /bad|default|outcome|npa/i), product: kept("product"), ...(open && { id: kept("id", /(loan|account|application).*(id|no|number)|^id$/i), decision: kept("decision"), booked: kept("booked"), bad_on: kept("bad_on"), warned_on: kept("warned_on"), within: String(ref?.result.left?.within || 12) }), psiWatch: "0.1", psiOver: "0.25", giniDrop: "0.1" }}
          onSubmit={({ safer, within, ...b }) => odd.run(async (x) => onSaved(await modelsApi.addCheck(d.model.id, file, { ...b, ...x, ...(b.booked && { within }), ...(reference ? { reference: "true", higher_is_safer: String(safer === SAFER), ...(inputs.length && { inputs: JSON.stringify(inputs) }) } : {}) })))}
          fields={[
            { key: "score", label: "Column with the score", type: "choice", options: cols, required: true }, { key: "outcome", label: "Column with the outcome", type: "choice", options: cols, hint: "Leave it on Choose if there is none. Then only the shift is checked." }, { key: "product", label: "Column with the product", type: "choice", options: cols, hint: "Optional. Halvor then checks each product by itself, against its own part of the reference, so a good one cannot hide a bad one." }, NO_SCORE, BAD_MEANS,
            ...(open ? [
              col("id", "Column with the loan number", "Halvor counts a loan that is there twice once. It keeps no numbers."), col("decision", "Column with the decision", "Approved or refused. Nobody can fail to repay a loan that was never given, so refused people are left out of the outcomes."),
              col("booked", "Column with the day the loan was given", "Loans too young to go bad are left out of the outcomes, and the rest are shown by quarter."), { key: "within", label: "Bad within how many months", hint: "From 1 to 60. Used only with the day the loan was given." },
              col("bad_on", "Column with the day it went bad", "Empty for loans that did not."), col("warned_on", "Column with the day of the warning", "For early warning models: how long before it went bad the warning came."),
            ] : []),
            { key: "label", label: "Name of this sample", required: true, length: 120, hint: reference ? "For example: first quarter in use, 2024. Not the loans it was built on, if you have others." : "For example: October to December 2026" }, { key: "data_to", label: "Last date in the data", type: "date", required: true, max: d.today }, { key: "run_by", label: "Your name", required: true },
            ...(sad ? [{ key: "why", label: "Why another reference takes its place", type: "long" as const, required: true, wide: true, length: 1000, hint: `The last check against the reference in use was ${alarm!.state === "Over" ? "outside its limits" : "to watch"}. This reason is printed in the report.` }] : []),
            ...(reference ? [{ key: "safer", label: "A higher score means", type: "choice" as const, options: [SAFER, RISKIER], required: true }, { key: "cutoff", label: "Cut-off in use", hint: "If the score refuses or flags at one number, write it here. Halvor then watches how many fall on the risky side, and how many of the bad ones that finds." }, { key: "psiWatch", label: "Watch from this PSI", required: true }, { key: "psiOver", label: "PSI limit", required: true }, { key: "giniDrop", label: "Largest allowed fall in Gini", required: true, hint: "The starting limits are common practice in credit scoring. The RBI gives none, so use your own policy's." }] : []),
          ]}>
          {odd.ask}
          {reference && open && <fieldset className="mi-set-b" style={{ marginTop: 14 }}><legend>What goes into the score, up to 10 columns</legend>
            <div className="mi-ticks">{cols.map((c) => <label key={c}><input type="checkbox" checked={inputs.includes(c)} disabled={!inputs.includes(c) && inputs.length >= 10} onChange={(e) => setInputs(e.target.checked ? [...inputs, c] : inputs.filter((x) => x !== c))} /><span>{c}</span></label>)}</div>
            <p className="mi-hint" style={{ marginTop: 6 }}>Such as income or age of the business. Later checks then show when an input stops coming in or moves. Leave out names and numbers of people.</p></fieldset>}
          <button type="button" className="sp-link" style={{ marginTop: 14 }} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide the extra columns" : reference ? "Add dates, decisions and inputs" : "Add dates and decisions"}</button>
          {file.size > 5e6 && <p className="mi-soft" style={{ marginTop: 10 }}>This is a large file, so it can take a few seconds.</p>}
        </QuickForm>
      )}
      {reference && d.model.life.checks.some((c) => c.is_reference) && <p className="mi-soft" style={{ marginTop: 10 }}>New checks will use this reference. {count(d.model.life.checks.length, "older line")} stay{d.model.life.checks.length === 1 ? "s" : ""} as recorded.</p>}
    </div>
  );
}
