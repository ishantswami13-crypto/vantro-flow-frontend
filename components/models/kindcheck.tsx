"use client";

// "Is this a model?": a few plain questions, what the answers point to and
// why. The server works out the suggestion. A person chooses, may differ, and
// signs with a name and a reason.

import { useRef, useState } from "react";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { can, modelsApi, stamp, type Changed, type Detail, type KindAdvice, type KindAnswers, type KindQuestion, type KindSigned } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const WORD: Record<string, string> = { yes: "Yes", no: "No", unsure: "Not sure" };
const CALLED: Record<string, string> = { Model: "a model", Rule: "a fixed rule", Unsure: "not clear yet" };
export type KindDraft = { answers: Partial<KindAnswers>; advice: KindAdvice | null; chosen: string; reason: string; decided_by: string };
export const emptyKind = (): KindDraft => ({ answers: {}, advice: null, chosen: "", reason: "", decided_by: lastName() });
/** What to send, or null while something is still open. */
export const signedKind = (v: KindDraft): KindSigned | null => (v.advice && v.chosen && v.reason.trim() && v.decided_by.trim() ? { answers: v.answers as KindAnswers, chosen: v.chosen, reason: v.reason, decided_by: v.decided_by } : null);

function Controls({ list }: { list: string[] }) {
  if (!list.length) return null;
  return <div style={{ marginTop: 14 }}><p className="mi-text"><b style={{ fontWeight: 500 }}>Sensible controls for a rule that matters</b></p><ul style={{ marginTop: 6 }}>{list.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0" }}>{x}</li>)}</ul><p className="mi-soft" style={{ marginTop: 6 }}>Our suggestions. The RBI asks for sensible controls and does not list them.</p></div>;
}

/** The questions, the suggestion and the choice, inside a form of the page's own. */
export function KindQuestions({ questions, value: v, onChange }: { questions: KindQuestion[]; value: KindDraft; onChange: (f: (v: KindDraft) => KindDraft) => void }) {
  const asked = useRef(0), [err, setErr] = useState<string | null>(null);
  const own = !!v.reason && v.reason !== v.advice?.reasons.join(" ");
  const left = questions.filter((q) => !v.answers[q.key]).length;
  const answer = async (key: string, a: string) => {
    const answers = { ...v.answers, [key]: a } as KindAnswers, n = ++asked.current;
    onChange((x) => ({ ...x, answers, advice: null, chosen: "", reason: own ? x.reason : "" }));
    if (questions.some((q) => !answers[q.key])) return;
    setErr(null);
    // A slow answer to older choices must not replace the newer one.
    try { const advice = await modelsApi.kindSuggestion(answers); if (n === asked.current) onChange((x) => ({ ...x, advice })); } catch (e) { if (n === asked.current) setErr((e as Error).message); }
  };
  // The reason starts with what the answers say, but only for the choice they point to.
  const choose = (chosen: string) => onChange((x) => ({ ...x, chosen, reason: own ? x.reason : chosen === x.advice!.suggested ? x.advice!.reasons.join(" ") : "" }));
  return (
    <>
      <div className="mi-form">
        {questions.map((q) => (
          <div key={q.key} className="mi-field" role="group" aria-label={q.ask}>
            <span className="mi-text">{q.ask}</span>
            {q.hint && <span className="mi-hint">{q.hint}</span>}
            <div className="mi-seg" style={{ marginTop: 2 }}>{Object.entries(WORD).map(([k, w]) => <button key={k} type="button" aria-pressed={v.answers[q.key] === k} onClick={() => answer(q.key, k)}>{w}</button>)}</div>
          </div>
        ))}
      </div>
      <div role="status">
        {left > 0 && <p className="mi-soft" style={{ marginTop: 16 }}>{left} of {questions.length} still to answer</p>}
        {v.advice && (
          <div className="mi-behind" style={{ marginTop: 18 }}>
            <p className="mi-text"><b style={{ fontWeight: 500 }}>Your answers point to: {CALLED[v.advice.suggested]}.</b></p>
            {v.advice.reasons.map((x) => <p key={x} className="mi-text" style={{ marginTop: 6 }}>{x}</p>)}
            {v.chosen === "Rule" && <Controls list={v.advice.controls} />}
          </div>
        )}
      </div>
      <ErrorLine>{err}</ErrorLine>
      {v.advice && (
        <div className="mi-form" style={{ marginTop: 18 }}>
          <div className="mi-field is-wide" role="group" aria-label="What you decide">
            <span className="mi-text">What you decide<span className="mi-req"> (needed)</span></span>
            <div className="mi-seg">{["Model", "Rule", "Unsure"].map((k) => <button key={k} type="button" aria-pressed={v.chosen === k} onClick={() => choose(k)}>{k === "Rule" ? "Fixed rule" : k}</button>)}</div>
          </div>
          {v.chosen && <>
            <Labelled label="Why you decided that" required wide hint={v.chosen === v.advice.suggested ? "Taken from your answers. Change it to your own words if you like." : "The answers point another way, so say why you choose this."}>{(id) => <textarea id={id} rows={3} maxLength={4000} value={v.reason} onChange={(e) => onChange((x) => ({ ...x, reason: e.target.value }))} />}</Labelled>
            <Labelled label="Your name" required>{(id) => <input id={id} maxLength={300} value={v.decided_by} onChange={(e) => onChange((x) => ({ ...x, decided_by: e.target.value }))} />}</Labelled>
          </>}
        </div>
      )}
    </>
  );
}

/** On the model's page: the last answers, and a way to answer again. */
export function ModelOrRule({ d, onSaved }: { d: Detail; onSaved: (r: Changed) => void }) {
  const [draft, setDraft] = useState<KindDraft | null>(null);
  const [all, setAll] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const m = d.model, k = m.kind_check, questions = d.lists.kindQuestions, body = draft && signedKind(draft);
  const moved = !!k && (k.chosen !== m.kind || k.reason !== m.kind_reason);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body) return;
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.saveKind(m.id, body)); keepName(body.decided_by); setDraft(null); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="mi-card" aria-labelledby="mi-kind-h">
      <div className="mi-row"><h2 id="mi-kind-h" className="mi-h2">Model or fixed rule</h2>{!draft && can(d.access, "Editor") && <button type="button" className="sp-btn" onClick={() => setDraft(emptyKind())}>{k ? "Answer again" : m.kind && m.kind !== "Unsure" ? `Check it with ${questions.length} questions` : `Answer ${questions.length} short questions`}</button>}</div>
      {!draft && (k ? (
        <div style={{ marginTop: 10 }}>
          <p className="mi-text">{k.decided_by} decided on {stamp(k.created_at)} that it is {CALLED[k.chosen]}. {k.chosen !== k.suggested && `The answers pointed to ${CALLED[k.suggested]}.`}</p>
          <p className="mi-text" style={{ marginTop: 6 }}>Why: {k.reason}</p>
          {k.account_email && <p className="mi-soft" style={{ marginTop: 3 }}>Signed in as {k.account_email}</p>}
          {moved && <p className="mi-text mi-bad" style={{ marginTop: 8 }}>The record was changed after this. It now says: {m.kind || "not set"}{m.kind_reason ? `, because: ${m.kind_reason}` : ""}</p>}
          {!moved && <Controls list={k.controls} />}
          <a href="#mi-kind-answers" aria-expanded={all} className="sp-link" style={{ display: "inline-block", marginTop: 12 }} onClick={(e) => { e.preventDefault(); setAll(!all); }}>{all ? "Hide the answers" : "Show the answers"}</a>
          {all && <dl id="mi-kind-answers" className="mi-dl" style={{ marginTop: 14 }}>{questions.filter((q) => k.answers[q.key]).map((q) => <div key={q.key}><dt>{q.ask}</dt><dd>{WORD[k.answers[q.key]]}</dd></div>)}</dl>}
        </div>
      ) : <p className="mi-text" style={{ marginTop: 10 }}>{m.kind && m.kind !== "Unsure" ? `The record says that it is ${CALLED[m.kind]}. Nobody has answered the questions behind that yet.` : "Nobody has decided yet if this is a model or a fixed rule."} The RBI asks for the decision and the reason (paragraph 7(3)).</p>)}
      {draft && (
        <form onSubmit={save} className="mi-decide">
          <KindQuestions questions={questions} value={draft} onChange={(f) => setDraft((x) => x && f(x))} />
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !body}>{busy ? "Saving…" : "Save the decision"}</button><button type="button" className="sp-btn" onClick={() => { setDraft(null); setErr(null); }}>Cancel</button><ErrorLine>{err}</ErrorLine></div>
        </form>
      )}
    </section>
  );
}
