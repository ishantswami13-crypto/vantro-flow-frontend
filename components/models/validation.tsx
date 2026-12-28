"use client";

// Validations and findings of one model. A finished validation is a record and
// cannot be edited; only when it was reported is added later. Findings stay
// open until a named person says how they were fixed, or why the risk is taken.

import { useState } from "react";
import Link from "next/link";
import { ProofFiles } from "@/components/models/proof";
import { QuickForm, YesNo, type QuickField } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { DEEP_WORD } from "@/lib/deepTests";
import { checkWord, FAIR_WORD, OVERRIDE_WORD, SECOND_WORD, can, count, day, modelsApi, plusMonths, type Changed, type Detail, type Finding, type RunKind, type Validation } from "@/lib/modelInventory";

export type TabProps = { d: Detail; onSaved: (r: Changed) => void };
type Draft = { title: string; severity: string; owner: string; due_on: string };
const NEW: Draft = { title: "", severity: "Medium", owner: "", due_on: "" };

export function ValidationTab({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false);
  const { validations, findings } = d.model.life;
  return (
    <>
      <section className="mi-card" aria-labelledby="mi-val-h">
        <div className="mi-row"><h2 id="mi-val-h" className="mi-h2">Validations</h2>{!adding && <button type="button" className="sp-go" onClick={() => setAdding(true)}>Record a validation</button>}</div>
        {adding && <ValidationForm d={d} onSaved={(r) => { setAdding(false); onSaved(r); }} onCancel={() => setAdding(false)} />}
        {!validations.length && !adding && <p className="mi-text" style={{ marginTop: 10 }}>None on record{d.model.last_validated_on ? `. The inventory says it was last validated on ${day(d.model.last_validated_on)}` : ""}. Record who checked the model, what they found and whether it is fit for use.</p>}
        <ul className="mi-hist">{validations.map((v) => <ValidationRow key={v.id} v={v} d={d} onSaved={onSaved} />)}</ul>
      </section>
      <HowTo d={d} />
      <Findings d={d} findings={findings} onSaved={onSaved} />
    </>
  );
}

/** For a team that never validated a model: who may do it, and what to look at in this one. */
function HowTo({ d }: { d: Detail }) {
  const p = d.validation_plan, id = d.model.id, [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  if (!p) return null;
  const save = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadPlan(id); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const list = (rows: React.ReactNode[]) => <ul className="mi-plan">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>;
  return (
    <details className="mi-card mi-how">
      <summary><span className="mi-h2">How to validate this model</span></summary>
      <p className="mi-soft" style={{ marginTop: 8 }}>Steps for this kind of model, {p.days} working days by our guess. The four parts follow paragraph 29 of the guidance, and the steps are our own suggestion.</p>
      <h3 className="mi-h3">Who may do it</h3>{list(p.who)}
      {p.parts.map((x) => <div key={x.title}><h3 className="mi-h3">{x.title}</h3>{list(x.steps.map((s) => <>{s.text}{s.test && <> <Link className="sp-link" href={s.test.tab === "vendors" ? "/models/vendors" : `/models/${id}?tab=${s.test.tab}`}>{s.test.text}</Link></>}</>))}</div>)}
      <h3 className="mi-h3">Afterwards</h3>{list(p.after)}
      <div className="mi-buttons" style={{ marginTop: 14 }}><button type="button" className="sp-btn" disabled={busy} onClick={save}>{busy ? "Making the file…" : "Download as a plan (Word)"}</button><ErrorLine>{err}</ErrorLine></div>
    </details>
  );
}

function ValidationRow({ v, d, onSaved }: TabProps & { v: Validation }) {
  const [open, setOpen] = useState(false);
  const due = plusMonths(v.finished_on, 3);
  return (
    <li>
      <div className="mi-row" style={{ alignItems: "flex-start" }}>
        <div className="min-w-0" style={{ flex: "1 1 300px" }}>
          <b className={v.outcome === "Not fit for use" ? "mi-bad" : undefined} style={{ fontWeight: 500 }}>{v.outcome}</b>, {day(v.finished_on)}{v.version && `, version ${v.version}`}
          <div className="mi-soft">{v.reason}. By {v.validator}{v.independent ? ", independent" : <>, <span className="mi-bad">not independent</span></>}.</div>
          <p className="mi-text" style={{ marginTop: 6, whiteSpace: "pre-line" }}>{v.summary}</p>
          {v.evidence && <div className="mi-soft" style={{ marginTop: 4 }}>Evidence: {v.evidence}</div>}
          <div className="mi-soft" style={{ marginTop: 6 }}>{v.reported_on ? `Reported to ${v.reported_to} on ${day(v.reported_on)}.` : <span className={due < d.today ? "mi-bad" : undefined}>{due < d.today ? `Not reported. It was due by ${day(due)}.` : `Report it to the committee by ${day(due)}.`}</span>}{!v.reported_on && !can(d.access, "Approver") && " An Approver marks this once the committee has seen it."}</div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {!v.reported_on && !open && can(d.access, "Approver") && <button type="button" className="sp-btn" onClick={() => setOpen(true)}>Mark as reported</button>}
          <Link className="sp-btn" href={`/models/${d.model.id}/validations/${v.id}`}>Written report</Link>
        </div>
      </div>
      <ProofFiles d={d} about="validation" refId={v.id} onSaved={onSaved} />
      {open && <QuickForm submit="Save" onCancel={() => setOpen(false)} start={{ reported_on: d.today }} onSubmit={async (b) => onSaved(await modelsApi.reported(v.id, b))}
        fields={[{ key: "reported_on", label: "Reported on", type: "date", required: true, max: d.today }, { key: "reported_to", label: "Reported to", required: true, hint: "The risk committee, the model risk committee or its delegate." }, { key: "minute", label: "Number of the minute", length: 100 }]} />}
    </li>
  );
}

/** Every test run on record that a validation can hold, newest first in each kind. */
function runsOn(d: Detail): { kind: RunKind; id: string; name: string; note: string; bad: boolean }[] {
  const l = d.model.life, upTo = (iso: string) => `data up to ${day(iso)}`;
  return [
    ...l.checks.filter((c) => !c.is_reference).map((c) => ({ kind: "check" as const, id: c.id, name: `Performance check, ${c.label}`, note: `${checkWord(c.state, c.result.gini)}, ${upTo(c.data_to)}`, bad: c.state === "Over" })),
    ...l.challenges.map((c) => ({ kind: "challenge" as const, id: c.id, name: `Second score, ${c.other}, ${c.label}`, note: `${SECOND_WORD[c.state]}, ${upTo(c.data_to)}`, bad: c.state === "Over" })),
    ...l.fairness.map((f) => ({ kind: "fairness" as const, id: f.id, name: `Equal treatment, ${f.attribute}, ${f.label}`, note: `${FAIR_WORD[f.state]}, ${upTo(f.data_to)}`, bad: f.state === "Over" })),
    ...l.overrides.map((o) => ({ kind: "override" as const, id: o.id, name: `Decisions against the model, ${o.label}`, note: `${OVERRIDE_WORD[o.state]}, ${upTo(o.data_to)}`, bad: o.state === "Over" })),
    ...d.deep_tests.map((t) => ({ kind: "deep" as const, id: t.id, name: `${t.title}, ${t.label}`, note: `${DEEP_WORD[t.state]}, ${upTo(t.data_to)}`, bad: t.state === "Over" })),
    ...d.tests.map((t) => ({ kind: "switch" as const, id: t.id, name: `Switch-off test on ${day(t.tested_on)}`, note: `${t.result}, by ${t.tested_by}`, bad: t.result === "Fail" })),
  ];
}
const flip = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);

function ValidationForm({ d, onSaved, onCancel }: { d: Detail; onSaved: (r: Changed) => void; onCancel: () => void }) {
  const [independent, setIndependent] = useState<boolean | null>(null);
  const [list, setList] = useState<Draft[]>([]);
  // Open findings that no validation holds yet, such as those a test led to.
  const loose = d.model.life.findings.filter((f) => f.status === "Open" && !f.validation_id), runs = runsOn(d);
  const [attach, setAttach] = useState<string[]>(() => loose.map((f) => f.id));
  const [picked, setPicked] = useState<string[]>([]);
  const put = (i: number, k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setList(list.map((f, j) => (j === i ? { ...f, [k]: e.target.value } : f)));
  // A condition with no owner or date binds nobody, so the server refuses it.
  const [outcome, setOutcome] = useState(""), [runsWhy, setRunsWhy] = useState(""), tied = outcome === "Fit with conditions";
  // A ticked test that found something cannot stand beside a report that says nothing about it.
  const unsaid = runs.filter((r) => r.bad && picked.includes(`${r.kind} ${r.id}`)), quiet = unsaid.length > 0 && !list.length && !attach.some((x) => loose.some((f) => f.id === x));
  const fields: QuickField[] = [
    { key: "outcome", label: "Outcome", type: "choice", options: d.lists.outcomes, required: true }, { key: "reason", label: "Why it was validated", type: "choice", options: d.lists.reasons, required: true },
    { key: "finished_on", label: "Finished on", type: "date", required: true, max: d.today }, { key: "version", label: "Version" }, { key: "validator", label: "Validator", required: true },
    { key: "evidence", label: "Where the evidence is" }, { key: "summary", label: "What was checked, and the result", type: "long", required: true, wide: true },
  ];
  return (
    <QuickForm fields={fields} start={{ finished_on: d.today, version: d.model.version || "", validator: d.model.validator || "" }} submit="Record the validation" onCancel={onCancel} onChange={(v) => setOutcome(v.outcome)} ready={independent !== null && (!quiet || !!runsWhy.trim()) && list.every((f) => f.title.trim() && (!tied || (f.owner.trim() && f.due_on)))}
      onSubmit={async (b) => onSaved(await modelsApi.addValidation(d.model.id, { ...b, independent, findings: list, attach: attach.filter((x) => loose.some((f) => f.id === x)), runs: runs.filter((r) => picked.includes(`${r.kind} ${r.id}`)).map(({ kind, id }) => ({ kind, id })), ...(quiet && { runs_why: runsWhy }) }))}>
      <div style={{ marginTop: 14 }}><YesNo label="Is the validator independent of the people who build, own and use the model?" value={independent} onChange={setIndependent} /></div>
      <div className="mi-group">
        <div className="mi-row"><h3 className="mi-h3" style={{ margin: 0 }}>Findings</h3><button type="button" className="sp-btn" onClick={() => setList([...list, { ...NEW }])}>Add a finding</button></div>
        {loose.length > 0 && (
          <fieldset style={{ marginTop: 10 }}><legend className="mi-soft">Already open on this model. The ticked ones become part of this validation and its report.</legend>
            <div className="mi-ticks" style={{ marginTop: 10 }}>{loose.map((f) => <label key={f.id}><input type="checkbox" checked={attach.includes(f.id)} onChange={() => setAttach(flip(attach, f.id))} /><span>{f.title} <span className={f.severity === "High" ? "mi-bad" : "mi-soft"}>{f.severity}</span><span className="mi-soft">, {f.source.toLowerCase()}, {day(f.raised_on)}</span></span></label>)}</div>
          </fieldset>
        )}
        {!list.length && !attach.length && <p className="mi-soft" style={{ marginTop: 8 }}>Any outcome other than &ldquo;Fit for use&rdquo; needs at least one.</p>}
        {tied && list.length > 0 && <p className="mi-soft" style={{ marginTop: 8 }}>These are the conditions, so each one needs an owner and a date.</p>}
        {list.map((f, i) => (
          <div key={i} className="mi-form mi-item" role="group" aria-label={`Finding ${i + 1}`}>
            <Labelled label={`Finding ${i + 1}`} required wide>{(id) => <input id={id} value={f.title} maxLength={300} onChange={put(i, "title")} />}</Labelled>
            <Labelled label="Severity">{(id) => <select id={id} value={f.severity} onChange={put(i, "severity")}>{d.lists.severity.map((s) => <option key={s}>{s}</option>)}</select>}</Labelled>
            <Labelled label="Owner" required={tied}>{(id) => <input id={id} value={f.owner} maxLength={300} onChange={put(i, "owner")} />}</Labelled>
            <Labelled label="Fix by" required={tied}>{(id) => <input id={id} type="date" value={f.due_on} onChange={put(i, "due_on")} />}</Labelled>
            <div style={{ alignSelf: "end" }}><button type="button" className="sp-btn" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</button></div>
          </div>
        ))}
      </div>
      <div className="mi-group">
        <h3 className="mi-h3" style={{ margin: 0 }}>Workpaper</h3>
        {runs.length ? (
          <fieldset style={{ marginTop: 10 }}><legend className="mi-soft">Tick the test runs that belong to this validation. The report prints their numbers from the record.</legend>
            <div className="mi-ticks" style={{ marginTop: 10, maxHeight: 260, overflowY: "auto" }}>{runs.map((r) => { const k = `${r.kind} ${r.id}`; return <label key={k}><input type="checkbox" checked={picked.includes(k)} onChange={() => setPicked(flip(picked, k))} /><span>{r.name}. <span className={r.bad ? "mi-bad" : "mi-soft"}>{r.note}</span></span></label>; })}</div>
          </fieldset>
        ) : <p className="mi-soft" style={{ marginTop: 8 }}>No test runs on record yet. Run a test first and it can be ticked here.</p>}
        {quiet && <Labelled label={`${count(unsaid.length, "ticked test")} found something. Why is that no finding?`} required wide hint="Or add a finding above. The report prints what you write here.">{(id) => <textarea id={id} rows={2} maxLength={4000} value={runsWhy} onChange={(e) => setRunsWhy(e.target.value)} />}</Labelled>}
      </div>
      <p className="mi-soft" style={{ marginTop: 14 }}>A recorded validation cannot be edited. To correct one, record another.</p>
    </QuickForm>
  );
}

function Findings({ d, findings, onSaved }: TabProps & { findings: Finding[] }) {
  const [adding, setAdding] = useState(false);
  const [all, setAll] = useState(false);
  const open = findings.filter((f) => f.status === "Open"), closed = findings.length - open.length;
  return (
    <section className="mi-card" aria-labelledby="mi-find-h">
      <div className="mi-row"><h2 id="mi-find-h" className="mi-h2">{open.length ? `${count(open.length, "open finding")}` : "No open findings"}</h2>{!adding && <button type="button" className="sp-btn" onClick={() => setAdding(true)}>Raise a finding</button>}</div>
      {adding && <QuickForm submit="Raise it" onCancel={() => setAdding(false)} start={{ raised_on: d.today }} onSubmit={async (b) => { onSaved(await modelsApi.addFinding(d.model.id, b)); setAdding(false); }} fields={[
        { key: "title", label: "What is wrong", required: true, wide: true }, { key: "source", label: "Where it came from", type: "choice", options: d.lists.sources.filter((s) => s !== "Validation"), required: true }, { key: "severity", label: "Severity", type: "choice", options: d.lists.severity, required: true },
        { key: "raised_on", label: "Found on", type: "date", required: true, max: d.today }, { key: "raised_by", label: "Raised by", required: true }, { key: "owner", label: "Who will fix it" }, { key: "due_on", label: "Fix by", type: "date" }, { key: "detail", label: "Details", type: "long", wide: true }]} />}
      <ul className="mi-hist">{(all ? findings : open).map((f) => <FindingRow key={f.id} f={f} d={d} onSaved={onSaved} />)}</ul>
      {closed > 0 && <button type="button" className="sp-link" onClick={() => setAll(!all)}>{all ? "Hide closed" : `Show ${closed} closed`}</button>}
    </section>
  );
}

const SERIOUS: Record<string, number> = { Low: 1, Medium: 2, High: 3 };
function FindingRow({ f, d, onSaved }: TabProps & { f: Finding }) {
  const [act, setAct] = useState<"edit" | "Fixed" | "Risk accepted" | "Open" | null>(null);
  // Less serious, or more time: a decision about the risk, so it is signed. The server checks it again.
  const [softer, setSofter] = useState(false), [words, setWords] = useState(false), [dropped, setDropped] = useState(false);
  const signs = softer || words || dropped, decides = softer || f.severity === "High", may = !decides || can(d.access, "Approver");
  // What a finding says is the finding, so other words for it are signed too.
  const weigh = (v: Record<string, string>) => { setWords(v.title.trim() !== f.title || (!!f.detail && v.detail.trim() !== f.detail)); setDropped(!!f.owner && !v.owner.trim()); setSofter(SERIOUS[v.severity] < SERIOUS[f.severity] || (!!f.due_on && (!v.due_on || v.due_on > f.due_on))); };
  const close = () => { setAct(null); setSofter(false); setWords(false); setDropped(false); };
  const isOpen = f.status === "Open", late = isOpen && !!f.due_on && f.due_on < d.today;
  const send = async (b: Record<string, unknown>) => { onSaved(await modelsApi.updateFinding(f.id, b)); close(); };
  // The server decides. This only says it before the form is filled in.
  const high = f.severity === "High", unproven = high && !d.model.proofs.some((p) => p.about === "finding" && p.ref_id === f.id && !p.taken_back);
  const why = { Fixed: ["How it was fixed, and where the evidence is", "Close as fixed"], "Risk accepted": ["Why the risk is acceptable", "Accept the risk"], Open: ["Why it is open again", "Open it again"] } as const;
  return (
    <li>
      <div className="mi-row" style={{ alignItems: "flex-start" }}>
        <div className="min-w-0" style={{ flex: "1 1 300px" }}>
          <b style={{ fontWeight: 500 }}>{f.title}</b>
          <div className="mi-soft"><span className={f.severity === "High" ? "mi-bad" : undefined}>{f.severity}</span> · {f.source}, {day(f.raised_on)}, by {f.raised_by}</div>
          {f.detail && <p className="mi-text" style={{ marginTop: 4, whiteSpace: "pre-line" }}>{f.detail}</p>}
          {isOpen ? <div className="mi-soft" style={{ marginTop: 4 }}>{f.owner || <span className="mi-bad">No owner</span>} · {f.due_on ? <span className={late ? "mi-bad" : undefined}>{late ? `was due ${day(f.due_on)}` : `due ${day(f.due_on)}`}</span> : <span className="mi-bad">No due date</span>}</div>
            : <div className="mi-soft" style={{ marginTop: 4 }}>{f.status} by {f.closed_by} on {day(f.closed_on)}. {f.closing_note}</div>}
        </div>
        {!act && <div className="flex gap-2 flex-wrap">{isOpen ? <><button type="button" className="sp-btn" onClick={() => setAct("edit")}>Edit</button>{can(d.access, "Approver") && <><button type="button" className="sp-btn" onClick={() => setAct("Risk accepted")}>Accept risk</button><button type="button" className="sp-btn" onClick={() => setAct("Fixed")}>Fixed</button></>}</> : can(d.access, "Approver") && <button type="button" className="sp-btn" onClick={() => setAct("Open")}>Open again</button>}</div>}
      </div>
      <ProofFiles d={d} about="finding" refId={f.id} onSaved={onSaved} />
      {act === "edit" && <QuickForm submit="Save" onCancel={close} onChange={weigh} ready={!signs || may} start={{ title: f.title, severity: f.severity, owner: f.owner || "", due_on: f.due_on || "", detail: f.detail || "" }} onSubmit={send}
        fields={[{ key: "title", label: "What is wrong", required: true, wide: true }, { key: "severity", label: "Severity", type: "choice", options: d.lists.severity, required: true }, { key: "owner", label: "Who will fix it" }, { key: "due_on", label: "Fix by", type: "date" }, { key: "detail", label: "Details", type: "long", wide: true },
          ...(signs && may ? [{ key: "done_by", label: "Your name", required: true }, { key: "why", label: softer ? "Why it is less serious, or may wait" : words ? "Why its words change" : "Why nobody owns it now", type: "long" as const, required: true, wide: true }] : [])]}>
        {signs && !may && <p className="mi-soft" style={{ marginTop: 10 }}>{softer ? "Only an Approver can make a finding less serious or give it more time." : "This finding is High, so only an Approver can change what it says or leave it without an owner. To add something, attach a file."}</p>}
      </QuickForm>}
      {act === "Fixed" && unproven ? <div className="mi-decide"><p className="mi-text">This finding is High. Attach a file that proves the fix first, then close it.</p><div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setAct(null)}>Back</button></div></div>
        : act && act !== "edit" && <QuickForm key={act} submit={why[act][1]} onCancel={() => setAct(null)} onSubmit={(b) => send({ ...b, status: act })} fields={[{ key: "closed_by", label: "Who is deciding", required: true }, ...(f.source === "Audit" && act !== "Open" ? [{ key: "agreed_by", label: "Who in internal audit agreed", required: true, hint: "This point came from audit, so audit agrees before it is closed. Not the owner or the developer." }] : []), { key: "closing_note", label: why[act][0], type: "long", required: true, hint: high && act !== "Open" ? "At least 15 characters, because it is High." : undefined }]} />}
    </li>
  );
}
