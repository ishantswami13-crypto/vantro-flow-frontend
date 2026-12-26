"use client";

// What changed between two dates, for a committee that last met on the first.

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi, todayIST, type Compared } from "@/lib/modelInventory";

const ago = (iso: string, n: number) => new Date(Date.parse(iso) - n * 864e5).toISOString().slice(0, 10);
const KINDS: [Compared["models"][number]["kind"], string][] = [["New", "New"], ["Changed", "Changed"], ["Removed", "Deleted"]];
const colour = { bad: "mi-bad", good: "mi-good" };

export default function ComparePage() {
  const today = todayIST();
  const [from, setFrom] = useState(ago(today, 90));
  const [to, setTo] = useState(today);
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
          <div data-not-typed className="mi-field" style={{ width: 180 }}><label htmlFor="mi-from">Since the end of</label><input id="mi-from" type="date" value={from} max={ago(today, 1)} onChange={(e) => setFrom(e.target.value)} /></div>
          <div data-not-typed className="mi-field" style={{ width: 180 }}><label htmlFor="mi-to">Until the end of</label><input id="mi-to" type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        <button type="button" className="sp-go" disabled={busy || !valid || !d || q.isPlaceholderData} onClick={save}>{busy ? "Making the PDF…" : "Download (PDF)"}</button>
      </div>
      <ErrorLine>{err || (from && to && !valid ? "The first date must be before the second, and neither may be in the future." : null)}</ErrorLine>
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
