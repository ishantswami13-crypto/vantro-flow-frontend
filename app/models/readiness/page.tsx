"use client";

// The readiness check: a few questions, a plain result and what to do first.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi, type Readiness, type ReadinessCheck } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const KEY = ["model-inventory", "readiness"];

export default function ReadinessPage() {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.readiness, retry: 1 });
  const qc = useQueryClient();
  const [view, setView] = useState<string | null>(null);
  const d = q.data;
  const shown = view === "new" ? null : d?.checks.find((c) => c.id === view) || d?.checks[0] || null;
  return (
    <ModelsShell title="RBI check" note={<>See where you stand against the RBI&apos;s model risk guidance. It takes about five minutes. For proof behind every answer, do a <Link href="/models/full-review" className="sp-link" style={{ fontSize: "inherit" }}>full review</Link>.</>}
      actions={shown ? <button type="button" className="sp-btn" onClick={() => setView("new")}>Start a new check</button> : undefined}>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && !shown && <Questions d={d} onCancel={d.checks.length ? () => setView(null) : undefined} onSaved={(c) => { qc.setQueryData<Readiness>(KEY, { ...d, checks: [c, ...d.checks] }); setView(c.id); window.scrollTo(0, 0); }} />}
      {d && shown && <Result key={shown.id} c={shown} others={d.checks.filter((c) => c.id !== shown.id)} onOpen={setView} />}
    </ModelsShell>
  );
}

function Questions({ d, onSaved, onCancel }: { d: Readiness; onSaved: (c: ReadinessCheck) => void; onCancel?: () => void }) {
  const [company, setCompany] = useState(d.company);
  const [by, setBy] = useState(lastName);
  const [a, setA] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const list = [...d.who.map((w) => ({ key: w.key, ask: w.ask, options: w.options })), ...d.questions.filter((q) => !q.only || a[q.only] !== "No").map((q) => ({ key: q.key, ask: q.ask, options: d.answers }))];
  const left = list.filter((q) => !a[q.key]).length;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.saveReadiness({ company, answered_by: by, answers: a })); keepName(by); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mi-card" style={{ maxWidth: 820 }}>
      <div className="mi-form" style={{ marginBottom: 18 }}>
        <Labelled label="Company" required>{(id) => <input id={id} value={company} maxLength={300} onChange={(e) => setCompany(e.target.value)} />}</Labelled>
        <Labelled label="Who is answering" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>
      </div>
      {list.map((q) => (
        <div key={q.key} className="mi-q" role="group" aria-label={q.ask}>
          <p>{q.ask}</p>
          <div className="mi-seg">{q.options.map((o) => <button key={o} type="button" aria-pressed={a[q.key] === o} onClick={() => setA({ ...a, [q.key]: o })}>{o}</button>)}</div>
        </div>
      ))}
      <div className="mi-scorebar"><span className="mi-soft" role="status">{left ? `${count(left, "question")} left` : "All answered"}</span><ErrorLine>{err}</ErrorLine>
        <div className="flex gap-2" style={{ marginLeft: "auto" }}>{onCancel && <button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>}<button type="submit" className="sp-go" disabled={busy || left > 0 || !company.trim() || !by.trim()}>{busy ? "Saving…" : "See the result"}</button></div></div>
    </form>
  );
}

function Result({ c, others, onOpen }: { c: ReadinessCheck; others: ReadinessCheck[]; onOpen: (id: string) => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); setErr(null); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); } };
  const { counts, first, rows } = c.result;
  return (
    <>
      <div className="mi-row">
        <p className="mi-soft">{c.company}. Answered by {c.answered_by} on {day(c.on)}.</p>
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("apply", async () => { await modelsApi.applyReadiness(c.id); await qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] }); router.push("/models/gaps"); })}>{busy === "apply" ? "Copying…" : "Copy to the gap tracker"}</button>
          <button type="button" className="sp-go" disabled={!!busy} onClick={() => run("pdf", () => modelsApi.downloadReadiness(c.id))}>{busy === "pdf" ? "Preparing…" : "Download (PDF)"}</button>
        </div>
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-stats">{[[counts.yes, "In place"], [counts.partly, "Partly in place"], [counts.no, "Not in place"], [counts.unsure, "Not sure"]].map(([n, label]) => <div key={label} className="mi-stat" style={{ cursor: "default" }}><b>{n}</b><span>{label}</span></div>)}</div>
      {first.length > 0 && (
        <section className="mi-card" aria-labelledby="mi-first-h">
          <h2 id="mi-first-h" className="mi-h2">What to do first</h2>
          <ol className="mi-hist">{first.map((r, i) => <li key={r.key}>{i + 1}. {r.todo}<div className="mi-soft">Now: {r.answer.toLowerCase()}. RBI paragraph {r.paragraphs}</div></li>)}</ol>
        </section>
      )}
      <section className="mi-card" aria-labelledby="mi-every-h">
        <h2 id="mi-every-h" className="mi-h2">Every answer</h2>
        <ul className="mi-hist">{rows.map((r) => <li key={r.key}><div className="mi-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}><span>{r.ask}</span><span className={`mi-check ${r.answer === "Yes" ? "is-good" : r.answer === "No" ? "is-bad" : ""}`} style={{ whiteSpace: "nowrap" }}>{r.answer}</span></div></li>)}</ul>
        <p className="mi-soft" style={{ marginTop: 12 }}>This is what one person answered. Nobody checked it against documents, and it is not legal advice.</p>
      </section>
      {others.length > 0 && <p className="mi-soft">Other checks: {others.map((o, i) => <span key={o.id}>{i > 0 && ", "}<button type="button" className="sp-link" onClick={() => onOpen(o.id)}>{o.company}, {day(o.on)}</button></span>)}</p>}
    </>
  );
}
