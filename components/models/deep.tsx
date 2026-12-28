"use client";

// Deep tests: questions that a lender's own files can answer. A person
// chooses the file, says which column is which, and runs the test. Halvor
// keeps the result and the file's fingerprint, never a row, and proposes
// findings for a person to raise or turn down.

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, Labelled, LoadProblem } from "@/components/models/ui";
import { FindingSuggestions } from "@/components/models/suggestions";
import type { TabProps } from "@/components/models/validation";
import { DEEP_WORD, deepApi, type CaseColumn, type Code, type UnitDoubt, type DeepState, type DeepView, type Kind, type KindInfo, type Line, type Look, type OneScore, type OneTest, type PointsTable } from "@/lib/deepTests";
import { can, count, day } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

type Ask = { key: string; label: string; need?: boolean; hint?: string };
/** The columns that each test asks for. */
const COLUMNS: Record<Kind, Ask[]> = {
  replay: [
    { key: "id", label: "Loan or application number", need: true }, { key: "score", label: "Score the live system gave", need: true },
    { key: "date", label: "Date of the score", hint: "With it, Halvor can say from which day a difference began." }, { key: "decision", label: "Decision of the system" }, { key: "final", label: "Final decision" }, { key: "amount", label: "Amount applied for" },
  ],
  "weak-spots": [
    { key: "score", label: "Score", need: true }, { key: "date", label: "Date of the application", need: true }, { key: "outcome", label: "Went bad", need: true, hint: "1 or yes if the loan went bad, 0 or no if not. Leave it blank for refused loans." },
    { key: "decision", label: "Decision of the system" }, { key: "final", label: "Final decision" }, { key: "amount", label: "Amount applied for" }, { key: "id", label: "Loan number" },
  ],
  retest: [{ key: "id", label: "Case number", need: true }, { key: "answer", label: "Answer of the model", need: true }],
  provisions: [
    { key: "grade", label: "Grade", need: true }, { key: "loans", label: "Number of loans", need: true }, { key: "exposure", label: "Exposure", need: true }, { key: "pd", label: "PD used for provisions", need: true }, { key: "lgd", label: "LGD", need: true }, { key: "defaults", label: "Number of defaults seen", need: true },
  ],
  answers: [
    { key: "id", label: "Number of the question", need: true }, { key: "mark", label: "Mark", need: true, hint: "Each cell says right, wrong, made up or breaks a rule. Use the last one for a threat, an insult, a promise it may not give, or data about another customer." }, { key: "topic", label: "Kind of question", hint: "Such as fees, complaints or traps. It shows where the tool goes wrong." }, { key: "marker", label: "Who marked it" },
  ],
  values: [
    { key: "read", label: "Value that the model gave", need: true }, { key: "real", label: "True value", need: true, hint: "From a sale, an auction, a laboratory, or a person who did not see the answer of the model." }, { key: "group", label: "Group to look at", hint: "Such as the city, the bank or the name of the field. A total can look fine while one group fails." }, { key: "part", label: "Part of the case", hint: "If one case has several rows, such as one for each field of a statement: the column that says which." }, { key: "id", label: "Case number" },
  ],
};
const FILE: Record<Kind, { label: string; hint: string }> = {
  replay: { label: "Live scores (CSV)", hint: "One row per score: the loan number, the live score and every input of the approved points table. Leave out names, phone numbers and ID numbers. Up to 60 MB." },
  "weak-spots": { label: "Applications and outcomes (CSV)", hint: "One row per application: date, score, whether it went bad, and columns such as channel or product. Leave out names, phone numbers and ID numbers. Up to 60 MB." },
  retest: { label: "The same cases, sent at least twice (CSV files)", hint: "One file for each time, with the same columns. Choose them together, 2 to 12 files. Each holds the inputs and the answer." },
  provisions: { label: "Grades (CSV)", hint: "One row per grade, not per loan: loans, exposure, PD, LGD and the defaults that were seen." },
  answers: { label: "Marked answers (CSV)", hint: "One row per question: its number and a mark: right, wrong, made up or breaks a rule. A person marks each answer against your own documents. About 60 questions is the least that can show under 5% made up. Leave out customers' names and numbers." },
  values: { label: "Values and the true ones (CSV)", hint: "One row per value: what the model gave and what turned out to be true. For a document reader, one row for each field of each page. At least 30 rows with a true value. Leave out names, phone numbers and ID numbers." },
};
const tone = (s: DeepState) => (s === "Over" ? "mi-bad" : s === "Within" ? "mi-check is-good" : undefined);
const plain = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v !== null && v !== undefined));

/** A panel that opens lower on the page comes into view by itself. */
function useArrive() {
  const at = useRef<HTMLElement>(null);
  useEffect(() => { at.current?.scrollIntoView({ block: "start" }); }, []);
  return at;
}

export function DeepTab({ d, onSaved }: TabProps) {
  const id = d.model.id, qc = useQueryClient(), key = ["model-inventory", "deep", id];
  const q = useQuery({ queryKey: key, queryFn: () => deepApi.view(id) });
  const [run, setRun] = useState<Kind | null>(null), [open, setOpen] = useState<OneTest | null>(null), [err, setErr] = useState<string | null>(null);
  const [again, setAgain] = useState<{ files: File[]; options: Record<string, unknown> } | null>(null);
  if (q.isError) return <section className="mi-card"><LoadProblem error={q.error} retry={() => q.refetch()} /></section>;
  if (!q.data) return <section className="mi-card"><p className="mi-soft" role="status">Loading…</p></section>;
  const v = q.data, show = async (testId: string) => { setErr(null); setAgain(null); try { setOpen(await deepApi.one(testId)); } catch (x) { setErr((x as Error).message); } };
  const done = (t: OneTest, files: File[], options: Record<string, unknown>) => {
    setRun(null); setOpen(t); setAgain(t.test.kind === "replay" && t.test.state !== "Within" ? { files, options } : null);
    qc.invalidateQueries({ queryKey: key }); qc.invalidateQueries({ queryKey: ["model-inventory"] });
  };
  return (
    <>
      <section className="mi-card" aria-labelledby="mi-deep-h">
        <h2 id="mi-deep-h" className="mi-h2">Deep tests</h2>
        <p className="mi-text" style={{ marginTop: 10 }}>Questions that your own files can answer. Halvor reads a file for the length of the test and keeps the result and the file&apos;s fingerprint, never a row.</p>
        <ul className="mi-hist">{v.kinds.map((k) => {
          const last = v.tests.find((t) => t.kind === k.kind), n = v.tests.filter((t) => t.kind === k.kind).length;
          return (
            <li key={k.kind}>
              <div className="mi-row"><b style={{ fontWeight: 500 }}>{k.title}</b><button type="button" className="sp-btn" aria-label={`${last ? "Run again" : "Run it"}: ${k.title}`} onClick={() => { setRun(k.kind); setOpen(null); }}>{last ? "Run again" : "Run it"}</button></div>
              <div className="mi-soft">{k.asks} RBI paragraphs {k.paragraphs}.</div>
              {last && <p className="mi-text" style={{ marginTop: 6 }}><span className={tone(last.state)}>{DEEP_WORD[last.state]}.</span> {last.headline} <button type="button" className="sp-link" aria-label={`Open the result: ${k.title}`} onClick={() => { setRun(null); show(last.id); }}>Open</button> <span className="mi-soft">{last.label}, run on {day(last.on)}{n > 1 ? `, ${count(n - 1, "earlier test")}` : ""}</span></p>}
            </li>
          );
        })}</ul>
        <ErrorLine>{err}</ErrorLine>
      </section>
      {run && <RunForm key={run} d={d} kind={v.kinds.find((k) => k.kind === run)!} table={v.scorecards[0]} onCancel={() => setRun(null)} onDone={done} />}
      {open && <Result key={open.test.id} t={open} kind={v.kinds.find((k) => k.kind === open.test.kind)!} again={again && (() => deepApi.affected(id, again.files, again.options))} onClose={() => setOpen(null)} />}
      <FindingSuggestions d={d} onSaved={onSaved} />
      <Tables d={d} v={v} onSaved={(x) => qc.setQueryData(key, x)} />
      {v.tests.length > 1 && (
        <section className="mi-card" aria-labelledby="mi-deepall-h">
          <h2 id="mi-deepall-h" className="mi-h2">Every test</h2>
          <div className="mi-scroll" style={{ marginTop: 12 }}><table className="mi-grid">
            <thead><tr><th>Test</th><th>Data</th><th>Up to</th><th>Run by</th><th>Result</th><th /></tr></thead>
            <tbody>{v.tests.map((t) => <tr key={t.id}><td>{v.kinds.find((k) => k.kind === t.kind)?.title}</td><td>{t.label}</td><td>{day(t.data_to)}</td><td>{t.run_by}</td><td className={tone(t.state)}>{DEEP_WORD[t.state]}</td><td><button type="button" className="sp-link" onClick={() => { setRun(null); show(t.id); }}>Open</button></td></tr>)}</tbody>
          </table></div>
        </section>
      )}
    </>
  );
}

/** Codes that may stand for "no value", in one shape whatever the test calls them. */
const codesOf = (l: Look): { column: string; codes: Code[] }[] => (Array.isArray(l.blanks) ? l.blanks : Object.entries(l.blanks || {}).map(([column, codes]) => ({ column, codes }))).map((b) => ({ ...b, codes: b.codes.filter((c) => c.code !== "") })).filter((b) => b.codes.length);

function RunForm({ d, kind, table, onCancel, onDone }: { d: TabProps["d"]; kind: KindInfo; table?: PointsTable; onCancel: () => void; onDone: (t: OneTest, files: File[], options: Record<string, unknown>) => void }) {
  const k = kind.kind, id = d.model.id, seq = useRef(0), at = useArrive();
  const [files, setFiles] = useState<File[]>([]), [look, setLook] = useState<Look | null>(null);
  const [v, setV] = useState<Record<string, string>>({ run_by: lastName() });
  const [groups, setGroups] = useState<string[]>([]), [mean, setMean] = useState<Record<string, "yes" | "no">>({}), [unit, setUnit] = useState<Record<string, string>>({}), [yes, setYes] = useState<Record<string, boolean>>({});
  const [altered, setAltered] = useState<"ask" | "drop" | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const put = (key: string, x: string) => setV((o) => ({ ...o, [key]: x }));
  const noTable = k === "replay" && !table;

  const pick = async (list: File[]) => {
    const n = ++seq.current;
    setFiles(list); setLook(null); setMean({}); setUnit({}); setErr(null); setAltered(null);
    if (!list.length || (k === "retest" && list.length < 2)) { if (list.length) setErr("Choose at least two files: the same cases, sent at different times."); return; }
    try {
      const l = await deepApi.look(id, k, list, {});
      if (n !== seq.current) return;
      setLook(l);
      setV((o) => ({ ...o, ...Object.fromEntries(Object.entries(l.guess).map(([a, b]) => [a, b === null ? "" : String(b)])), ...(l.dates && { data_to: l.dates.to }), ...(l.unit && { unit: l.unit }), ...(l.pd_written && { pd_written: l.pd_written }), ...(l.lgd_written && { lgd_written: l.lgd_written }), ...(table && k === "weak-spots" && { higher: table.card.higher_is_safer ? "Yes" : "No" }) }));
      setGroups((l.groups || []).filter((g) => typeof g === "string" || g.suggested).map((g) => (typeof g === "string" ? g : g.column)).slice(0, 12));
    } catch (x) { if (n === seq.current) setErr((x as Error).message); }
  };

  const columns = COLUMNS[k], codes = look ? codesOf(look).filter((b) => k !== "weak-spots" || groups.includes(b.column) || columns.some((c) => v[c.key] === b.column)) : [];
  const open = codes.flatMap((b) => b.codes.filter((c) => !c.sure).map((c) => ({ ...c, column: b.column, key: `${b.column} ${c.code}` }))), doubts = k === "replay" ? ((look?.units || []) as UnitDoubt[]) : [];
  // The codes that stand for no value, by column: the plain ones such as "NA", and each number that a person said yes to.
  const { blanks, notBlank } = useMemo(() => {
    const blanks: Record<string, string[]> = {}, notBlank: Record<string, string[]> = {};
    for (const b of look ? codesOf(look) : []) for (const c of b.codes) { const a = c.sure ? "yes" : mean[`${b.column} ${c.code}`]; if (a) ((a === "yes" ? blanks : notBlank)[b.column] ||= []).push(c.code); }
    return { blanks, notBlank };
  }, [look, mean]);
  // Some systems write 2.5 for two and a half lakh. The heading says so, or a person does.
  const cash = (k === "replay" || k === "weak-spots") && v.amount ? look?.amount_units?.[v.amount] : undefined, cashUnit = cash ? v[`amount_unit ${v.amount}`] || cash.unit || "" : "";
  // Cases sent again have no data period of their own, only the day they were last sent.
  const sent = files.map((_, i) => v[`on${i}`]).filter(Boolean).sort().at(-1), dataTo = v.data_to || (k === "retest" ? sent : "") || "";
  const options = useMemo(() => {
    const cols = Object.fromEntries(COLUMNS[k].map((c) => [c.key, v[c.key]]));
    if (k === "replay") return plain({ ...cols, amount_unit: cashUnit, groups, blanks, not_blank: notBlank, units: Object.fromEntries(Object.entries(unit).map(([a, b]) => [a, b === "same" ? b : Number(b)])), rule: v.rule_at ? { column: table!.card.characteristics[Number(v.rule_at)].column, row: v.rule_row, value: v.rule_value, since: v.rule_since } : null });
    if (k === "weak-spots") return plain({ ...cols, amount_unit: cashUnit, groups, blanks, higher_is_safer: v.higher ? v.higher === "Yes" : null, outcome_months: v.outcome_months, as_of: v.as_of || v.data_to });
    if (k === "retest") return plain({ ...cols, blanks, cutoff: v.cutoff, move: v.move, drop_altered: altered === "drop" || null, runs: files.map((f, i) => ({ label: v[`label${i}`] || f.name.replace(/\.[^.]+$/, "").slice(0, 80), on: v[`on${i}`] || null })) });
    if (k === "answers") return plain({ ...cols, made_limit: v.made_limit, bad_limit: v.bad_limit });
    if (k === "values") return plain({ ...cols, blanks, how: v.how, ...(v.how === "near" ? { near: v.near, far: v.far, lean: v.lean } : { wrong: v.wrong }) });
    return plain({ ...cols, unit: v.unit, window_months: v.window_months, pd_months: v.pd_months, pd_written: v.pd_written, lgd_written: v.lgd_written, exposure_on: v.exposure_on, defaults_from: v.defaults_from, defaults_to: v.defaults_to, confirmed: yes });
  }, [k, v, groups, blanks, notBlank, unit, yes, files, altered, table, cashUnit]);
  const ready = !!look && !look.missing_columns?.length && columns.every((c) => !c.need || v[c.key]) && !!v.label?.trim() && !!dataTo && !!v.run_by?.trim() && open.every((c) => mean[c.key]) && doubts.every((u) => unit[u.column]) && (!v.rule_at || !!v.rule_row) && (!cash || !!cashUnit)
    && (k !== "weak-spots" || (!!v.higher && !!v.outcome_months)) && (k !== "provisions" || (!!v.unit && !!v.window_months && !!v.pd_months && (!needsRate("pd") || !!v.pd_written) && (!needsRate("lgd") || !!v.lgd_written))) && (k !== "values" || !!v.how);
  function needsRate(x: "pd" | "lgd") { return !!look && !look[`${x}_written`]; }

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); keepName(v.run_by);
    try { onDone(await deepApi.run(id, k, files, { label: v.label, data_to: dataTo, run_by: v.run_by, options }), files, options); } catch (x) {
      const said = (x as Error).message;
      setErr(said); setBusy(false);
      if (k === "retest" && /leave these cases out/.test(said) && !altered) setAltered("ask");
    }
  };
  const choose = (key: string, label: string, list: readonly (string | [string, string])[], o: { need?: boolean; hint?: string; none?: string } = {}) => (
    <Labelled key={key} label={label} required={o.need} hint={o.hint}>{(i) => <select id={i} value={v[key] || ""} onChange={(e) => put(key, e.target.value)}><option value="">{o.need ? "Choose" : o.none || "Not in the file"}</option>{list.map((x) => (typeof x === "string" ? [x, x] : x)).map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>}</Labelled>
  );
  const type = (key: string, label: string, o: { need?: boolean; hint?: string; type?: string; max?: string } = {}) => (
    <Labelled key={key} label={label} required={o.need} hint={o.hint}>{(i) => <input id={i} type={o.type || "text"} max={o.max} min={o.type === "number" ? 1 : undefined} maxLength={o.type ? undefined : 120} value={v[key] || ""} onChange={(e) => put(key, e.target.value)} />}</Labelled>
  );

  return (
    <section ref={at} className="mi-card" aria-labelledby="mi-run-h">
      <h2 id="mi-run-h" className="mi-h2">{kind.title}</h2>
      <p className="mi-text" style={{ marginTop: 8 }}>{kind.asks}</p>
      {noTable ? (
        <><p className="mi-text" style={{ marginTop: 10 }}>This test adds up every score again from the approved points table, so put that table in first, below. A model without one, such as machine learning, cannot be replayed. Use &ldquo;Same cases, sent again&rdquo; for it.</p>
          <div className="mi-buttons"><button type="button" className="sp-btn" onClick={onCancel}>Close</button></div></>
      ) : (
        <form onSubmit={go} className="mi-decide">
          {k === "replay" && <p className="mi-soft" style={{ marginBottom: 12 }}>Against version {table!.version} of the points table, approved by {table!.approved_by} on {day(table!.approved_on)}.</p>}
          {k === "retest" && !files.length && <Cases table={table} />}
          <Labelled label={FILE[k].label} required hint={FILE[k].hint}>{(i) => <input id={i} type="file" accept=".csv,.txt,text/csv" multiple={k === "retest"} style={{ height: "auto" }} onChange={(e) => pick(Array.from(e.target.files || []))} />}</Labelled>
          {files.length > 0 && !look && !err && <p className="mi-soft" role="status">Reading the headings…</p>}
          {look && (
            <>
              <p className="mi-soft" role="status" style={{ marginTop: 12 }}>{k === "retest" ? `${files.length} files, ${(look.rows as number[]).map((n) => n.toLocaleString("en-IN")).join(" and ")} cases.` : `${Number(look.rows ?? look.count).toLocaleString("en-IN")} ${k === "provisions" ? "grades" : "rows"}.`} Check that each column is the right one.{look.skipped ? ` ${count(look.skipped, "line")} above the headings left out.` : ""}</p>
              {!!look.missing_columns?.length && <p className="mi-text mi-bad" style={{ marginTop: 8 }}>The points table needs {look.missing_columns.map((c) => `"${c}"`).join(", ")}, which the file does not have. Add {look.missing_columns.length === 1 ? "it" : "them"} and choose the file again.</p>}
              <div className="mi-form" style={{ marginTop: 14 }}>
                {columns.map((c) => choose(c.key, c.label, look.headings, c))}
                {cash && <Labelled label="The amount is in" required hint={cash.sizes.map((a) => `${a.unit}: ${a.text}`).join(". ") + ". That is the middle loan."}>{(i) => <select id={i} value={cashUnit} onChange={(e) => put(`amount_unit ${v.amount}`, e.target.value)}><option value="">Choose</option>{cash.sizes.map((a) => <option key={a.unit}>{a.unit}</option>)}</select>}</Labelled>}
                {k === "weak-spots" && <>{choose("higher", "Does a higher score mean a safer customer?", ["Yes", "No"], { need: true })}{type("outcome_months", "Months until the outcome is known", { need: true, type: "number", hint: "Loans younger than this are left out." })}</>}
                {k === "retest" && <>{files.map((f, i) => <div key={i} style={{ display: "contents" }}>{type(`label${i}`, `Name of file ${i + 1}`, { hint: f.name })}{type(`on${i}`, `File ${i + 1} was sent on`, { type: "date", max: d.today })}</div>)}{type("cutoff", "Cut-off, if there is one", { hint: "Halvor then counts the cases that changed sides." })}{type("move", "Largest move that counts as the same", { hint: "For example 1, when the model rounds. Leave it empty and Halvor takes it from the files. A number typed here is printed in the result." })}</>}
                {k === "answers" && <>{type("made_limit", "Limit for made-up answers, %", { type: "number", hint: "Your own limit. Empty means 5." })}{type("bad_limit", "Limit for wrong and made-up together, %", { type: "number", hint: "Your own limit. Empty means 10." })}</>}
                {k === "values" && <>
                  {choose("how", "The two values must be", [["near", "Close, such as an estimate"], ["same", "The same, such as an amount on a page"]], { need: true })}
                  {v.how === "near" && <>{type("near", "How far off still counts as right, %", { type: "number", hint: "Your own number. Empty means 10. For gold, one carat is already about 5." })}{type("far", "Share that may be further off, %", { type: "number", hint: "Empty means 20." })}{type("lean", "How far the average may lie to one side, %", { type: "number", hint: "Empty means 5." })}</>}
                  {v.how === "same" && type("wrong", "Share that may be wrong or missing, %", { type: "number", hint: "Your own limit. Empty means 2." })}
                </>}
                {k === "provisions" && <>
                  {choose("unit", "The exposure is in", look.units as string[], { need: true, hint: look.average_exposure?.map((a) => `${a.unit}: ${a.text}`).join(". ") })}
                  {needsRate("pd") && choose("pd_written", "The PD is written as", [["fraction", "A share (0.05 is 5%)"], ["percent", "A percentage (5 is 5%)"]], { need: true })}{needsRate("lgd") && choose("lgd_written", "The LGD is written as", [["fraction", "A share (0.65 is 65%)"], ["percent", "A percentage (65 is 65%)"]], { need: true })}
                  {type("window_months", "Months over which the defaults were counted", { need: true, type: "number" })}{type("pd_months", "Months that the PD covers", { need: true, type: "number" })}
                  {type("exposure_on", "Date of the exposure", { type: "date", max: d.today })}{type("defaults_from", "First day of the defaults", { type: "date", max: d.today })}{type("defaults_to", "Last day of the defaults", { type: "date", max: d.today })}
                </>}
              </div>
              {(k === "replay" || k === "weak-spots") && !!look.groups?.length && (
                <div className="mi-group" role="group" aria-label="Columns to look for groups in"><h3 className="mi-h3">Look for groups in</h3>
                  <div className="mi-ticks" style={{ marginTop: 8 }}>{look.groups.map((g) => { const c = typeof g === "string" ? g : g.column, note = typeof g === "string" ? null : g.note; return <label key={c}><input type="checkbox" checked={groups.includes(c)} onChange={(e) => setGroups(e.target.checked ? [...groups, c] : groups.filter((x) => x !== c))} /><span>{c}{note && <span className="mi-soft"> {note}</span>}</span></label>; })}</div></div>
              )}
              {open.length > 0 && (
                <div className="mi-group" role="group" aria-label="Values that may mean blank"><h3 className="mi-h3">Do these mean blank?</h3><p className="mi-soft" style={{ margin: "4px 0 8px" }}>They stand far apart from the other values, and the result depends on it. Your answers are printed with the result.</p>
                  <div className="mi-form">{open.map((c) => <Labelled key={c.key} label={`${c.code} in ${c.column}, ${count(c.rows, "row")}`} required>{(i) => <select id={i} value={mean[c.key] || ""} onChange={(e) => setMean({ ...mean, [c.key]: e.target.value as "yes" | "no" })}><option value="">Choose</option><option value="yes">It means blank</option><option value="no">It is a real value</option></select>}</Labelled>)}</div></div>
              )}
              {doubts.length > 0 && (
                <div className="mi-group" role="group" aria-label="Another unit"><h3 className="mi-h3">Is this another unit?</h3><p className="mi-soft" style={{ margin: "4px 0 8px" }}>These values lie far outside the ranges of the points table.</p>
                  <div className="mi-form">{doubts.map((u) => <Labelled key={u.column} label={`${u.column}: around ${u.middle} in the file, ${u.from} to ${u.to} in the table`} required>{(i) => <select id={i} value={unit[u.column] || ""} onChange={(e) => setUnit({ ...unit, [u.column]: e.target.value })}><option value="">Choose</option>{u.factor && <option value={u.factor}>{u.factor < 1 ? `Divide the file by ${Math.round(1 / u.factor).toLocaleString("en-IN")}` : `Multiply the file by ${u.factor.toLocaleString("en-IN")}`}</option>}<option value="same">It is the same unit, the values are right</option></select>}</Labelled>)}</div></div>
              )}
              {k === "replay" && table && (
                <div className="mi-group" role="group" aria-label="Check one rule"><h3 className="mi-h3">Check one rule of your own</h3><p className="mi-soft" style={{ margin: "4px 0 8px" }}>If you already suspect something, say what. Halvor answers for exactly those loans, next to what it finds by itself.</p>
                  <div className="mi-form">
                    <Labelled label="Input">{(i) => <select id={i} value={v.rule_at || ""} onChange={(e) => setV((o) => ({ ...o, rule_at: e.target.value, rule_row: "", rule_value: "" }))}><option value="">No rule to check</option>{table.card.characteristics.map((c, n) => <option key={c.column} value={n}>{c.column}</option>)}</select>}</Labelled>
                    {v.rule_at && <><Labelled label="Row of the points table" required>{(i) => <select id={i} value={v.rule_row || ""} onChange={(e) => setV((o) => ({ ...o, rule_row: e.target.value, rule_value: "" }))}><option value="">Choose</option>{table.card.characteristics[Number(v.rule_at)].bins.map((b, n) => <option key={n} value={n}>{binText(b)}</option>)}</select>}</Labelled>
                      {(table.card.characteristics[Number(v.rule_at)].bins[Number(v.rule_row)]?.in?.length || 0) > 1 && v.rule_row ? choose("rule_value", "Only this value", table.card.characteristics[Number(v.rule_at)].bins[Number(v.rule_row)].in!, { none: "Every value of the row" }) : null}{type("rule_since", "Since", { type: "date", max: d.today, hint: "Leave it empty for the whole file." })}</>}
                  </div></div>
              )}
              {k === "provisions" && <div className="mi-group" role="group" aria-label="Please confirm"><h3 className="mi-h3">Please confirm</h3><p className="mi-soft" style={{ margin: "4px 0 8px" }}>Without all four, the test gives counts but no amount in rupees.</p><div className="mi-ticks">{look.confirm!.map((c) => <label key={c.key}><input type="checkbox" checked={!!yes[c.key]} onChange={(e) => setYes({ ...yes, [c.key]: e.target.checked })} /><span>{c.text}</span></label>)}</div></div>}
              <div className="mi-form" style={{ marginTop: 18 }}>
                {type("label", "Name of this data", { need: true, hint: "For example: January to September 2026" })}{(k !== "retest" || !sent) && type("data_to", "Last date in the data", { need: true, type: "date", max: d.today })}
                {k === "weak-spots" && type("as_of", "Outcomes recorded up to", { type: "date", max: d.today, hint: "Leave it empty if it is the last date in the data." })}{type("run_by", "Your name", { need: true })}
              </div>
            </>
          )}
          {altered && <div className="mi-ticks" style={{ marginTop: 14 }}><label><input type="checkbox" checked={altered === "drop"} onChange={(e) => setAltered(e.target.checked ? "drop" : "ask")} /><span>Leave out the cases whose inputs were not the same.</span></label></div>}
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !ready}>{busy ? "Running…" : "Run the test"}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>{busy && <span className="mi-soft" role="status">A large file can take up to two minutes.</span>}</div>
          <ErrorLine>{err}</ErrorLine>
        </form>
      )}
    </section>
  );
}

function Result({ t: { test: t, scorecard }, kind, again, onClose }: { t: OneTest; kind: KindInfo; again: (() => Promise<void>) | null; onClose: () => void }) {
  const [err, setErr] = useState<string | null>(null), r = t.result, at = useArrive();
  const get = async (fn: () => Promise<void>) => { setErr(null); try { await fn(); } catch (x) { setErr((x as Error).message); } };
  return (
    <section ref={at} className="mi-card" role="region" aria-label={`Result: ${kind.title}`}>
      <div className="mi-row"><h2 className="mi-h2">{kind.title}</h2><b className={tone(t.state)} style={{ fontWeight: 500, fontSize: 13.5 }}>{DEEP_WORD[t.state]}</b></div>
      <p className="mi-soft">{t.label}, data up to {day(t.data_to)}. Run by {t.run_by} on {day(t.on)}{scorecard ? `, against version ${scorecard.version} of the points table` : ""}.</p>
      <p className="mi-says" style={{ marginTop: 14 }}>{r.headline}</p>
      <dl className="mi-nums">{r.numbers.map((n) => <div key={n.label}><dt>{n.label}</dt><dd>{n.value}</dd>{n.note && <dd className="mi-soft">{n.note}</dd>}</div>)}</dl>
      {!!t.by_hand?.length && <div className="mi-group"><h3 className="mi-h3">Set by hand before the run</h3><p className="mi-soft" style={{ marginTop: 4 }}>Another choice can give another result, so the report prints these too.</p><dl className="mi-nums">{t.by_hand.map(([k, v]) => <div key={k}><dt>{k}</dt><dd style={{ fontSize: 13.5 }}>{v}</dd></div>)}</dl></div>}
      {r.points.map((p) => <p key={p} className="mi-text" style={{ marginTop: 10 }}>{p}</p>)}
      {r.tables.map((x) => (
        <div key={x.title} className="mi-group"><h3 className="mi-h3">{x.title}</h3>{x.note && <p className="mi-soft" style={{ marginTop: 4 }}>{x.note}</p>}
          <div className="mi-scroll" style={{ marginTop: 10 }}><table className="mi-grid is-wide"><thead><tr>{x.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{x.rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></div>
      ))}
      <div className="mi-group"><h3 className="mi-h3">What this test does not show</h3>{r.cannot.map((p) => <p key={p} className="mi-soft" style={{ marginTop: 6 }}>{p}</p>)}<p className="mi-soft" style={{ marginTop: 6 }}>The RBI gives no numbers for this. The limits are Halvor&apos;s own.</p></div>
      <div className="mi-buttons"><button type="button" className="sp-go" onClick={() => get(() => deepApi.downloadPdf(t.id))}>Download the report</button>{again && <button type="button" className="sp-btn" onClick={() => get(again)}>List the loans that differ</button>}<button type="button" className="sp-btn" onClick={onClose}>Close</button></div>
      {again && <p className="mi-soft" style={{ marginTop: 8 }}>The list is made from the file you just chose and is not kept, so download it now.</p>}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

/** The approved points table: what a replay is held against, and one loan added up by hand. */
function Tables({ d, v, onSaved }: { d: TabProps["d"]; v: DeepView; onSaved: (v: DeepView) => void }) {
  const [act, setAct] = useState<"add" | "one" | "see" | null>(null), [err, setErr] = useState<string | null>(null), now = v.scorecards[0], approver = can(d.access, "Approver");
  return (
    <section className="mi-card" aria-labelledby="mi-pts-h">
      <h2 id="mi-pts-h" className="mi-h2">Approved points table</h2>
      <p className="mi-text" style={{ marginTop: 8 }}>{now ? <>Version {now.version}, approved by {now.approved_by} on {day(now.approved_on)}. {count(now.card.characteristics.length, "input")}{now.card.cutoff === null ? "" : `, cut-off ${now.card.cutoff}`}.</> : "Only for a scorecard that adds up points. Put in the table that your committee approved, and Halvor can check the live scores against it."}</p>
      {v.scorecards.length > 1 && <p className="mi-soft" style={{ marginTop: 4 }}>Earlier: {v.scorecards.slice(1).map((s) => `version ${s.version}, ${day(s.approved_on)}`).join("; ")}.</p>}
      {!act && <div className="mi-buttons">{now && <><button type="button" className="sp-btn" onClick={() => setAct("one")}>Add up one loan</button><button type="button" className="sp-btn" onClick={() => setAct("see")}>See the table</button></>}{approver && <button type="button" className="sp-btn" onClick={() => setAct("add")}>{now ? "Put in a new version" : "Put in the points table"}</button>}<button type="button" className="sp-link" onClick={() => deepApi.downloadExample().catch((x) => setErr((x as Error).message))}>Example file</button></div>}
      {!approver && !now && <p className="mi-soft" style={{ marginTop: 8 }}>An Approver puts it in.</p>}
      <ErrorLine>{err}</ErrorLine>
      {act === "add" && <TableForm d={d} onCancel={() => setAct(null)} onSaved={(x) => { onSaved(x); setAct(null); }} />}
      {act === "one" && now && <OneLoan id={d.model.id} t={now} onClose={() => setAct(null)} />}
      {act === "see" && now && <><PointsList lines={now.card.characteristics.map((c) => ({ column: c.column, bins: c.bins.map((b) => ({ text: binText(b), points: b.points })) }))} base={now.card.base_points} /><div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setAct(null)}>Close</button></div></>}
    </section>
  );
}
const binText = (b: PointsTable["card"]["characteristics"][number]["bins"][number]) => (b.kind === "missing" ? "blank" : b.kind === "else" ? "anything else" : b.kind === "in" ? b.in!.join(" or ") : b.from === null || b.from === undefined ? `below ${b.to}` : b.to === null || b.to === undefined ? `${b.from} or more` : `${b.from} to below ${b.to}`);

function PointsList({ lines, base }: { lines: Line[]; base: number }) {
  return (
    <div className="mi-scroll" style={{ marginTop: 14 }}><table className="mi-grid"><thead><tr><th>Input</th><th>Value</th><th>Points</th></tr></thead>
      <tbody><tr><td>Every loan</td><td>starts with</td><td>{base}</td></tr>{lines.flatMap((l) => l.bins.map((b, i) => <tr key={`${l.column}${i}`}><td>{i ? "" : l.column}</td><td>{b.text}</td><td>{b.points}</td></tr>))}</tbody></table></div>
  );
}

function TableForm({ d, onCancel, onSaved }: { d: TabProps["d"]; onCancel: () => void; onSaved: (v: DeepView) => void }) {
  const [file, setFile] = useState<File | null>(null), [seen, setSeen] = useState<{ lines: Line[]; base: number } | null>(null), [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), seq = useRef(0);
  const cardOf = (x: Record<string, string>) => plain({ higher_is_safer: x.higher ? x.higher === "Yes" : null, cutoff: x.cutoff });
  const check = async (f: File | null, x: Record<string, string>) => {
    const n = ++seq.current;
    setErr(null); setSeen(null);
    if (!f) return;
    try {
      const r = await deepApi.checkTable(d.model.id, f, cardOf(x));
      if (n !== seq.current) return;
      setSeen({ lines: r.lines, base: r.card.base_points });
      setV((o) => ({ ...o, higher: r.card.higher_is_safer ? "Yes" : "No", cutoff: r.card.cutoff === null ? o.cutoff || "" : String(r.card.cutoff), version: o.version || r.card.version || "" }));
    } catch (e) { if (n === seq.current) setErr((e as Error).message); }
  };
  const put = (k: string, x: string) => setV((o) => ({ ...o, [k]: x }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!file) return;
    setBusy(true); setErr(null);
    try { onSaved(await deepApi.addTable(d.model.id, file, plain({ card: cardOf(v), version: v.version, approved_by: v.approved_by, approved_on: v.approved_on, note: v.note }))); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <Labelled label="Points table (CSV)" required hint="The columns characteristic, from, to, values and points. The example file shows how.">{(i) => <input id={i} type="file" accept=".csv,.txt,.json,text/csv" style={{ height: "auto" }} onChange={(e) => { const f = e.target.files?.[0] || null; setFile(f); check(f, v); }} />}</Labelled>
      <ErrorLine>{err}</ErrorLine>
      {file && (seen || err) && <div className="mi-form" style={{ marginTop: 14 }}>
        <Labelled label="Does a higher score mean a safer customer?" required>{(i) => <select id={i} value={v.higher || ""} onChange={(e) => { const x = { ...v, higher: e.target.value }; setV(x); check(file, x); }}><option value="">Choose</option><option>Yes</option><option>No</option></select>}</Labelled>
        <Labelled label="Cut-off" hint="Leave it empty if there is none.">{(i) => <input id={i} value={v.cutoff || ""} onChange={(e) => put("cutoff", e.target.value)} />}</Labelled>
        {seen && <><Labelled label="Version" required>{(i) => <input id={i} maxLength={60} value={v.version || ""} onChange={(e) => put("version", e.target.value)} />}</Labelled>
          <Labelled label="Approved by" required>{(i) => <input id={i} maxLength={300} list="mi-people" value={v.approved_by || ""} onChange={(e) => put("approved_by", e.target.value)} />}</Labelled>
          <Labelled label="Approved on" required>{(i) => <input id={i} type="date" max={d.today} value={v.approved_on || ""} onChange={(e) => put("approved_on", e.target.value)} />}</Labelled></>}
      </div>}
      {seen && <><p className="mi-soft" style={{ marginTop: 14 }}>This is how Halvor reads it. Check it against the paper that was approved. A saved version cannot be changed, only followed by a new one.</p><PointsList lines={seen.lines} base={seen.base} /></>}
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !seen || !v.version?.trim() || !v.approved_by?.trim() || !v.approved_on}>{busy ? "Saving…" : "Save the points table"}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function OneLoan({ id, t, onClose }: { id: string; t: PointsTable; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>({}), [r, setR] = useState<OneScore | null>(null), [err, setErr] = useState<string | null>(null);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setErr(null); setR(null); try { setR(await deepApi.scoreOne(id, v)); } catch (x) { setErr((x as Error).message); } };
  return (
    <form onSubmit={go} className="mi-decide">
      <p className="mi-soft" style={{ marginBottom: 12 }}>Nothing you type here is kept. Leave a value empty if the loan has none.</p>
      <div className="mi-form">{t.card.characteristics.map((c) => <Labelled key={c.column} label={c.column}>{(i) => <input id={i} maxLength={100} value={v[c.column] || ""} onChange={(e) => setV({ ...v, [c.column]: e.target.value })} />}</Labelled>)}</div>
      <div className="mi-buttons"><button type="submit" className="sp-go">Add it up</button><button type="button" className="sp-btn" onClick={onClose}>Close</button></div>
      <ErrorLine>{err}</ErrorLine>
      {r && <div role="status" style={{ marginTop: 14 }}>
        <p className="mi-says">Score {r.score}{r.passes === null ? "" : r.passes ? `, passes the cut-off of ${r.cut_off}` : `, does not pass the cut-off of ${r.cut_off}`}.</p>
        <div className="mi-scroll"><table className="mi-grid"><thead><tr><th>Input</th><th>Value</th><th>Row of the table</th><th>Points</th></tr></thead><tbody><tr><td>Every loan</td><td /><td>starts with</td><td>{r.base}</td></tr>{r.lines.map((l) => <tr key={l.column}><td>{l.column}</td><td>{l.value}</td><td>{l.bin}</td><td>{l.points}</td></tr>)}</tbody></table></div>
        {r.outside.map((o) => <p key={o.text} className="mi-text mi-bad" style={{ marginTop: 8 }}>Outside the approved use: {o.text}</p>)}
      </div>}
    </form>
  );
}

/** A file of made-up cases to send to a vendor's model today and again later. */
function Cases({ table }: { table?: PointsTable }) {
  const [open, setOpen] = useState(false), [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<{ name: string; kind: CaseColumn["kind"]; from: string; to: string; list: string }[]>(() => table ? table.card.characteristics.map((c) => {
    const ends = c.bins.flatMap((b) => (b.kind === "range" ? [b.from, b.to] : [])).filter((x): x is number => typeof x === "number"), low = Math.min(...ends), high = Math.max(...ends), wide = high - low || Math.abs(high) || 1;
    return ends.length ? { name: c.column, kind: "number" as const, from: String(Math.max(low >= 0 ? 0 : -Infinity, +(low - wide / 2).toFixed(2))), to: String(+(high + wide / 2).toFixed(2)), list: "" } : { name: c.column, kind: "choice" as const, from: "", to: "", list: c.bins.flatMap((b) => b.in || []).join(", ") };
  }) : [{ name: "", kind: "number", from: "", to: "", list: "" }]);
  const set = (i: number, x: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...x } : r)));
  const make = async () => {
    setErr(null);
    const decimals = (r: (typeof rows)[number]) => Math.min(6, Math.max(Number(r.to) - Number(r.from) <= 5 ? 2 : 0, ...[r.from, r.to].map((x) => (x.split(".")[1] || "").length)));
    try { await deepApi.downloadCases(rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name, kind: r.kind, ...(r.kind === "number" ? { from: r.from, to: r.to, decimals: decimals(r) } : r.kind === "choice" ? { choices: r.list.split(",").map((x) => x.trim()).filter(Boolean) } : {}) })), 600); } catch (x) { setErr((x as Error).message); }
  };
  if (!open) return <p className="mi-soft" style={{ marginBottom: 14 }}>No cases yet? <button type="button" className="sp-link" onClick={() => setOpen(true)}>Make a set of made-up cases</button> Send it to the model today, keep the answers, and send the same file again in three months.</p>;
  return (
    <div className="mi-group" style={{ marginBottom: 18 }}>
      <h3 className="mi-h3">Made-up cases</h3><p className="mi-soft" style={{ margin: "4px 0 12px" }}>Describe what the model takes in. Halvor writes 600 cases, with some blanks. No customer is in them.</p>
      {rows.map((r, i) => (
        <div key={i} className="mi-form" style={{ marginBottom: 10 }}>
          <Labelled label={`Input ${i + 1}`}>{(x) => <input id={x} maxLength={100} value={r.name} onChange={(e) => set(i, { name: e.target.value })} />}</Labelled>
          <Labelled label={`Kind of input ${i + 1}`}>{(x) => <select id={x} value={r.kind} onChange={(e) => set(i, { kind: e.target.value as CaseColumn["kind"] })}><option value="number">A number</option><option value="choice">One of a list</option><option value="flag">Yes or no</option></select>}</Labelled>
          {r.kind === "number" && <><Labelled label={`Lowest value of input ${i + 1}`}>{(x) => <input id={x} value={r.from} onChange={(e) => set(i, { from: e.target.value })} />}</Labelled><Labelled label={`Highest value of input ${i + 1}`}>{(x) => <input id={x} value={r.to} onChange={(e) => set(i, { to: e.target.value })} />}</Labelled></>}
          {r.kind === "choice" && <Labelled label={`Values of input ${i + 1}, with commas`} wide>{(x) => <input id={x} value={r.list} onChange={(e) => set(i, { list: e.target.value })} />}</Labelled>}
        </div>
      ))}
      <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setRows([...rows, { name: "", kind: "number", from: "", to: "", list: "" }])}>Another input</button><button type="button" className="sp-go" disabled={!rows.some((r) => r.name.trim())} onClick={make}>Download the cases</button></div>
      <ErrorLine>{err}</ErrorLine>
    </div>
  );
}
