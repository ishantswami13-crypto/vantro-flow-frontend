"use client";

// What changed between two dates, for a committee that last met on the first.
// Up to today, it leads with what a Board asks first: what went wrong, what was
// made easier, what is still open and what was decided.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi, todayIST, type Compared, type Since, type SinceRow } from "@/lib/modelInventory";

const ago = (iso: string, n: number) => new Date(Date.parse(iso) - n * 864e5).toISOString().slice(0, 10);
const KINDS: [Compared["models"][number]["kind"], string][] = [["New", "New"], ["Changed", "Changed"], ["Removed", "Deleted"]];
const PARTS: ["wrong" | "looser" | "undone" | "decided", string, string][] = [["wrong", "What went wrong", "Nothing on record."], ["looser", "What was made easier", "No limit, tier, finding or rule was made easier."], ["undone", "Still open since then", "Nothing that was open on the first day is still open."], ["decided", "What was decided", "No decision on record."]];
const FIRST = 8;
const colour = { bad: "mi-bad", good: "mi-good" };

/** The last whole quarter and the last whole financial year, which in India ends on 31 March. */
function lastSpans(today: string) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)), end = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  const q = Math.floor((m - 1) / 3) * 3, fy = m >= 4 ? y : y - 1;
  return [{ name: "Last quarter", from: end(y, q - 3), to: end(y, q) }, { name: "Last financial year", from: end(fy - 1, 3), to: end(fy, 3) }];
}

export default function ComparePage() {
  const today = todayIST();
  const [from, setFrom] = useState(ago(today, 90));
  const [to, setTo] = useState(today);
  const met = useQuery({ queryKey: ["model-inventory", "meetings"], queryFn: modelsApi.meetings, retry: 1 }), meetings = met.data?.meetings || [];
  // The day of the last meeting on record, until somebody chooses another.
  const chosen = useRef(false), last = meetings[0]?.on;
  useEffect(() => { if (last && !chosen.current) setFrom(last); }, [last]);
  const pick = (v: string) => { chosen.current = true; setFrom(v); };
  const span = (l: { from: string; to: string }) => { pick(l.from); setTo(l.to); };
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ok = (v: string) => /^20\d\d-\d\d-\d\d$/.test(v) && v <= today;
  const valid = ok(from) && ok(to) && from < to;
  const q = useQuery({ queryKey: ["model-inventory", "compare", from, to], queryFn: () => modelsApi.compare(from, to), enabled: valid, retry: 1, staleTime: 0, placeholderData: keepPreviousData });
  const d = q.data;
  const save = async () => {
    setBusy(true); setErr(null);
    try { await modelsApi.downloadCompare(from, to); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <ModelsShell title="What changed" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Everything that changed between two dates, for your next committee or Board meeting. It shows what was recorded by the end of each day.">
      <div className="mi-row" style={{ alignItems: "flex-end" }}>
        <div className="flex gap-4 flex-wrap">
          <div data-not-typed className="mi-field" style={{ width: 180 }}><label htmlFor="mi-from">Since the end of</label><input id="mi-from" type="date" value={from} max={ago(today, 1)} onChange={(e) => pick(e.target.value)} /></div>
          {meetings.length > 0 && <div data-not-typed className="mi-field" style={{ width: 300 }}><label htmlFor="mi-met">Or a meeting on record</label><select id="mi-met" value={meetings.some((m) => m.on === from) ? from : ""} onChange={(e) => e.target.value && pick(e.target.value)}><option value="">Choose</option>{meetings.map((m) => <option key={m.on} value={m.on}>{day(m.on)}: {m.what}</option>)}</select></div>}
          <div data-not-typed className="mi-field" style={{ width: 180 }}><label htmlFor="mi-to">Until the end of</label><input id="mi-to" type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        <button type="button" className="sp-btn" disabled={busy || !valid || !d || q.isPlaceholderData} onClick={save}>{busy ? "Making the PDF…" : "Every change (PDF)"}</button>
      </div>
      <div className="flex gap-4 flex-wrap">{lastSpans(today).map((l) => <button key={l.name} type="button" className="sp-link" aria-pressed={from === l.from && to === l.to} onClick={() => span(l)}>{l.name}</button>)}</div>
      <ErrorLine>{err || (from && to && !valid ? "The first date must be before the second, and neither may be in the future." : null)}</ErrorLine>
      {valid && to === today && <SinceCard from={from} />}
      {q.isLoading && valid && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && !q.isError && (
        <>
          {d.first && d.from < d.first && <p className="mi-text">Your record starts on {day(d.first)}, so nothing was held on the first date and everything counts as new.</p>}
          <div className="mi-card">
            <table className="mi-was">
              <thead><tr><th scope="col">In numbers</th><th scope="col">{day(d.from)}</th><th scope="col">{day(d.to)}</th></tr></thead>
              <tbody>{d.totals.map((t) => <tr key={t.measure}><th scope="row">{t.measure}</th><td>{t.was}</td><td className={!t.better || t.now === t.was ? undefined : (t.now - t.was) * t.better > 0 ? "mi-good" : "mi-bad"}><b>{t.now}</b></td></tr>)}</tbody>
            </table>
          </div>
          {KINDS.map(([kind, title]) => {
            const list = d.models.filter((m) => m.kind === kind);
            return list.length > 0 && (
              <section key={kind} className="mi-card" aria-label={title}>
                <h2 className="mi-h2">{title}, {list.length}</h2>
                {list.map((m) => (
                  <div key={m.id} className="mi-diff">
                    <div>{kind === "Removed" ? <b>{m.name}</b> : <Link href={`/models/${m.id}`} className="mi-name">{m.name}</Link>}<span className="mi-sub">{m.model_ref}</span></div>
                    <ul>{m.lines.map((l, i) => <li key={i} className={l.tone ? colour[l.tone] : undefined}>{l.text}</li>)}</ul>
                  </div>
                ))}
              </section>
            );
          })}
          <p className="mi-soft" role="status">{d.models.length === 0 ? "Nothing changed between these dates." : `${count(d.same, "other entry", "other entries")} did not change.`} A point can also appear only because a due date passed.</p>
        </>
      )}
    </ModelsShell>
  );
}

function SinceCard({ from }: { from: string }) {
  const q = useQuery({ queryKey: ["model-inventory", "since", from], queryFn: () => modelsApi.since(from), retry: 1, staleTime: 0, placeholderData: keepPreviousData }), d = q.data;
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const save = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadSince(from); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  if (q.isError) return <LoadProblem error={q.error} retry={() => q.refetch()} />;
  if (!d) return <p className="mi-soft" role="status">Loading…</p>;
  return (
    <section className="mi-card" aria-labelledby="mi-since-h">
      <div className="mi-row"><h2 id="mi-since-h" className="mi-h2">{d.met ? `Since the last meeting, ${day(d.from)}` : `Since ${day(d.from)}`}</h2><button type="button" className="sp-go" disabled={busy || q.isPlaceholderData} onClick={save}>{busy ? "Making the PDF…" : "Two pages for the Board (PDF)"}</button></div>
      <ErrorLine>{err}</ErrorLine>
      {PARTS.map(([key, title, none]) => <Part key={`${key} ${from}`} title={title} none={key === "undone" && d.first && d.from < d.first ? "Not known. Your record starts after the first date." : none} rows={d[key as keyof Pick<Since, "wrong" | "looser" | "undone" | "decided">]} bad={key !== "decided"} />)}
    </section>
  );
}

function Part({ title, none, rows, bad }: { title: string; none: string; rows: SinceRow[]; bad: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <div className="mi-group">
      <h3 className="mi-h3">{title}{rows.length > 0 && `, ${rows.length}`}</h3>
      {!rows.length && <p className="mi-text">{none}</p>}
      <ul className="mi-hist">{(all ? rows : rows.slice(0, FIRST)).map((r, i) => (
        <li key={i}><b className={bad ? "mi-bad" : undefined} style={{ fontWeight: 500 }}>{r.what}</b>{r.model && `, ${r.model.name} (${r.model.model_ref})`}{r.n ? `, ${count(r.n, "model")}` : ""}<p className="mi-text" style={{ marginTop: 3 }}>{r.text}</p>{r.on && <div className="mi-soft">{day(r.on)}</div>}</li>
      ))}</ul>
      {rows.length > FIRST && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show all {rows.length}</button>}
    </div>
  );
}
