"use client";

// Import a filled-in workbook in two steps: choose the file, read exactly what
// would change, then save. Nothing is saved by choosing a file.

import { useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { DownloadButton, ErrorLine, ModelsShell } from "@/components/models/ui";
import { count, modelsApi, useOverview, type ImportPreview } from "@/lib/modelInventory";

const ACTION = { new: "New", update: "Changes", same: "No change" };

export default function ImportPage() {
  const qc = useQueryClient();
  const overview = useOverview();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [p, setP] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const label = (k: string) => overview.data?.lists.fields.find((f) => f.key === k)?.label || k;

  const read = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy(true); setErr(null); setP(null); setFile(f);
    try { setP(await modelsApi.importFile(f)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const save = async () => {
    if (!file || !p?.fingerprint) return;
    setBusy(true); setErr(null);
    try { setP(await modelsApi.importFile(file, p.fingerprint)); qc.invalidateQueries({ queryKey: ["model-inventory"] }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const nothing = !!p && !p.counts.new && !p.counts.update && !p.settings && !p.gaps && !p.tests;
  const parts = p ? [p.counts.new && count(p.counts.new, "new model"), p.counts.update && `${count(p.counts.update, "model")} to update`, p.counts.same && `${p.counts.same} with no change`, p.counts.skipped && `${count(p.counts.skipped, "row")} left out`].filter(Boolean) : [];

  return (
    <ModelsShell title="Import models" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Use the inventory template, or a CSV with the same headings. Blank cells never erase what is already here." actions={<DownloadButton what="template" onError={setErr}>Download the template</DownloadButton>}>
      {!p?.applied && (
        <div className={`mi-drop ${over ? "is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
          <p className="mi-text" role="status">{busy && !p ? "Reading the file…" : file && p ? file.name : "Drop an Excel or CSV file here"}</p>
          <button type="button" className={p ? "sp-btn" : "sp-go"} disabled={busy} onClick={() => input.current?.click()}>{p ? "Choose another file" : "Choose a file"}</button>
          <input ref={input} type="file" accept=".xlsx,.xlsm,.xls,.csv" className="sr-only" tabIndex={-1} aria-label="File to import" onChange={(e) => read(e.target.files?.[0])} />
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>

      {p?.applied && (
        <section className="mi-card" role="status">
          <h2 className="mi-h2">Import saved</h2>
          <p className="mi-text" style={{ marginTop: 6 }}>{parts.join(", ") || "Nothing needed changing"}.</p>
          <div className="mi-buttons"><Link href="/models" className="sp-go">Open the inventory</Link><button type="button" className="sp-btn" onClick={() => { setP(null); setFile(null); }}>Import another file</button></div>
        </section>
      )}

      {p && !p.applied && (
        <>
          <section className="mi-card">
            <div className="mi-row">
              <div>
                <h2 className="mi-h2">{nothing ? "Nothing to import" : "Check before saving"}</h2>
                <p className="mi-text" style={{ marginTop: 6 }}>{parts.join(", ") || "This file has no models in it"}.{nothing ? "" : " Nothing is saved yet."}</p>
              </div>
              {!nothing && <button type="button" className="sp-go" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save these changes"}</button>}
            </div>
            {(p.settings || p.gaps > 0 || p.tests > 0 || p.notes.length > 0) && (
              <ul className="mi-hist">
                {p.settings && <li>The Settings sheet differs from yours. Its weights, cut-offs, months and limits will replace yours.</li>}
                {p.gaps > 0 && <li>{count(p.gaps, "answer")} from the Gap checklist will be added, or will replace the status you have now.</li>}
                {p.tests > 0 && <li>{count(p.tests, "switch-off test")} will be added, unless already here.</li>}
                {p.notes.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
          </section>
          {p.skipped.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">Rows left out</h2>
              <ul className="mi-hist">{p.skipped.map((s) => <li key={s.line}>Row {s.line}{s.name || s.model_ref ? `, ${s.name || s.model_ref}` : ""}: <span className={s.problem ? "mi-bad" : "mi-soft"}>{s.reason}</span></li>)}</ul>
            </section>
          )}
          {p.rows.length > 0 && (
            <div className="mi-table">
              {p.rows.map((r) => (
                <div key={r.line} className="mi-tr" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <span className="min-w-0">
                    <span className="mi-name">{r.name}</span>
                    <span className="mi-soft">{[r.model_ref, r.action === "update" && r.changed.length ? r.changed.map(label).join(", ") : "", r.scored ? "risk score" : "", r.approval ? `${r.approval} tier approved in the workbook` : ""].filter(Boolean).join(" · ")}</span>
                    {r.warnings.map((w) => <span key={w} className="mi-soft mi-bad" style={{ display: "block" }}>{w}</span>)}
                  </span>
                  <span className={r.action === "same" ? "mi-soft" : "mi-check"}>{ACTION[r.action]}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </ModelsShell>
  );
}
