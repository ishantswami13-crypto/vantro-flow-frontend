"use client";

// The inventory as it had been recorded by the end of a past date.

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelRow, ModelRowHead, ModelsShell } from "@/components/models/ui";
import { count, day, modelsApi } from "@/lib/modelInventory";

const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function AsOfPage() {
  const today = todayIST();
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const valid = /^20\d\d-\d\d-\d\d$/.test(date) && date <= today;
  const q = useQuery({ queryKey: ["model-inventory", "as-of", date], queryFn: () => modelsApi.asOf(date), enabled: valid, retry: 1, staleTime: 0, placeholderData: keepPreviousData });
  const d = q.data;
  const save = async () => {
    setBusy(true); setErr(null);
    try { await modelsApi.downloadAsOf(date); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <ModelsShell title="Inventory on a past date" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="What Halvor held at the end of the day you choose, for an auditor or a supervisor. Something typed in later is not shown, even if it happened earlier.">
      <div className="mi-row" style={{ alignItems: "flex-end" }}>
        <div className="mi-field" style={{ width: 200 }}><label htmlFor="mi-as-of">Date</label><input id="mi-as-of" type="date" value={date} min={d?.first || undefined} max={today} onChange={(e) => setDate(e.target.value)} /></div>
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
    </ModelsShell>
  );
}
