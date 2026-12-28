"use client";

// Import a filled-in workbook in two steps: choose the file, read exactly what
// would change, then save. Nothing is saved by choosing a file.

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NeedsLevel } from "@/components/models/level";
import { SameAs } from "@/components/models/sameAs";
import { SayWhat } from "@/components/models/sayWhat";
import { DownloadButton, ErrorLine, ModelsShell } from "@/components/models/ui";
import { can, count, modelsApi, stamp, useOverview, type ColumnChoice, type ImportPreview, type MatchAsk, type RowAnswers } from "@/lib/modelInventory";

const OWN_TIER = "Tier in your own list";
const ACTION = { new: "New", update: "Changes", same: "No change" };

export default function ImportPage() {
  const qc = useQueryClient();
  const overview = useOverview();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [p, setP] = useState<ImportPreview | null>(null);
  const [match, setMatch] = useState<MatchAsk | null>(null), [columns, setColumns] = useState<ColumnChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<string[]>([]);
  const [answers, setAnswers] = useState<RowAnswers>({}), [unsent, setUnsent] = useState(false);
  const [same, setSame] = useState<Record<string, string>>({});
  const [over, setOver] = useState(false), [old, setOld] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const may = !overview.data || can(overview.data.access, "Editor");
  const label = (k: string) => overview.data?.lists.fields.find((f) => f.key === k)?.label || (k === "claimed_tier" ? OWN_TIER : k);

  const read = async (f: File | undefined) => {
    if (!f || busy) return;
    setP(null); setFile(f); setMatch(null); setColumns(null); setRows([]); setAnswers({}); setSame({}); setUnsent(false); setOld(false);
    await look(f, undefined, [], {}, {});
    if (input.current) input.current.value = "";
  };
  const look = async (f: File, with_?: ColumnChoice | "ask", ticked: string[] = rows, said: RowAnswers = answers, twins: Record<string, string> = same) => {
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.importFile(f, { columns: with_, rows: ticked, answers: said, same: twins });
      if ("match" in r) { setMatch(r); setP(null); } else { setP(r); setMatch(null); setUnsent(false); setColumns(with_ && with_ !== "ask" ? with_ : r.columns || null); }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const tick = (r: ImportPreview["skipped"][number]) => { const id = `${r.sheet || ""}:${r.line}`, next = rows.includes(id) ? rows.filter((x) => x !== id) : [...rows, id]; setRows(next); look(file!, columns || undefined, next); };
  const save = async () => {
    if (!file || !p?.fingerprint) return;
    setBusy(true); setErr(null);
    try { setP((await modelsApi.importFile(file, { fingerprint: p.fingerprint, columns: columns || undefined, rows, answers, same })) as ImportPreview); qc.invalidateQueries({ queryKey: ["model-inventory"] }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const unsaid = p ? p.looks.filter((l) => !l.said || l.problem).length : 0;
  const asks = p ? p.rows.flatMap((r) => (r.asks || []).map((a) => ({ ...a, name: r.name, at: `${r.sheet || ""}:${r.line}` }))) : [], told = p ? p.rows.reduce((n, r) => n + (r.told?.length || 0), 0) : 0;
  // Rows that would make a new entry can be linked by hand to one that this file does not name.
  const linkable = p ? p.rows.filter((r) => r.action === "new" && !p.looks.some((l) => l.at === `${r.sheet || ""}:${r.line}`)) : [];
  const link = (at: string, id: string) => { const s = { ...same, [at]: id }; setSame(s); look(file!, columns || undefined, rows, answers, s); };
  const nothing = !!p && !p.counts.new && !p.counts.update && !p.settings && !p.gaps && !p.tests;
  const parts = p ? [p.counts.new && count(p.counts.new, "new model"), p.counts.update && `${count(p.counts.update, "model")} to update`, p.counts.same && `${p.counts.same} with no change`, p.counts.skipped && `${count(p.counts.skipped, "row")} left out`].filter(Boolean) : [];

  return (
    <ModelsShell title="Import models" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Use the inventory template, or your own Excel or CSV list. Blank cells never erase what is already here." actions={<DownloadButton what="template" onError={setErr}>Download the template</DownloadButton>}>
      {overview.data && !may && <NeedsLevel access={overview.data.access} need="Editor" what="import a file" />}
      {!p?.applied && may && (
        <div className={`mi-drop ${over ? "is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
          <p className="mi-text" role="status">{busy && !p && !match ? "Reading the file…" : file && (p || match) ? file.name : "Drop an Excel or CSV file here"}</p>
          <button type="button" className={p || match ? "sp-btn" : "sp-go"} disabled={busy} onClick={() => input.current?.click()}>{p || match ? "Choose another file" : "Choose a file"}</button>
          <input ref={input} type="file" accept=".xlsx,.xlsm,.xls,.csv" className="sr-only" tabIndex={-1} aria-label="File to import" onChange={(e) => read(e.target.files?.[0])} />
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>

      {match && file && <Match key={file.name + file.lastModified} ask={match} chosen={columns} busy={busy} go={(c) => { setColumns(c); setAnswers({}); setSame({}); look(file, c, rows, {}, {}); }} />}

      {p?.applied && (
        <section className="mi-card" role="status">
          <h2 className="mi-h2">Import saved</h2>
          <p className="mi-text" style={{ marginTop: 6 }}>{parts.join(", ") || "Nothing needed changing"}.{p.missing.length > 0 && ` ${count(p.missing.length, "model")} in your inventory ${p.missing.length === 1 ? "was" : "were"} not in this file. Nothing happened to ${p.missing.length === 1 ? "it" : "them"}.`}</p>
          <p className="mi-soft" style={{ marginTop: 6 }}>The receipt lists every value that was added, changed or left out, and why. It is kept with the fingerprint of your file.</p>
          <div className="mi-buttons"><Link href="/models" className="sp-go">Open the inventory</Link><Link href="/models/in-use" className="sp-btn">Say what already runs</Link>{p.import_id && <Receipt id={p.import_id} onError={setErr} />}<button type="button" className="sp-btn" onClick={() => { setP(null); setFile(null); setRows([]); }}>Import another file</button></div>
        </section>
      )}

      {p && !p.applied && (
        <>
          <section className="mi-card">
            <div className="mi-row">
              <div>
                <h2 className="mi-h2">{nothing ? "Nothing to import" : "Check before saving"}</h2>
                <p className="mi-text" style={{ marginTop: 6 }}>{parts.join(", ") || "This file has no models in it"}.{nothing ? "" : " Nothing is saved yet."}{unsaid > 0 && ` First say if ${unsaid === 1 ? "one row is" : `${unsaid} rows are`} something you have already.`}{unsent && " Press “Use these answers” below first."}</p>
              </div>
              {!nothing && <button type="button" className="sp-go" disabled={busy || unsent || unsaid > 0} onClick={save}>{busy ? "Saving…" : "Save these changes"}</button>}
            </div>
            {file && (columns || p.unread.length > 0) && (
              <p className="mi-soft" style={{ marginTop: 10 }}>{p.unread.length > 0 && <>Columns that were not read: {p.unread.join(", ")}. </>}<button type="button" className="sp-link" disabled={busy} onClick={() => look(file, "ask")}>{columns || p.unknown.length ? "Change the columns" : "Match the columns yourself"}</button></p>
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
          {p.looks.length > 0 && <SameAs looks={p.looks} busy={busy || unsent} go={(s) => { setSame(s); look(file!, columns || undefined, rows, answers, s); }} />}
          {asks.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">{count(asks.length, "change")} for an Approver</h2>
              <p className="mi-text" style={{ marginTop: 6 }}>You cannot make {asks.length === 1 ? "this change" : "these changes"} alone. When you save, {asks.length === 1 ? "it goes" : "they go"} to an Approver, under “Waiting for me”.</p>
              <ul className="mi-hist">{asks.map((a) => <li key={`${a.at}-${a.field}`}>{a.name}: {label(a.field)}, <span className="mi-old">{a.now || "Not set"}</span> → {a.value}</li>)}</ul>
            </section>
          )}
          {p.ask.length > 0 && <SayWhat key={p.ask.map((a) => a.at).join()} ask={p.ask} used={answers} busy={busy} onChange={setUnsent} go={(a) => { setAnswers(a); look(file!, columns || undefined, rows, a); }} />}
          {p.unknown.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">Words that Halvor does not know</h2>
              <p className="mi-text" style={{ marginTop: 6 }}>These cells stay empty unless you say what the words mean. {file && <button type="button" className="sp-link" style={{ fontSize: "inherit" }} disabled={busy} onClick={() => look(file, "ask")}>Match the words</button>}</p>
              <ul className="mi-hist">{p.unknown.map((u) => <li key={`${u.field}-${u.word}`}>{label(u.field)}: &ldquo;{u.word}&rdquo;, {count(u.n, "row")}</li>)}</ul>
            </section>
          )}
          {p.skipped.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">Rows left out</h2>
              {p.skipped.some((s) => s.may) && <p className="mi-text" style={{ marginTop: 6 }}>Some may be models after all. Press &ldquo;Bring it in&rdquo; for those.</p>}
              <ul className="mi-hist">{p.skipped.map((s) => <li key={`${s.sheet}-${s.line}`}>{s.sheet ? `${s.sheet}, row` : "Row"} {s.line}{s.name || s.model_ref ? `, ${s.name || s.model_ref}` : ""}: <span className={s.problem ? "mi-bad" : "mi-soft"}>{s.reason}</span>{s.may && <> <button type="button" className="sp-link" disabled={busy} aria-label={`Bring in row ${s.line}, ${s.name || s.model_ref || "no name"}`} onClick={() => tick(s)}>Bring it in</button></>}</li>)}</ul>
            </section>
          )}
          {p.missing.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">{count(p.missing.length, "model")} in your inventory, not in this file</h2>
              <p className="mi-text" style={{ marginTop: 6 }}>Nothing happens to {p.missing.length === 1 ? "it" : "them"}. If one is no longer used, open it and mark it Decommissioned.{linkable.length > 0 && " If a new row is one of them under another name, say so here."}</p>
              <ul className="mi-hist">{p.missing.slice(0, old ? undefined : 20).map((m) => <li key={m.id}><Link href={`/models/${m.id}`}>{m.name}</Link> <span className="mi-soft">{m.model_ref}, {m.status}</span>{linkable.length > 0 && <label className="mi-field" style={{ width: 300, maxWidth: "100%", marginTop: 6 }}><span className="sr-only">The row that is {m.name}</span><select value="" disabled={busy || unsent} onChange={(e) => link(e.target.value, m.id)}><option value="">Not in this file</option>{linkable.map((r) => <option key={`${r.sheet}-${r.line}`} value={`${r.sheet || ""}:${r.line}`}>It is row {r.line}, {r.name}</option>)}</select></label>}</li>)}</ul>
              {p.missing.length > 20 && <p className="mi-soft">And {p.missing.length - 20} more. The receipt lists them all.</p>}
            </section>
          )}
          {told > 0 && <p className="mi-soft">{count(told, "note")} on cells {told === 1 ? "is" : "are"} the same as in your last import. <button type="button" className="sp-link" aria-expanded={old} onClick={() => setOld(!old)}>{old ? "Hide them" : "Show them"}</button></p>}
          {p.rows.length > 0 && (
            <div className="mi-table">
              {p.rows.map((r) => (
                <div key={`${r.sheet}-${r.line}`} className="mi-tr" style={{ gridTemplateColumns: "minmax(0, 1fr) auto" }}>
                  <span className="min-w-0">
                    <span className="mi-name">{r.name}</span>
                    <span className="mi-soft">{[r.model_ref, r.sheet || "", r.scored ? "risk score" : "", r.claimed ? `${r.claimed} in your own list` : "", r.approval ? `${r.approval} tier approved in the workbook` : "", r.waits ? "live in the file, waits for an Approver" : ""].filter(Boolean).join(" · ")}</span>
                    {r.action === "update" && r.changed.map((k) => { const [was, will] = r.was?.[k] || [null, null]; return <span key={k} className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{label(k)}{r.was?.[k] && <>: <span className="mi-old">{was || "Not set"}</span> → {will || "Not set"}</>}</span>; })}
                    {r.warnings.filter((w) => old || !r.told?.includes(w)).map((w) => <span key={w} className="mi-soft mi-bad" style={{ display: "block" }}>{w}</span>)}
                  </span>
                  <span className={r.action === "same" ? "mi-soft" : "mi-check"}>{r.asks?.length && r.action === "same" ? "For an Approver" : ACTION[r.action]}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {may && !match && (!p || p.applied) && <Earlier key={p?.import_id || ""} onError={setErr} />}
    </ModelsShell>
  );
}

function Receipt({ id, onError, plain = false }: { id: string; onError: (m: string | null) => void; plain?: boolean }) {
  const [busy, setBusy] = useState(false);
  const get = async () => { setBusy(true); onError(null); try { await modelsApi.downloadReceipt(id); } catch (e) { onError((e as Error).message); } finally { setBusy(false); } };
  return <button type="button" className={plain ? "sp-link" : "sp-btn"} disabled={busy} onClick={get}>{busy ? "Preparing…" : "Download the receipt (CSV)"}</button>;
}

/** Every import that was saved, with its receipt. */
function Earlier({ onError }: { onError: (m: string | null) => void }) {
  const q = useQuery({ queryKey: ["model-inventory", "imports"], queryFn: modelsApi.imports, retry: 1, staleTime: 0 });
  if (!q.data?.imports.length) return null;
  return (
    <section className="mi-card" aria-labelledby="mi-earlier-h">
      <h2 id="mi-earlier-h" className="mi-h2">Earlier imports</h2>
      <ul className="mi-hist">{q.data.imports.map((x) => (
        <li key={x.id} className="mi-row">
          <span className="min-w-0" style={{ flex: "1 1 300px" }}>{x.file_name}<span className="mi-soft" style={{ display: "block" }}>{[`${x.counts.new} added`, `${x.counts.update} changed`, x.counts.skipped && `${count(x.counts.skipped, "row")} left out`, x.counts.warnings && `${count(x.counts.warnings, "cell")} to check`].filter(Boolean).join(", ")}. {stamp(x.created_at)}{x.account_email && `, by ${x.account_email}`}</span></span>
          <Receipt id={x.id} onError={onError} plain />
        </li>
      ))}</ul>
    </section>
  );
}

const word = (v: string) => v.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** The lender's own headings on the left, Halvor's fields on the right, and under a list of choices what each word means. */
function Match({ ask, chosen, busy, go }: { ask: MatchAsk; chosen: ColumnChoice | null; busy: boolean; go: (c: ColumnChoice) => void }) {
  const { match: sheets, fields, words: known } = ask;
  const at = Math.max(0, sheets.findIndex((s) => s.sheet === chosen?.sheet));
  const [i, setI] = useState(at);
  const [map, setMap] = useState<ColumnChoice["map"]>(chosen && sheets[at].sheet === chosen.sheet ? chosen.map : sheets[at].map);
  const [mine, setMine] = useState<Record<string, Record<string, string>>>(chosen?.words || {});
  const s = sheets[i], groups = [...new Set(fields.map((f) => f.group))];
  const field = (col: number) => Object.keys(map).find((k) => map[k] === col) || "";
  const set = (col: number, key: string) => {
    const next = Object.fromEntries(Object.entries(map).filter(([k, c]) => c !== col && k !== key)) as ColumnChoice["map"];
    if (key) next[key] = col;
    setMap(next);
  };
  // Only the words that are not the options themselves need a line.
  const meanings = (c: (typeof s.columns)[number]) => {
    const f = fields.find((x) => x.key === field(c.col));
    if (f?.type !== "choice") return null;
    const list = c.words.filter(([w]) => !f.options!.some((o) => word(o) === word(w)));
    return list.length ? (
      <div className="mi-words" role="group" aria-label={`What the words in ${c.heading} mean`}>
        {list.map(([w, n]) => { const guess = known[f.key]?.[word(w)], v = mine[f.key]?.[w] ?? guess ?? ""; return (
          <label key={w}><span className="min-w-0">&ldquo;{w}&rdquo; <span className="mi-soft">{count(n, "row")}</span></span>
            <span className="mi-field"><select value={v} onChange={(e) => setMine({ ...mine, [f.key]: { ...mine[f.key], [w]: e.target.value } })}>{!guess && <option value="">Leave empty</option>}{f.options!.map((o) => <option key={o}>{o}</option>)}</select></span></label>
        ); })}
      </div>
    ) : null;
  };
  return (
    <section className="mi-card" aria-labelledby="mi-match-h">
      <h2 id="mi-match-h" className="mi-h2">Match your columns</h2>
      <p className="mi-text" style={{ margin: "6px 0 14px" }}>This file has its own headings, and Halvor guessed what they mean. Correct what is wrong. Nothing is saved yet.</p>
      {sheets.length > 1 && <div className="mi-filters"><label className="cc-pill"><span className="sr-only">Sheet</span><select value={i} onChange={(e) => { const x = Number(e.target.value); setI(x); setMap(sheets[x].map); }}>{sheets.map((x, n) => <option key={x.sheet} value={n}>{x.sheet}, {count(x.lines, "row")}</option>)}</select></label></div>}
      {!("name" in map) && <p className="mi-text mi-bad" role="status" style={{ marginBottom: 10 }}>Halvor could not tell which column holds the name of the model. Choose &ldquo;Model name&rdquo; for it below, and then you can go on.</p>}
      {s.columns.map((c) => (
        <div key={c.col} className="mi-test">
          <label htmlFor={`mi-col-${c.col}`} className="min-w-0"><b style={{ fontWeight: 500 }}>{c.heading}</b><span className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{c.sample.join(", ") || "Empty"}</span></label>
          <span className="mi-field" style={{ width: "min(320px, 100%)" }}><select id={`mi-col-${c.col}`} value={field(c.col)} onChange={(e) => set(c.col, e.target.value)}>
            <option value="">Leave out</option>
            {groups.map((g) => <optgroup key={g} label={g}>{fields.filter((f) => f.group === g).map((f) => <option key={f.key} value={f.key}>{f.label}{f.key in map && map[f.key] !== c.col ? " (used above or below)" : ""}</option>)}</optgroup>)}
          </select></span>
          {meanings(c)}
        </div>
      ))}
      <p className="mi-soft" style={{ marginTop: 14 }}>A tier in your own list is kept beside each model, so you can compare. It does not approve anything: Halvor asks for the scores behind it.</p>
      <div className="mi-buttons">
        <button type="button" className="sp-go" disabled={busy || !("name" in map)} onClick={() => go({ sheet: s.sheet, row: s.row, map, words: mine })}>{busy ? "Reading…" : "Check the result"}</button>
        <span className="mi-soft" role="status">{!("name" in map) ? "Choose which column holds the model name." : !("model_ref" in map) ? "No column holds an ID, so Halvor gives each new model one." : ""}</span>
      </div>
    </section>
  );
}
