"use client";

// The three things people do to a model: score it, approve or change its tier,
// and record a switch-off test.

import { useRef, useState } from "react";
import { ErrorLine, Labelled, TierTag } from "@/components/models/ui";
import { modelsApi, previewScore, todayIST, type Detail, type Factor, type Model, type Settings, type Tier, type Changed } from "@/lib/modelInventory";
import { isMine, keepName, lastName, startsAsMe } from "@/lib/myName";

type Saved = (r: Changed) => void;

export function Scorecard({ model, factors, settings, onSaved, onCancel, onStale }: { model: Model; factors: Factor[]; settings: Settings; onSaved: Saved; onCancel: () => void; onStale?: () => void }) {
  const [scores, setScores] = useState<(number | null)[]>(() => model.scores || factors.map(() => null));
  const [was] = useState(model.scores), [by, setBy] = useState(lastName);
  const [note, setNote] = useState(model.score_note || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const left = scores.filter((s) => s === null).length;
  const now = previewScore(scores, factors, settings);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (left) return;
    setBusy(true); setErr(null);
    keepName(by);
    try { onSaved(await modelsApi.score(model.id, { scores: scores as number[], scored_by: by, score_note: note, was })); } catch (x) { setErr((x as Error).message); setBusy(false); if ((x as { code?: string }).code === "STATE_CHANGED") onStale?.(); }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <p className="mi-text" style={{ marginBottom: 14 }}>Choose what fits best. If you are between two, take the higher one.</p>
      {factors.map((f, i) => (
        <div key={f.name}>
          {(i === 0 || factors[i - 1].group !== f.group) && <h3 className="mi-h3" style={{ margin: "14px 0 10px" }}>{f.group}, {Math.round(settings.weights[f.group as keyof Settings["weights"]] * 100)}% of the score</h3>}
          <fieldset className="mi-factor">
            <legend>{f.name}</legend>
            {settings.meanings?.[f.name] && <p className="mi-soft" style={{ marginBottom: 8, whiteSpace: "pre-line" }}>In your company: {settings.meanings[f.name]}</p>}
            <div className="mi-levels">
              {f.levels.map((t, k) => (
                <label key={t} className="mi-level"><input id={`mi-score-${i}-${k + 1}`} type="radio" name={`mi-score-${i}`} checked={scores[i] === k + 1} onChange={() => setScores(scores.map((s, j) => (j === i ? k + 1 : s)))} /><b>{k + 1}</b><span>{t}</span></label>
              ))}
            </div>
          </fieldset>
        </div>
      ))}
      <div className="mi-form" style={{ marginTop: 10 }}>
        <Labelled label="Scored by" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>
        <Labelled label="Why these scores">{(id) => <textarea id={id} rows={1} value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} />}</Labelled>
      </div>
      <div className="mi-scorebar">
        <div className="flex items-center gap-3" role="status">{now ? <><span className="mi-score">{now.score}</span><TierTag tier={now.tier} approved={false} /></> : <span className="mi-soft">{left} of {factors.length} still to choose</span>}</div>
        <ErrorLine>{err}</ErrorLine>
        <div className="flex gap-2"><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><button type="submit" className="sp-go" disabled={busy || left > 0 || !by.trim()}>{busy ? "Saving…" : "Save the score"}</button></div>
      </div>
    </form>
  );
}

export function DecideForm({ model, action, onSaved, onCancel, onStale }: { model: Model; action: "approve" | "change"; onSaved: Saved; onCancel: () => void; onStale: () => void }) {
  const calc = model.calc!;
  const [tier, setTier] = useState<Tier | null>(null);
  const [by, setBy] = useState(lastName);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [met, setMet] = useState(""), [minute, setMinute] = useState("");
  // Fewer checks for a model than its score asks for: that takes a decision on paper, not one sign-in.
  const RANK: Record<string, number> = { Low: 1, Medium: 2, High: 3 }, next = action === "approve" ? calc.tier : tier;
  const lower = !!next && (RANK[next] < RANK[calc.tier] || (model.tier_approved && RANK[next] < RANK[model.tier]));
  const ready = by.trim() && why.trim() && (action === "approve" || tier) && (!lower || (met && minute.trim()));
  const samePerson = !!by.trim() && by.trim().toLowerCase() === (model.scored_by || "").trim().toLowerCase();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.decide(model.id, { action, tier: tier || undefined, decided_by: by, reason: why, ...(lower && { committee_on: met, committee_minute: minute }), seen: { score: calc.score, tier: calc.tier, decision: model.decision?.id ?? null } })); } catch (x) {
      setErr((x as Error).message); setBusy(false);
      if ((x as { status?: number }).status === 409) onStale();
    }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <p className="mi-text" style={{ marginBottom: 14 }}>{action === "approve" ? `You are approving ${calc.tier}, from a score of ${calc.score}.` : `The score gives ${calc.tier}. Choose the tier that should count instead.`}</p>
      {action === "change" && <div className="mi-seg" role="group" aria-label="New tier" style={{ marginBottom: 14 }}>{(["High", "Medium", "Low"] as Tier[]).filter((t) => t !== calc.tier).map((t) => <button key={t} type="button" aria-pressed={tier === t} onClick={() => setTier(t)}>{t}</button>)}</div>}
      {lower && <p className="mi-text" style={{ marginBottom: 14 }}>{next} is lower than {RANK[next!] < RANK[calc.tier] ? "the score gives" : "the tier that was approved"}, so the model will be checked less often. Write down the decision behind it. The Board report shows it on the first page.</p>}
      <div className="mi-form">
        <Labelled label="Who is deciding" required hint={samePerson ? "The same person scored this model. A second person makes the approval stronger." : "The person with the authority. Reports also print the sign-in that recorded it."}>{(id) => <input id={id} value={by} maxLength={300} autoFocus onChange={(e) => setBy(e.target.value)} />}</Labelled>
        <Labelled label="Why" required hint="This goes in the tier history and the Board report.">{(id) => <textarea id={id} rows={2} value={why} maxLength={4000} onChange={(e) => setWhy(e.target.value)} />}</Labelled>
        {lower && <><Labelled label="Date of the decision" required>{(id) => <input id={id} type="date" min={model.scored_on || undefined} max={todayIST()} value={met} onChange={(e) => setMet(e.target.value)} />}</Labelled>
          <Labelled label="Number of the minute or note" required>{(id) => <input id={id} value={minute} maxLength={100} onChange={(e) => setMinute(e.target.value)} />}</Labelled></>}
      </div>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !ready}>{busy ? "Saving…" : action === "approve" ? `Approve ${calc.tier}` : tier ? `Change to ${tier}` : "Change the tier"}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><ErrorLine>{err}</ErrorLine></div>
      <p className="mi-soft" style={{ marginTop: 10 }}>A decision cannot be edited later. To correct one, decide again.</p>
    </form>
  );
}

export type QuickField = { key: string; label: string; type?: "text" | "long" | "date" | "time" | "choice" | "password"; /** A one-time code: offered by the phone, not remembered. */ code?: boolean; newPassword?: boolean; options?: readonly string[]; required?: boolean; hint?: string; wide?: boolean; max?: string; length?: number; /** Height of a long text. */ rows?: number };

/** A short form drawn from a list of fields. It stays open, with what was typed, when saving fails. */
export function QuickForm({ fields, start = {}, submit, busyText = "Saving…", onSubmit, onCancel, ready = true, onChange, children }: {
  fields: QuickField[]; start?: Record<string, string>; submit: string; busyText?: string; onSubmit: (v: Record<string, string>) => Promise<void>; onCancel?: () => void; ready?: boolean; /** What is in the fields after each change. */ onChange?: (v: Record<string, string>) => void; children?: React.ReactNode;
}) {
  const first = (f: QuickField) => start[f.key] || (startsAsMe(f.label) ? lastName() : "");
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.key, first(f)])));
  // A field can join later, when an answer asks for it.
  const at = (f: QuickField) => v[f.key] ?? first(f);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const whole = fields.every((f) => !f.required || at(f).trim());
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setBad(null);
    const mine = fields.find((f) => isMine(f.label));
    try { await onSubmit({ ...v, ...Object.fromEntries(fields.map((f) => [f.key, at(f)])) }); keepName(mine && at(mine)); } catch (x) {
      setErr((x as Error).message); setBusy(false);
      // The server names the field that it could not take. Go there.
      const wrong = (x as { field?: string; body?: { field?: string } }).body?.field || (x as { field?: string }).field;
      if (wrong && fields.some((f) => f.key === wrong)) { setBad(wrong); setTimeout(() => form.current?.querySelector<HTMLElement>(`[data-field="${wrong}"]`)?.focus(), 0); }
    }
  };
  return (
    <form ref={form} onSubmit={save} className="mi-decide">
      <div className="mi-form">
        {fields.map((f) => (
          <Labelled key={f.key} label={f.label} required={f.required} hint={f.hint} wide={f.wide}>
            {(id) => {
              const put = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { const next = { ...v, [f.key]: e.target.value }; setV(next); onChange?.(next); };
              const mark = { "data-field": f.key, "aria-invalid": bad === f.key || undefined };
              if (f.type === "choice") return <select {...mark} id={id} value={at(f)} onChange={put}><option value="">Choose</option>{f.options!.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
              if (f.type === "long") return <textarea {...mark} id={id} rows={f.rows || 2} value={at(f)} maxLength={f.length || 4000} onChange={put} />;
              return <input {...mark} id={id} type={f.type || "text"} autoComplete={f.code ? "one-time-code" : f.type === "password" ? (f.newPassword ? "new-password" : "current-password") : undefined} max={f.max} list={f.key === "owner" ? "mi-people" : undefined} maxLength={f.type === "date" || f.type === "time" ? undefined : f.length || 300} value={at(f)} onChange={put} />;
            }}
          </Labelled>
        ))}
      </div>
      {children}
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !whole || !ready}>{busy ? busyText : submit}</button>{onCancel && <button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>}<ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}

export const ASKS = [["stopped", "Did the model stop?"], ["nothing_calls", "Is nothing still calling it?"], ["fallback_worked", "Did the fallback work?"]] as const;

export function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (b: boolean) => void }) {
  return <div className="mi-field" role="group" aria-label={label}><span className="mi-text">{label}</span><div className="mi-seg">{[true, false].map((b) => <button key={String(b)} type="button" aria-pressed={value === b} onClick={() => onChange(b)}>{b ? "Yes" : "No"}</button>)}</div></div>;
}

export function SwitchTestForm({ id: modelId, today, onSaved, onCancel }: { id: string; today: string; onSaved: Saved; onCancel: () => void }) {
  const [v, setV] = useState({ tested_on: today, tested_by: "", how: "", minutes_to_stop: "", notes: "" });
  const [yn, setYn] = useState<Record<string, boolean | null>>({ stopped: null, nothing_calls: null, fallback_worked: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const answers = ASKS.map(([k]) => yn[k]);
  // The result follows from the three answers, so it cannot disagree with them.
  const result = answers.some((a) => a === null) ? null : answers.every(Boolean) ? "Pass" : yn.stopped ? "Partly" : "Fail";
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.switchTest(modelId, { ...v, ...yn, result })); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <div className="mi-form">
        {ASKS.map(([k, label]) => <YesNo key={k} label={label} value={yn[k]} onChange={(b) => setYn({ ...yn, [k]: b })} />)}
        <Labelled label="Minutes to stop">{(id) => <input id={id} type="number" min={0} step="0.1" value={v.minutes_to_stop} onChange={set("minutes_to_stop")} />}</Labelled>
        <Labelled label="Date of the test" required>{(id) => <input id={id} type="date" max={today} value={v.tested_on} onChange={set("tested_on")} />}</Labelled>
        <Labelled label="Tested by" required>{(id) => <input id={id} value={v.tested_by} maxLength={300} onChange={set("tested_by")} />}</Labelled>
        <Labelled label="How it was tested" wide>{(id) => <textarea id={id} rows={2} value={v.how} maxLength={4000} onChange={set("how")} />}</Labelled>
        <Labelled label="Notes, and where the evidence is" wide>{(id) => <textarea id={id} rows={2} value={v.notes} maxLength={4000} onChange={set("notes")} />}</Labelled>
      </div>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !result || !v.tested_by.trim() || !v.tested_on}>{busy ? "Saving…" : result ? `Record as ${result}` : "Record the test"}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}

/** What to ask about a file of scores, the same on every upload. Codes for "no score" would move each result. */
export const NO_SCORE: QuickField = { key: "no_score", label: "Codes that mean no score", length: 100, hint: "For example: -1, 0. Rows with these are left out and counted. Leave it empty if every number is a score." };
export const BAD_MEANS: QuickField = { key: "bad_means", label: "What counts as a bad loan", hint: "For example: 90 days late within 12 months. It is printed with the result." };

/** Runs an upload. When Halvor doubts the numbers, a person can say that they are right. */
const DOUBTS: Record<string, { field: string; say: string }> = { ODD_SCORES: { field: "real_scores", say: "These numbers are real scores. Count them." }, GUESSING: { field: "sure", say: "The column and the direction are right. Save it as it is." }, OLDER: { field: "older", say: "The date is right. This sample is older than the reference." } };
export function useRealScores() {
  const [asked, setAsked] = useState<string[]>([]), [yes, setYes] = useState<string[]>([]);
  const run = async (fn: (extra: Record<string, string>) => Promise<void>) => {
    try { await fn(Object.fromEntries(yes.map((k) => [DOUBTS[k].field, "true"]))); } catch (x) { const k = (x as { code?: string }).code || ""; if (k in DOUBTS && !asked.includes(k)) setAsked([...asked, k]); throw x; }
  };
  const ask = asked.length > 0 && <div className="mi-ticks" style={{ marginTop: 14 }}>{asked.map((k) => <label key={k}><input type="checkbox" checked={yes.includes(k)} onChange={(e) => setYes(e.target.checked ? [...yes, k] : yes.filter((x) => x !== k))} /><span>{DOUBTS[k].say}</span></label>)}</div>;
  return { run, ask };
}
