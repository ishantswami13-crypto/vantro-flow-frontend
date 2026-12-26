"use client";

// The written report of one validation, section by section. A local AI model
// can suggest a first draft. Nothing it writes is part of the report until a
// named person has read it and accepted it.

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi, type ReportSection, type WrittenReport } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

export default function ValidationReportPage() {
  const { id, vid } = useParams<{ id: string; vid: string }>();
  const qc = useQueryClient();
  const key = ["model-inventory", "report", vid];
  const q = useQuery({ queryKey: key, queryFn: () => modelsApi.report(vid), retry: 1 });
  const [by, setBy] = useState(lastName);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const r = q.data;
  const back = { href: `/models/${id}?tab=validation`, label: r?.model.name || "Model" };
  if (!r) return <ModelsShell title="Validation report" tabs={false} back={back}>{q.isError ? <LoadProblem error={q.error} retry={() => q.refetch()} /> : <p className="mi-soft" role="status">Loading…</p>}</ModelsShell>;

  const name = (v: string) => { setBy(v); keepName(v); };
  const saved = (x: WrittenReport) => { qc.setQueryData(key, x); qc.invalidateQueries({ queryKey: ["model-inventory", id] }); };
  const pdf = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadValidation(vid); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const v = r.validation, left = r.sections.filter((s) => !s.written).length;
  return (
    <ModelsShell title="Validation report" tabs={false} back={back} note={`${r.model.name} (${r.model.model_ref}). ${v.outcome}, ${day(v.finished_on)}, by ${v.validator}.`}
      actions={<button type="button" className="sp-go" disabled={busy} onClick={pdf}>{busy ? "Preparing…" : "Download (PDF)"}</button>}>
      <div className="mi-col" style={{ maxWidth: 820 }}>
        <ErrorLine>{err}</ErrorLine>
        <section className="mi-card">
          <div className="mi-form">
            <Labelled label="Your name" required hint="It goes under each section that you write or accept.">{(f) => <input id={f} data-not-typed value={by} maxLength={300} onChange={(e) => name(e.target.value)} />}</Labelled>
          </div>
          {v.reported_on && <p className="mi-text" style={{ marginTop: 14 }}>This went to {v.reported_to} on {day(v.reported_on)}. What it said then can no longer change. A section written now is marked as added later.</p>}
          <p className="mi-soft" style={{ marginTop: 14 }}>{left ? `${count(left, "section")} not written yet. The PDF leaves ${left === 1 ? "it" : "them"} out.` : "Every section is written."} {r.ai.on ? `AI help is on. ${r.ai.model} runs on your own computers, sees only this validation's record, and can be wrong.` : r.ai.available ? <>AI help is off. You can turn it on in <Link href="/models/settings" className="sp-link">Settings</Link>.</> : "Write each section by hand."}</p>
        </section>
        {(r.runs.length > 0 || r.findings.length > 0 || r.loose.length > 0) && (
          <section className="mi-card" aria-labelledby="mi-inrep-h">
            <h2 id="mi-inrep-h" className="mi-h2">Already in the PDF, from the record</h2>
            {r.runs.length > 0 && <><h3 className="mi-h3" style={{ marginTop: 14 }}>Workpaper</h3><ul className="mi-hist">{r.runs.map((x) => <li key={`${x.kind} ${x.id}`}>{x.title}<div className="mi-soft"><span className={x.bad ? "mi-bad" : undefined}>{x.state}</span>{x.data_to && `, data up to ${day(x.data_to)}`}</div></li>)}</ul></>}
            {r.findings.length > 0 && <><h3 className="mi-h3" style={{ marginTop: 14 }}>Findings</h3><ul className="mi-hist">{r.findings.map((f) => <li key={f.id}>{f.title}<div className="mi-soft"><span className={f.severity === "High" ? "mi-bad" : undefined}>{f.severity}</span>, {f.status.toLowerCase()}</div></li>)}</ul></>}
            {r.loose.length > 0 && <p className="mi-soft" style={{ marginTop: 12 }}>{count(r.loose.length, "other open finding")} on this model {r.loose.length === 1 ? "is" : "are"} not part of a validation. The PDF names {r.loose.length === 1 ? "it" : "them"} separately.</p>}
          </section>
        )}
        {r.sections.map((s) => <Section key={s.key} s={s} vid={vid} by={by.trim()} aiOn={r.ai.on} onSaved={saved} />)}
      </div>
    </ModelsShell>
  );
}

function Section({ s, vid, by, aiOn, onSaved }: { s: ReportSection; vid: string; by: string; aiOn: boolean; onSaved: (r: WrittenReport) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const draft = s.draft;
  const run = async (what: string, fn: () => Promise<WrittenReport>) => {
    if (!by) { setErr("Fill in your name at the top first."); return; }
    setBusy(what); setErr(null);
    try { onSaved(await fn()); setText(null); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const editing = text !== null || !!draft;
  const value = text ?? draft?.body ?? "";
  return (
    <section className="mi-card" aria-labelledby={`sec-${s.key}`}>
      <div className="mi-row">
        <h2 id={`sec-${s.key}`} className="mi-h2">{s.title}</h2>
        {!editing && !s.locked && <div className="flex gap-2 flex-wrap">{aiOn && <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("draft", () => modelsApi.askDraft(vid, { section: s.key, asked_by: by }))}>{busy === "draft" ? "Drafting…" : "Draft with AI"}</button>}<button type="button" className="sp-btn" disabled={!!busy} onClick={() => setText(s.written?.body || "")}>{s.written ? "Edit" : "Write"}</button></div>}
      </div>
      {s.written && !editing && <><p className="mi-text" style={{ marginTop: 10, whiteSpace: "pre-line" }}>{s.written.body}</p><p className="mi-soft" style={{ marginTop: 8 }}>{s.written.ai ? `First drafted by a local AI model (${s.written.ai}), then checked and accepted by` : "Written by"} {s.written.written_by}, {day(s.written.on)}{s.written.account_email ? `, signed in as ${s.written.account_email}` : ""}.{s.written.late ? <span className="mi-bad"> {s.written.late === "changed" ? "Changed" : "Added"} after the report went to the committee.</span> : ""}</p></>}
      {!s.written && !editing && <p className="mi-soft" style={{ marginTop: 8 }} role="status">{busy === "draft" ? "The local model is writing. This can take a minute or two." : "Not written yet."}</p>}
      {editing && (
        <div style={{ marginTop: 12 }}>
          {draft && <p className="mi-text" style={{ marginBottom: 8 }}>Draft by {draft.model_name}. Not part of the report yet. Check every fact, and change what is wrong.</p>}
          {draft && draft.odd_numbers.length > 0 && <p className="mi-error" style={{ marginBottom: 8 }}>{draft.odd_numbers.length === 1 ? "This figure is" : "These figures are"} not in the record: {draft.odd_numbers.join(", ")}.</p>}
          <div className="mi-field"><textarea aria-label={s.title} rows={7} maxLength={12000} value={value} onChange={(e) => setText(e.target.value)} /></div>
          <div className="mi-buttons">
            <button type="button" className="sp-go" disabled={!!busy || !value.trim()} onClick={() => run("save", () => modelsApi.saveSection(vid, { section: s.key, body: value, written_by: by, draft_id: draft?.id }))}>{busy === "save" ? "Saving…" : draft ? "I checked it, accept" : "Save"}</button>
            {draft ? <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("reject", () => modelsApi.rejectDraft(draft.id, { decided_by: by }))}>Reject the draft</button> : <button type="button" className="sp-btn" onClick={() => { setText(null); setErr(null); }}>Cancel</button>}
          </div>
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
