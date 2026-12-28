"use client";

// The inventory as it had been recorded by the end of a past date.

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelRow, ModelRowHead, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi, todayIST } from "@/lib/modelInventory";

export default function AsOfPage() {
  const today = todayIST();
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [from, setFrom] = useState(`${Number(today.slice(0, 4)) - 1}${today.slice(4)}`.replace("02-29", "02-28"));
  const [to, setTo] = useState(today);
  const [writing, setWriting] = useState(false);
  const [errHistory, setErrHistory] = useState<string | null>(null);
  const valid = /^20\d\d-\d\d-\d\d$/.test(date) && date <= today;
  const q = useQuery({ queryKey: ["model-inventory", "as-of", date], queryFn: () => modelsApi.asOf(date), enabled: valid, retry: 1, staleTime: 0, placeholderData: keepPreviousData });
  const d = q.data;
  const save = async () => {
    setBusy(true); setErr(null);
    try { await modelsApi.downloadAsOf(date); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const right = [from, to].every((x) => /^20\d\d-\d\d-\d\d$/.test(x)) && from <= to;
  const history = async () => {
    setWriting(true); setErrHistory(null);
    try { await modelsApi.downloadHistory(from, to); } catch (e) { setErrHistory((e as Error).message); } finally { setWriting(false); }
  };
  return (
    <ModelsShell title="Inventory on a past date" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="What Halvor held at the end of the day you choose, for an auditor or a supervisor. Something typed in later is not shown, even if it happened earlier.">
      <div className="mi-row" style={{ alignItems: "flex-end" }}>
        <div data-not-typed className="mi-field" style={{ width: 200 }}><label htmlFor="mi-as-of">Date</label><input id="mi-as-of" type="date" value={date} min={d?.first || undefined} max={today} onChange={(e) => setDate(e.target.value)} /></div>
        <button type="button" className="sp-go" disabled={busy || !valid || !d?.models.length || q.isPlaceholderData} onClick={save}>{busy ? "Preparing…" : "Download (Excel)"}</button>
      </div>
      <ErrorLine>{err || (date && !valid ? "Choose a date, today or earlier." : null)}</ErrorLine>
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && !q.isError && (
        <>
          <span className="mi-soft" role="status">{count(d.models.length, "entry", "entries")} on {day(d.date)}{d.first ? `. Your record starts on ${day(d.first)}.` : ""}</span>
          {d.models.length > 0 && <div className="mi-table"><ModelRowHead />{d.models.map((m) => <ModelRow key={m.id} m={m} link={false} />)}</div>}
        </>
      )}
      <section className="mi-card" aria-labelledby="mi-history">
        <h2 id="mi-history" className="mi-h2">Everything that was written down between two days</h2>
        <p className="mi-soft">One line for each step on every model, deleted ones too, with who was signed in and its place in the record that shows changes. For an internal auditor or a supervisor.</p>
        <div className="mi-row" style={{ alignItems: "flex-end" }}>
          <div data-not-typed className="mi-field" style={{ width: 170 }}><label htmlFor="mi-h-from">From</label><input id="mi-h-from" type="date" value={from} max={to || today} onChange={(e) => setFrom(e.target.value)} /></div>
          <div data-not-typed className="mi-field" style={{ width: 170 }}><label htmlFor="mi-h-to">Up to and including</label><input id="mi-h-to" type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} /></div>
          <button type="button" className="sp-btn" disabled={writing || !right} onClick={history}>{writing ? "Preparing…" : "Download the history (Excel)"}</button>
        </div>
        <ErrorLine>{errHistory || (!right ? "Choose a first day that is not after the last one." : null)}</ErrorLine>
      </section>
    </ModelsShell>
  );
}
