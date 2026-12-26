"use client";

// Import a filled-in workbook in two steps: choose the file, read exactly what
// would change, then save. Nothing is saved by choosing a file.

import { useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { DownloadButton, ErrorLine, ModelsShell } from "@/components/models/ui";
import { count, modelsApi, useOverview, type ColumnChoice, type Field, type FieldKey, type ImportPreview, type OwnSheet } from "@/lib/modelInventory";

const ACTION = { new: "New", update: "Changes", same: "No change" };

export default function ImportPage() {
  const qc = useQueryClient();
  const overview = useOverview();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [p, setP] = useState<ImportPreview | null>(null);
  const [match, setMatch] = useState<OwnSheet[] | null>(null), [columns, setColumns] = useState<ColumnChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const label = (k: string) => overview.data?.lists.fields.find((f) => f.key === k)?.label || k;

  const read = async (f: File | undefined) => {
    if (!f || busy) return;
    setP(null); setFile(f); setMatch(null); setColumns(null);
    await look(f);
    if (input.current) input.current.value = "";
  };
  const look = async (f: File, with_?: ColumnChoice | "ask") => {
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.importFile(f, undefined, with_);
      if ("match" in r) { setMatch(r.match); setP(null); } else { setP(r); setMatch(null); setColumns(with_ && with_ !== "ask" ? with_ : null); }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const save = async () => {
    if (!file || !p?.fingerprint) return;
    setBusy(true); setErr(null);
    try { setP((await modelsApi.importFile(file, p.fingerprint, columns || undefined)) as ImportPreview); qc.invalidateQueries({ queryKey: ["model-inventory"] }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const nothing = !!p && !p.counts.new && !p.counts.update && !p.settings && !p.gaps && !p.tests;
  const parts = p ? [p.counts.new && count(p.counts.new, "new model"), p.counts.update && `${count(p.counts.update, "model")} to update`, p.counts.same && `${p.counts.same} with no change`, p.counts.skipped && `${count(p.counts.skipped, "row")} left out`].filter(Boolean) : [];

  return (
    <ModelsShell title="Import models" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Use the inventory template, or your own Excel or CSV list. Blank cells never erase what is already here." actions={<DownloadButton what="template" onError={setErr}>Download the template</DownloadButton>}>
      {!p?.applied && (
        <div className={`mi-drop ${over ? "is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
          <p className="mi-text" role="status">{busy && !p && !match ? "Reading the file…" : file && (p || match) ? file.name : "Drop an Excel or CSV file here"}</p>
          <button type="button" className={p || match ? "sp-btn" : "sp-go"} disabled={busy} onClick={() => input.current?.click()}>{p || match ? "Choose another file" : "Choose a file"}</button>
          <input ref={input} type="file" accept=".xlsx,.xlsm,.xls,.csv" className="sr-only" tabIndex={-1} aria-label="File to import" onChange={(e) => read(e.target.files?.[0])} />
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>

      {match && file && overview.data && <Match key={file.name + file.lastModified} sheets={match} chosen={columns} fields={overview.data.lists.fields} busy={busy} go={(c) => { setColumns(c); look(file, c); }} />}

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
            {file && (columns || p.unread.length > 0) && (
              <p className="mi-soft" style={{ marginTop: 10 }}>{p.unread.length > 0 && <>Columns that were not read: {p.unread.join(", ")}. </>}<button type="button" className="sp-link" disabled={busy} onClick={() => look(file, "ask")}>{columns ? "Change the columns" : "Match the columns yourself"}</button></p>
            )}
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
              <ul className="mi-hist">{p.skipped.map((s) => <li key={`${s.sheet}-${s.line}`}>{s.sheet ? `${s.sheet}, row` : "Row"} {s.line}{s.name || s.model_ref ? `, ${s.name || s.model_ref}` : ""}: <span className={s.problem ? "mi-bad" : "mi-soft"}>{s.reason}</span></li>)}</ul>
            </section>
          )}
          {p.rows.length > 0 && (
            <div className="mi-table">
              {p.rows.map((r) => (
                <div key={`${r.sheet}-${r.line}`} className="mi-tr" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <span className="min-w-0">
                    <span className="mi-name">{r.name}</span>
                    <span className="mi-soft">{[r.model_ref, r.sheet || "", r.scored ? "risk score" : "", r.approval ? `${r.approval} tier approved in the workbook` : ""].filter(Boolean).join(" · ")}</span>
                    {r.action === "update" && r.changed.map((k) => { const [was, will] = r.was?.[k] || [null, null]; return <span key={k} className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{label(k)}{r.was?.[k] && <>: <span className="mi-was">{was || "Not set"}</span> → {will || "Not set"}</>}</span>; })}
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

/** The lender's own headings on the left, Halvor's fields on the right. */
function Match({ sheets, chosen, fields, busy, go }: { sheets: OwnSheet[]; chosen: ColumnChoice | null; fields: Field[]; busy: boolean; go: (c: ColumnChoice) => void }) {
  const at = Math.max(0, sheets.findIndex((s) => s.sheet === chosen?.sheet));
  const [i, setI] = useState(at);
  const [map, setMap] = useState<ColumnChoice["map"]>(chosen && sheets[at].sheet === chosen.sheet ? chosen.map : sheets[at].map);
  const s = sheets[i], groups = [...new Set(fields.map((f) => f.group))];
  const field = (col: number) => (Object.keys(map) as FieldKey[]).find((k) => map[k] === col) || "";
  const set = (col: number, key: string) => {
    const next = Object.fromEntries(Object.entries(map).filter(([k, c]) => c !== col && k !== key)) as ColumnChoice["map"];
    if (key) next[key as FieldKey] = col;
    setMap(next);
  };
  return (
    <section className="mi-card" aria-labelledby="mi-match-h">
      <h2 id="mi-match-h" className="mi-h2">Match your columns</h2>
      <p className="mi-text" style={{ margin: "6px 0 14px" }}>This file has its own headings, and Halvor guessed what they mean. Correct what is wrong. Nothing is saved yet.</p>
      {sheets.length > 1 && <div className="mi-filters"><label className="cc-pill"><span className="sr-only">Sheet</span><select value={i} onChange={(e) => { const x = Number(e.target.value); setI(x); setMap(sheets[x].map); }}>{sheets.map((x, n) => <option key={x.sheet} value={n}>{x.sheet}, {count(x.lines, "row")}</option>)}</select></label></div>}
      {s.columns.map((c) => (
        <div key={c.col} className="mi-test">
          <label htmlFor={`mi-col-${c.col}`} className="min-w-0"><b style={{ fontWeight: 500 }}>{c.heading}</b><span className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{c.sample.join(", ") || "Empty"}</span></label>
          <span className="mi-field" style={{ width: "min(320px, 100%)" }}><select id={`mi-col-${c.col}`} value={field(c.col)} onChange={(e) => set(c.col, e.target.value)}>
            <option value="">Leave out</option>
            {groups.map((g) => <optgroup key={g} label={g}>{fields.filter((f) => f.group === g).map((f) => <option key={f.key} value={f.key}>{f.label}{f.key in map && map[f.key] !== c.col ? " (used above or below)" : ""}</option>)}</optgroup>)}
          </select></span>
        </div>
      ))}
      <div className="mi-buttons">
        <button type="button" className="sp-go" disabled={busy || !("name" in map)} onClick={() => go({ sheet: s.sheet, row: s.row, map })}>{busy ? "Reading…" : "Check the result"}</button>
        <span className="mi-soft" role="status">{!("name" in map) ? "Choose which column holds the model name." : !("model_ref" in map) ? "No column holds an ID, so Halvor gives each new model one." : ""}</span>
      </div>
    </section>
  );
}
