"use client";

// A switch-off drill with a clock: start it, write down what happens, stop it,
// answer three questions. The server keeps the time, so a closed laptop or a
// reload loses nothing. The people in the room switch the model off.

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ASKS, YesNo } from "@/components/models/forms";
import { FileList } from "@/components/models/proof";
import { ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { can, day, modelsApi, stamp, useOverview, type Drill, type DrillsView } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const KEY = ["model-inventory-drills"];
const WORD: Record<string, string> = { Pass: "Passed", Partly: "Partly passed", Fail: "Not passed" };
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return `${h ? `${h}:` : ""}${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });

export default function DrillsPage() {
  return <Suspense><Drills /></Suspense>;
}

function Drills() {
  const q = useQuery({ queryKey: KEY, queryFn: async () => { const v = await modelsApi.drills(); return { ...v, ahead: Date.parse(v.now) - Date.now() }; }, retry: 1 });
  const access = useOverview().data?.access, asked = useSearchParams().get("model") || "";
  const qc = useQueryClient();
  const d = q.data, editor = !access || can(access, "Editor");
  const saved = (v: DrillsView) => {
    qc.setQueryData(KEY, { ...v, ahead: Date.parse(v.now) - Date.now() });
    qc.invalidateQueries({ queryKey: ["model-inventory"] });
    qc.invalidateQueries({ queryKey: ["model-inventory-points"] });
  };
  const running = d?.drills.filter((x) => x.state === "Running" || x.state === "Stopped") || [], ended = d?.drills.filter((x) => x.state === "Finished" || x.state === "Cancelled") || [];
  return (
    <ModelsShell title="Switch-off drills" note="Practise switching a model off, and keep proof of how long it took. Halvor runs the clock. Your team turns the model off.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          {running.map((x) => <Running key={x.id} x={x} ahead={d.ahead} editor={editor} onSaved={saved} onStale={() => q.refetch()} />)}
          {editor && <Start d={d} asked={asked} busyWith={new Set(running.map((x) => x.model_id))} onSaved={saved} />}
          <section aria-labelledby="mi-dr-h">
            <h2 id="mi-dr-h" className="mi-h2" style={{ marginBottom: 12 }}>Records</h2>
            {ended.length ? <>{ended.map((x) => <Record key={x.id} x={x} />)}{d?.more && <p className="mi-soft" style={{ marginTop: 10 }}>The newest 500 drills are shown here. Older ones are on the page of each model.</p>}</> : <p className="mi-soft">No drills yet. The record of each one stays here, and nobody can change it later.</p>}
          </section>
          <p className="mi-soft">Paragraph 50(ii) of the RBI guidance asks you to test that switching off works. It gives no number of minutes, so the target is yours.</p>
        </>
      )}
    </ModelsShell>
  );
}

function Start({ d, asked, busyWith, onSaved }: { d: DrillsView; asked: string; busyWith: Set<string>; onSaved: (v: DrillsView) => void }) {
  const free = d.models.filter((m) => !busyWith.has(m.id));
  const [v, setV] = useState({ model: asked, place: d.places[0], target_minutes: "15", started_by: lastName() });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const m = free.find((x) => x.id === v.model);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.startDrill(v.model, { place: v.place, target_minutes: v.target_minutes, started_by: v.started_by })); keepName(v.started_by); setV({ ...v, model: "" }); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  if (!d.models.length) return <p className="mi-text">Add a model first, on <Link href="/models/points" className="sp-link">the RBI check</Link>.</p>;
  return (
    <form className="mi-card" onSubmit={go}>
      <h2 className="mi-h2" style={{ marginBottom: 16 }}>Start a drill</h2>
      <div className="mi-form">
        <Labelled label="Model" required>{(id) => <select id={id} value={m ? v.model : ""} onChange={(e) => setV({ ...v, model: e.target.value })}><option value="">Choose</option>{free.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.model_ref})</option>)}</select>}</Labelled>
        <Labelled label="Where" required>{(id) => <select id={id} value={v.place} onChange={(e) => setV({ ...v, place: e.target.value })}>{d.places.map((p) => <option key={p}>{p}</option>)}</select>}</Labelled>
        <Labelled label="Target, in minutes" hint="Your own limit. Leave it empty for none.">{(id) => <input id={id} type="number" min={1} max={10080} step={1} value={v.target_minutes} onChange={(e) => setV({ ...v, target_minutes: e.target.value })} />}</Labelled>
        <Labelled label="Your name" required>{(id) => <input id={id} value={v.started_by} maxLength={300} onChange={(e) => setV({ ...v, started_by: e.target.value })} />}</Labelled>
      </div>
      {m && <p className="mi-soft" style={{ marginTop: 14 }}>Who may switch it off: {m.switch_off_by || "nobody is named yet"}. What takes over: {m.fallback || "nothing is written down yet"}. {m.last_passed_on ? `Last passed on ${day(m.last_passed_on)}.` : "It never passed a drill."}</p>}
      {v.place === "Live system" && <p className="mi-error" style={{ marginTop: 10 }}>On the live system, real customers lose this model while the drill runs. Check that what takes over is ready.</p>}
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !m || !v.started_by.trim()}>{busy ? "Starting…" : "Start the clock"}</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}

function Running({ x, ahead, editor, onSaved, onStale }: { x: Drill; ahead: number; editor: boolean; onSaved: (v: DrillsView) => void; onStale: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [note, setNote] = useState("");
  const [ending, setEnding] = useState<"missed" | "cancel" | null>(null);
  const [yn, setYn] = useState<Record<string, boolean | null>>({ nothing_calls: null, fallback_worked: null });
  const [by, setBy] = useState(x.started_by);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stopped = x.state === "Stopped";
  useEffect(() => { if (stopped) return; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [stopped]);
  const ms = (stopped ? Date.parse(x.stopped_at!) : now + ahead) - Date.parse(x.created_at), late = !!x.target_minutes && ms > x.target_minutes * 60000;
  const send = async (body: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.drillStep(x.id, body)); setNote(""); return true; } catch (e) { setErr((e as Error).message); if ((e as { status?: number }).status === 409) onStale(); return false; } finally { setBusy(false); }
  };
  const asks = ASKS.filter(([k]) => k !== "stopped");
  const finish = (e: React.FormEvent) => { e.preventDefault(); send({ kind: "Finished", ...(stopped ? { stopped: true, ...yn } : { stopped: false, nothing_calls: false, fallback_worked: yn.fallback_worked }), done_by: by, note }); };
  return (
    <section className="mi-card mi-drill" aria-label={`Drill on ${x.name}`}>
      <div className="mi-row">
        <div className="min-w-0"><h2 className="mi-h2">{x.name}</h2><p className="mi-soft">{x.place}, started {stamp(x.created_at)} by {x.started_by}</p></div>
        <div style={{ textAlign: "right" }}><div className={`mi-clock ${late ? "mi-bad" : ""}`} role="timer" aria-label="Time since the start">{clock(ms)}</div><p className="mi-soft">{stopped ? "Clock stopped" : "Running"}{x.target_minutes ? `. Target ${x.target_minutes} min${late ? ", passed" : ""}` : ""}</p></div>
      </div>
      <Steps x={x} />
      {editor && !stopped && !ending && (
        <>
          <form className="mi-filters" style={{ marginTop: 16 }} onSubmit={(e) => { e.preventDefault(); send({ kind: "Note", note }); }}>
            <input className="mi-search" style={{ maxWidth: "none" }} value={note} maxLength={2000} placeholder="What just happened? For example: setting turned off" aria-label="What just happened" onChange={(e) => setNote(e.target.value)} />
            <button type="submit" className="sp-btn" disabled={busy || !note.trim()}>Write it down</button>
          </form>
          <div className="mi-buttons">
            <button type="button" className="sp-go" disabled={busy} onClick={() => send({ kind: "Stopped" })}>It has stopped</button>
            <button type="button" className="sp-btn" onClick={() => setEnding("missed")}>We could not stop it</button>
            <button type="button" className="sp-link" onClick={() => setEnding("cancel")}>Cancel the drill</button>
          </div>
        </>
      )}
      {editor && ending === "cancel" && <div className="mi-decide"><p className="mi-text">Cancel it? The record will say that it was cancelled, and it will not count as a test.</p><div className="mi-buttons"><button type="button" className="sp-go" disabled={busy} onClick={() => send({ kind: "Cancelled" })}>Yes, cancel it</button><button type="button" className="sp-btn" onClick={() => setEnding(null)}>Keep going</button></div></div>}
      {editor && (stopped || ending === "missed") && (
        <form className="mi-decide" onSubmit={finish}>
          <div className="mi-form">
            {asks.filter(([k]) => stopped || k === "fallback_worked").map(([k, ask]) => <YesNo key={k} label={ask} value={yn[k]} onChange={(b) => setYn({ ...yn, [k]: b })} />)}
            <Labelled label="Who checked" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>
            <Labelled label="What the drill showed" wide>{(id) => <textarea id={id} rows={2} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />}</Labelled>
          </div>
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !by.trim() || yn.fallback_worked === null || (stopped && yn.nothing_calls === null)}>{busy ? "Saving…" : "Save the record"}</button>{!stopped && <button type="button" className="sp-btn" onClick={() => setEnding(null)}>Back to the clock</button>}</div>
        </form>
      )}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

/** What happened, with the time in India and the minute of the drill. */
function Steps({ x }: { x: Drill }) {
  const lines = [{ at: x.created_at, minute: 0, text: "Clock started" }, ...x.steps.map((s) => ({ at: s.created_at, minute: s.minute, text: s.kind === "Note" ? s.note : s.kind === "Stopped" ? "The model stopped" : s.kind === "Cancelled" ? "Cancelled" : `Checked by ${s.done_by}` }))];
  return <ol className="mi-log">{lines.map((l, i) => <li key={i}><span className="mi-para">{time(l.at)}</span><span className="mi-para">{l.minute} min</span><span>{l.text}</span></li>)}</ol>;
}

function Record({ x }: { x: Drill }) {
  const qc = useQueryClient(), access = useOverview().data?.access;
  const end = x.steps.find((s) => s.kind === "Finished");
  return (
    <article className="mi-card" style={{ marginBottom: 14 }} aria-label={`Drill record for ${x.name}`}>
      <div className="mi-row" style={{ alignItems: "flex-start" }}>
        <div className="min-w-0"><h3 className="mi-h2"><Link href={`/models/${x.model_id}?tab=switch`}>{x.name}</Link></h3><p className="mi-soft">{stamp(x.created_at)}, {x.place.toLowerCase()}, started by {x.started_by}</p></div>
        <div className="mi-drill-end">
          <span className={`mi-check ${x.result === "Pass" ? "is-good" : x.result ? "is-bad" : ""}`}>{x.result ? WORD[x.result] : "Cancelled"}</span>
          {x.result && <p className="mi-text">{x.minutes === null ? "It did not stop" : x.minutes < 1 ? "Stopped in under a minute" : `Stopped in ${x.minutes} min`}{x.target_minutes ? `, target ${x.target_minutes} min` : ""}</p>}
        </div>
      </div>
      <Steps x={x} />
      {end && <p className="mi-soft" style={{ marginTop: 10 }}>{[end.nothing_calls === false && end.stopped && "Something still called it.", end.fallback_worked === false && "The fallback did not work.", end.note].filter(Boolean).join(" ") || "Nothing still called it, and the fallback worked."}</p>}
      {x.state === "Finished" && <FileList files={x.proofs} access={access} what="Attach the drill record or a sign-off" onAdd={(f, v) => modelsApi.addProof(x.model_id, f, { ...v, about: "drill", ref_id: x.id })} onSaved={() => { qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ["model-inventory"] }); }} />}
    </article>
  );
}
