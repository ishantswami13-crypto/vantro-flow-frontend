"use client";

// Which entries already run, all on one screen. An entry that was only listed
// says nothing about what is late or missing, so this is the first answer
// Halvor needs. It states a fact and approves nothing.

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { NeedsLevel } from "@/components/models/level";
import { ErrorLine, Labelled, LoadProblem, ModelsShell, SavedNames } from "@/components/models/ui";
import { can, count, modelsApi, useOverview, type InUseRow, type Model } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const ANSWERS = [["yes", "It runs today"], ["no", "Not yet"], ["gone", "No longer used"]] as const;
type Draft = Partial<Omit<InUseRow, "id">>;

export default function InUsePage() {
  const q = useOverview(), qc = useQueryClient();
  const [v, setV] = useState<Record<string, Draft>>({});
  const [by, setBy] = useState(lastName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ live: number; waits: number; other: number } | null>(null);
  const d = q.data, list = (d?.models || []).filter((m) => m.status === "To confirm" && !m.go_live.ask);
  const asked = (d?.models || []).filter((m) => m.status === "To confirm" && m.go_live.ask).length;
  const put = (id: string, x: Draft) => setV((old) => ({ ...old, [id]: { ...old[id], ...x } }));
  const answered = list.filter((m) => v[m.id]?.answer), editor = can(d?.access, "Editor"), approver = can(d?.access, "Approver");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setDone(null);
    try {
      const r = await modelsApi.sayInUse({ done_by: by, rows: answered.map((m) => { const x = v[m.id]; return { id: m.id, answer: x.answer!, owner: x.owner || undefined, ...(x.answer === "yes" && { since: x.since || undefined, validated: x.validated || undefined }) }; }) });
      keepName(by);
      for (const k of ["model-inventory", "model-inventory-gaps", "model-inventory-points"]) await qc.invalidateQueries({ queryKey: [k] });
      setV({}); setDone(r); window.scrollTo(0, 0);
    } catch (x) { setErr((x as Error).message); if ((x as { code?: string }).code === "STATE_CHANGED") q.refetch(); } finally { setBusy(false); }
  };

  return (
    <ModelsShell title="What already runs" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Say which entries are in use today. Until then Halvor cannot tell what is late or missing on them. This approves nothing: a model that runs shows as live without approval until someone decides on it.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {done && (
        <section className="mi-card" role="status" style={{ maxWidth: 1000 }}>
          <h2 className="mi-h2">Saved</h2>
          <p className="mi-text" style={{ marginTop: 6 }}>{[done.live && `${count(done.live, "entry", "entries")} now ${done.live === 1 ? "shows" : "show"} as live`, done.waits && `${count(done.waits, "entry waits", "entries wait")} for an Approver to confirm`, done.other && `${count(done.other, "entry is", "entries are")} not in use`].filter(Boolean).join(", ")}.</p>
          <div className="mi-buttons"><Link href="/models/scoring" className="sp-go">Score the models</Link><Link href="/models" className="sp-btn">See the inventory</Link></div>
        </section>
      )}
      {d && !editor && <NeedsLevel access={d.access} need="Editor" what="say what is in use" />}
      {d && editor && !list.length && !done && <section className="mi-card" style={{ maxWidth: 1000 }}><h2 className="mi-h2">Every entry has an answer</h2><p className="mi-text" style={{ marginTop: 6 }}>{asked > 0 ? `${count(asked, "entry waits", "entries wait")} for an Approver. ` : ""}Nothing else is marked &ldquo;To confirm&rdquo;.</p></section>}
      {d && editor && list.length > 0 && (
        <form onSubmit={save} className="mi-card" style={{ maxWidth: 1000 }}>
          <SavedNames />
          <div className="mi-row" style={{ marginBottom: 10 }}>
            <h2 className="mi-h2">{count(list.length, "entry", "entries")} to answer</h2>
            {list.length > 1 && <button type="button" className="sp-btn" onClick={() => setV(Object.fromEntries(list.map((m) => [m.id, { ...v[m.id], answer: v[m.id]?.answer || "yes" }])))}>The rest all run today</button>}
          </div>
          <ul className="mi-bulk">{list.map((m) => <Entry key={m.id} m={m} x={v[m.id] || {}} today={d.today} put={(x) => put(m.id, x)} />)}</ul>
          <div className="mi-form" style={{ marginTop: 16 }}><Labelled label="Your name" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled></div>
          {!approver && <p className="mi-soft" style={{ marginTop: 10 }}>You are an Editor, so a model that runs waits here for an Approver to confirm it.</p>}
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !answered.length || !by.trim()}>{busy ? "Saving…" : `Save ${count(answered.length, "answer")}`}</button><ErrorLine>{err}</ErrorLine></div>
        </form>
      )}
    </ModelsShell>
  );
}

function Entry({ m, x, today, put }: { m: Model; x: Draft; today: string; put: (x: Draft) => void }) {
  return (
    <li>
      <div className="min-w-0"><Link href={`/models/${m.id}`} className="mi-name">{m.name}</Link><span className="mi-sub">{[m.model_ref, m.vendor, m.claimed_tier && `${m.claimed_tier} in your own list`, m.kind === "Rule" && "fixed rule"].filter(Boolean).join(" · ")}</span></div>
      <div className="mi-seg" role="group" aria-label={`${m.name}: is it in use`}>{ANSWERS.map(([k, label]) => <button key={k} type="button" aria-pressed={x.answer === k} onClick={() => put({ answer: x.answer === k ? undefined : k })}>{label}</button>)}</div>
      {x.answer === "yes" && (
        <div className="mi-form mi-three">
          {!m.commissioned_on && <Labelled label="In use since">{(id) => <input id={id} type="date" max={today} value={x.since || ""} onChange={(e) => put({ since: e.target.value })} />}</Labelled>}
          {m.kind !== "Rule" && !m.last_validated_on && <Labelled label="Last validated on" hint="Leave it empty if nobody has.">{(id) => <input id={id} type="date" max={today} value={x.validated || ""} onChange={(e) => put({ validated: e.target.value })} />}</Labelled>}
          {!m.owner && <Labelled label="Owner">{(id) => <input id={id} list="mi-people" value={x.owner || ""} maxLength={300} onChange={(e) => put({ owner: e.target.value })} />}</Labelled>}
        </div>
      )}
    </li>
  );
}
