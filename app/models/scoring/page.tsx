"use client";

// The risk scores of many models at once: one question at a time, answered for
// up to twelve models, the ones that matter most first. The server works out
// each tier, and a person still approves it.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { NeedsLevel } from "@/components/models/level";
import { ErrorLine, Labelled, LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { can, count, modelsApi, previewScore, useOverview, type Model } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const MOST = 12, KEPT = "halvor_scoring";
type Answers = Record<string, (number | null)[]>;
/** Answers stay in this window until they are saved, so a wrong click or a reload loses nothing. */
const kept = (): Answers => { try { return JSON.parse(sessionStorage.getItem(KEPT) || "{}"); } catch { return {}; } };
const keep = (a: Answers) => { try { sessionStorage.setItem(KEPT, JSON.stringify(a)); } catch { /* storage off */ } };
/** High in the lender's own list first, then those that run. */
const weight = (m: Model) => (m.claimed_tier ? { High: 0, Medium: 2, Low: 4 }[m.claimed_tier] : 2) + (m.status.startsWith("Live") ? 0 : 1);

export default function ScoringPage() {
  const q = useOverview(), qc = useQueryClient();
  const [v, setV] = useState<Answers>({});
  const [at, setAt] = useState(0);
  const [out, setOut] = useState<string[]>([]);
  const [by, setBy] = useState(lastName);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  useEffect(() => { setV(kept()); }, []);

  const d = q.data, factors = d?.lists.factors || [];
  const waiting = (d?.models || []).filter((m) => m.kind !== "Rule" && m.status !== "Decommissioned" && !m.scores);
  const list = waiting.filter((m) => !out.includes(m.id)).sort((a, b) => weight(a) - weight(b)).slice(0, MOST);
  const of = (id: string) => v[id] || factors.map(() => null);
  const change = (next: Answers) => { setV(next); keep(next); };
  const put = (ids: string[], n: number) => change({ ...v, ...Object.fromEntries(ids.map((id) => [id, of(id).map((x, i) => (i === at ? n : x))])) });
  const whole = list.filter((m) => of(m.id).every((x) => x !== null)), f = factors[at], last = at >= factors.length;
  const go = (n: number) => { setAt(n); setErr(null); document.getElementById("mi-ask-one")?.scrollIntoView({ block: "nearest" }); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    let next = v, n = 0;
    try {
      for (const m of whole) {
        await modelsApi.score(m.id, { scores: next[m.id] as number[], scored_by: by, score_note: note });
        n++;
        next = Object.fromEntries(Object.entries(next).filter(([id]) => id !== m.id));
        change(next);
      }
      keepName(by); setAt(0); setNote("");
    } catch (x) { setErr(`${n ? `${count(n, "model")} saved. Then: ` : ""}${(x as Error).message}`); }
    setDone(done + n); setBusy(false);
    for (const k of ["model-inventory", "model-inventory-gaps", "model-inventory-points"]) qc.invalidateQueries({ queryKey: [k] });
  };

  return (
    <ModelsShell title="Score several models" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Eleven questions, each one answered for all models before the next. If you are between two answers, take the higher one. A person still approves every tier.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {done > 0 && <p className="mi-text" role="status">{count(done, "model")} scored. {waiting.length ? "" : "Nothing is left to score. "}<Link href="/models/many?do=tier" className="sp-link" style={{ fontSize: "inherit" }}>See which tiers wait for approval</Link></p>}
      {d && !can(d.access, "Editor") && <NeedsLevel access={d.access} need="Editor" what="score models" />}
      {d && can(d.access, "Editor") && !list.length && !done && <section className="mi-card" style={{ maxWidth: 1000 }}><h2 className="mi-h2">Nothing to score</h2><p className="mi-text" style={{ marginTop: 6 }}>Every model in use has a score. Fixed rules do not need one.</p></section>}
      {d && can(d.access, "Editor") && list.length > 0 && (
        <form id="mi-ask-one" onSubmit={save} className="mi-card" style={{ maxWidth: 1000 }}>
          {!last ? (
            <>
              <p className="mi-soft">Question {at + 1} of {factors.length}, {f.group.toLowerCase()}{waiting.length > list.length + out.length ? `. These are the first ${list.length} of ${waiting.length} models, the most important on top` : ""}.</p>
              <h2 className="mi-h2" style={{ marginTop: 4 }}>{f.name}</h2>
              {d!.settings.meanings?.[f.name] && <p className="mi-text" style={{ marginTop: 8, whiteSpace: "pre-line" }}>In your company: {d!.settings.meanings[f.name]}</p>}
              <div className="mi-scale">{f.levels.map((t, k) => <div key={t}><b>{k + 1}</b>{t}</div>)}</div>
              <ul className="mi-bulk">
                {list.map((m) => (
                  <li key={m.id}>
                    <div className="min-w-0"><span className="mi-name">{m.name}</span><span className="mi-sub">{[m.model_ref, m.model_type, m.claimed_tier && `${m.claimed_tier} in your own list`].filter(Boolean).join(" · ")} <button type="button" className="sp-link" onClick={() => setOut([...out, m.id])} aria-label={`Leave out ${m.name}`}>Leave out</button></span></div>
                    <div className="mi-seg is-scale" role="group" aria-label={`${f.name}: ${m.name}`}>{f.levels.map((t, k) => <button key={t} type="button" title={t} aria-label={`${k + 1}, ${t}`} aria-pressed={of(m.id)[at] === k + 1} onClick={() => put([m.id], k + 1)}>{k + 1}</button>)}</div>
                  </li>
                ))}
              </ul>
              {list.length > 1 && <p className="mi-soft" style={{ marginTop: 10 }}>The same for the rest: {f.levels.map((t, k) => <button key={t} type="button" className="sp-link" style={{ marginRight: 12 }} aria-label={`The rest are ${k + 1}, ${t}`} onClick={() => put(list.filter((m) => of(m.id)[at] === null).map((m) => m.id), k + 1)}>{k + 1}</button>)}</p>}
            </>
          ) : (
            <>
              <h2 className="mi-h2">{whole.length === list.length ? `${count(list.length, "model")} ready` : `${whole.length} of ${count(list.length, "model")} ready`}</h2>
              <ul className="mi-bulk" style={{ marginTop: 12 }}>
                {list.map((m) => { const now = previewScore(of(m.id), factors, d.settings), left = of(m.id).findIndex((x) => x === null); return (
                  <li key={m.id}><div className="min-w-0"><span className="mi-name">{m.name}</span><span className="mi-sub">{[m.model_ref, m.claimed_tier && `${m.claimed_tier} in your own list`].filter(Boolean).join(" · ")}</span></div>
                    {now ? <div className="flex items-center gap-3"><span className="mi-soft">{now.score} of 100</span><TierTag tier={now.tier} approved={false} /></div> : <button type="button" className="sp-link" onClick={() => go(left)}>Question {left + 1} is open</button>}</li>); })}
              </ul>
              <div className="mi-form" style={{ marginTop: 16 }}>
                <Labelled label="Your name" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>
                <Labelled label="Why these scores" hint="Kept with each of these models.">{(id) => <textarea id={id} rows={1} value={note} maxLength={4000} onChange={(e) => setNote(e.target.value)} />}</Labelled>
              </div>
            </>
          )}
          <div className="mi-buttons">
            {at > 0 && <button type="button" className="sp-btn" onClick={() => go(at - 1)}>Back</button>}
            {/* Keys, or the click that opens the result would press the save button that takes its place. */}
            {!last ? <button key="next" type="button" className="sp-go" onClick={() => go(at + 1)}>{at + 1 === factors.length ? "See the result" : "Next question"}</button>
              : <button key="save" type="submit" className="sp-go" disabled={busy || !whole.length || !by.trim()}>{busy ? "Saving…" : `Save ${count(whole.length, "score")}`}</button>}
            {!last && list.some((m) => of(m.id)[at] === null) && <span className="mi-soft">{list.filter((m) => of(m.id)[at] === null).length} still to choose</span>}
            <ErrorLine>{err}</ErrorLine>
          </div>
        </form>
      )}
    </ModelsShell>
  );
}
