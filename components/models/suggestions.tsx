"use client";

// Suggestions that wait for a person. A local AI model reads a document and
// proposes values, each with the words it came from. A performance check that
// is outside its limits proposes a finding, by rule and without AI.

import { useRef, useState } from "react";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { count, day, modelsApi, type Reading, type Suggestion } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

type FieldOne = Extract<Suggestion, { kind: "field" }>;

export function FieldSuggestions({ d, onSaved }: TabProps) {
  const list = d.suggestions.filter((s): s is FieldOne => s.kind === "field");
  const [by, setBy] = useState(lastName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [last, setLast] = useState<Reading | null>(null);
  const input = useRef<HTMLInputElement>(null);
  if (!d.ai.on && !list.length) return null;
  const name = (v: string) => { setBy(v); keepName(v); };
  const read = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setErr(null); setLast(null);
    try { const { reading, ...r } = await modelsApi.readDocument(d.model.id, file); setLast(reading); onSaved(r); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  return (
    <section className="mi-card" aria-labelledby="mi-sug-h">
      <div className="mi-row">
        <h2 id="mi-sug-h" className="mi-h2">{list.length ? count(list.length, "suggestion") + " to check" : "Fill in from a document"}</h2>
        {d.ai.on && <button type="button" className="sp-btn" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Reading…" : "Read a document"}</button>}
        <input ref={input} type="file" accept=".pdf,.docx,.txt,.md" hidden aria-label="Document about this model" onChange={(e) => read(e.target.files?.[0])} />
      </div>
      <p className="mi-soft" style={{ marginTop: 6 }} role="status">{busy ? "The local AI model is reading. A long document can take a few minutes."
        : last ? `${last.found ? `It found ${count(last.found, "value")}.` : "It found nothing new."}${last.read < last.of ? ` It read the first ${last.read} of ${last.of} parts of the document.` : ""}${last.dropped ? ` ${count(last.dropped, "answer")} left out, because the document does not say so.` : ""}`
        : list.length && list.every((s) => s.source.list) ? "Someone who may not make this change alone asks for it. An Approver decides." : list.length ? "Nothing here is on the record until you accept it." : `${d.ai.model}, on your own computers, reads a PDF, Word or text file and suggests values. The file is not kept.`}</p>
      <ErrorLine>{err}</ErrorLine>
      {list.length > 0 && (
        <>
          <div className="mi-form" style={{ marginTop: 14 }}><Labelled label="Your name" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => name(e.target.value)} />}</Labelled></div>
          <ul className="mi-hist">{list.map((s) => <One key={s.id} s={s} d={d} by={by.trim()} onSaved={onSaved} />)}</ul>
        </>
      )}
    </section>
  );
}

function One({ s, d, by, onSaved }: TabProps & { s: FieldOne; by: string }) {
  const f = d.lists.fields.find((x) => x.key === s.payload.field)!;
  const [value, setValue] = useState(s.payload.value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const now = d.model[s.payload.field];
  const decide = async (accept: boolean) => {
    if (!by) { setErr("Fill in your name first."); return; }
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.suggestion(s.id, { accept, decided_by: by, ...(accept ? { value } : {}) })); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const put = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValue(e.target.value);
  return (
    <li>
      <div className="mi-field">
        <label htmlFor={`sug-${s.id}`}>{f.label}{now ? <span className="mi-req">, now: {f.type === "date" ? day(now) : now}</span> : null}</label>
        {f.type === "choice" ? <select id={`sug-${s.id}`} value={value} onChange={put}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
          : f.type === "long" ? <textarea id={`sug-${s.id}`} rows={2} maxLength={f.max} value={value} onChange={put} />
          : <input id={`sug-${s.id}`} type={f.type === "date" ? "date" : "text"} maxLength={f.type === "date" ? undefined : f.max} value={value} onChange={put} />}
      </div>
      <blockquote className="mi-quote">&ldquo;{s.source.quote}&rdquo; <span className="mi-soft">{s.source.file}{s.source.list ? `, imported by ${s.made_by}` : ""}</span></blockquote>
      <div className="mi-buttons" style={{ marginTop: 10 }}><button type="button" className="sp-go" disabled={busy || !value.trim()} onClick={() => decide(true)}>Accept</button><button type="button" className="sp-btn" disabled={busy} onClick={() => decide(false)}>Turn down</button><ErrorLine>{err}</ErrorLine></div>
    </li>
  );
}

export function FindingSuggestions({ d, onSaved }: TabProps) {
  const [act, setAct] = useState<{ id: string; accept: boolean } | null>(null);
  const list = d.suggestions.filter((s) => s.kind === "finding");
  if (!list.length) return null;
  return (
    <section className="mi-card" aria-labelledby="mi-sugf-h">
      <h2 id="mi-sugf-h" className="mi-h2">{count(list.length, "suggested finding")}</h2>
      <p className="mi-soft" style={{ marginTop: 6 }}>Halvor writes these when a test is not within its limits. This is a rule, not AI. One that you raise can be tied to the next validation, so it is in the report. A newer run of the same deep test replaces what the older one suggested.</p>
      {d.model.tier === "Not scored" && <p className="mi-soft mi-bad" style={{ marginTop: 6 }}>This model has no risk tier yet. For a High model the same finding is more serious, so score it first.</p>}
      <ul className="mi-hist">{list.map((s) => {
        const p = s.payload as { title: string; severity: string; detail: string; owner: string | null };
        return (
          <li key={s.id}>
            <b style={{ fontWeight: 500 }}>{p.title}</b><div className="mi-soft">{p.severity}{s.source.test ? `. From ${s.source.test.toLowerCase()}, ${s.source.label}, data up to ${day(s.source.data_to!)}` : ""}</div>
            <p className="mi-text" style={{ marginTop: 4, whiteSpace: "pre-line" }}>{p.detail}</p>
            {act?.id !== s.id ? <div className="mi-buttons" style={{ marginTop: 10 }}><button type="button" className="sp-go" onClick={() => setAct({ id: s.id, accept: true })}>Raise it</button><button type="button" className="sp-btn" onClick={() => setAct({ id: s.id, accept: false })}>Turn down</button></div>
              : <QuickForm key={String(act.accept)} submit={act.accept ? "Raise it" : "Turn it down"} onCancel={() => setAct(null)} start={{ severity: p.severity, owner: p.owner || "" }}
                  onSubmit={async (b) => { onSaved(await modelsApi.suggestion(s.id, { ...b, accept: act.accept })); setAct(null); }}
                  fields={[{ key: "decided_by", label: "Your name", required: true }, ...(act.accept ? [{ key: "severity", label: "Severity", type: "choice" as const, options: d.lists.severity, required: true }, { key: "owner", label: "Who will fix it" }, { key: "due_on", label: "Fix by", type: "date" as const }] : [])]} />}
          </li>
        );
      })}</ul>
    </section>
  );
}
