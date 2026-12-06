"use client";

// Knowledge: search everything Starlane can retrieve for agents, decisions
// and Ask Starlane, and add documents for them to use.
//
// Backend: lib/routes/retrieval.js. The index is built from this workspace's
// own records (customers, invoices, suppliers, purchases, products,
// decisions, what you taught Starlane, agent results) plus the documents
// added here. Every result names the record it came from. Documents whose
// text reads like instructions to an AI are kept but held back from agents.

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { PageHeader, Subnav, StatTiles, ErrorBanner, SkeletonRows, ReviewLine } from "@/components/v32/ui";
import SourceList from "@/components/retrieval/SourceList";
import { retrievalApi, MODE_LABEL, type IndexStatus, type KnowledgeDocument, type SearchResponse } from "@/lib/retrieval";
import { startThread } from "@/lib/scanStore";

const INK = "#191917";
const BODY = "#43433F";
const FAINT = "#6E6E69";
const LINE = "rgba(25,25,23,0.08)";
const WARN = "#8C6826";
const TEXT_FILE = /\.(txt|md|markdown|csv|tsv|json|log)$/i;

type Tab = "search" | "documents" | "index";
const TABS = [{ key: "search", label: "Search" }, { key: "documents", label: "Documents" }, { key: "index", label: "What is indexed" }];

function ago(iso: string | null): string {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

function SearchTab({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [res, setRes] = useState<SearchResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ran = useRef(false);

  const run = useCallback(async (query: string) => {
    const t = query.trim();
    if (!t) return;
    setBusy(true); setErr(null);
    try { setRes(await retrievalApi.search(t)); } catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  }, []);
  useEffect(() => { if (initial && !ran.current) { ran.current = true; void run(initial); } }, [initial, run]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <form onSubmit={(e) => { e.preventDefault(); void run(q); }} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="kn-q" className="sr-only">Search your records</label>
        <input id="kn-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="A customer, an invoice number, a supplier delay, a clause…"
          style={{ flex: "1 1 260px", minWidth: 0, fontSize: 14, padding: "10px 12px", borderRadius: 8, border: `1px solid ${LINE}`, background: "#fff", color: INK }} />
        <button type="submit" className="btn-primary-v32" disabled={busy || !q.trim()} style={{ padding: "9px 16px", borderRadius: 8, fontSize: 13 }}>{busy ? "Searching…" : "Search"}</button>
      </form>
      {err && <ErrorBanner>{err}</ErrorBanner>}
      {busy && !res && <SkeletonRows rows={3} />}
      {res && (
        <div className="fade-once">
          <p style={{ fontSize: 12, color: FAINT, margin: "0 0 6px" }}>
            {res.results.length ? `${res.results.length} record${res.results.length === 1 ? "" : "s"} · ${MODE_LABEL[res.mode]}.` : "No record matched."}
            {res.note ? ` ${res.note}` : ""}
          </p>
          <div className="hv-panel" style={{ padding: res.results.length ? "4px 14px" : 0 }}>
            <SourceList sources={res.results} />
          </div>
          {res.results.length > 0 && (
            <button type="button" className="hover-dim" onClick={() => router.push(`/scan/${startThread(res.query)}`)}
              style={{ marginTop: 10, background: "none", border: "none", padding: 0, fontSize: 12.5, color: BODY, textDecoration: "underline", cursor: "pointer" }}>
              Ask Starlane this, with sources
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function DocumentsTab({ open }: { open: string | null }) {
  const [docs, setDocs] = useState<KnowledgeDocument[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; warn: boolean } | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceName, setSourceName] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<{ id: string; title: string; passages: string[] } | null>(null);

  const load = useCallback(async () => {
    try { setDocs((await retrievalApi.documents()).documents); setErr(null); } catch (e) { setErr(msg(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const read = useCallback(async (id: string) => {
    try { const r = await retrievalApi.readDocument(id); setReading({ id, title: r.document.title, passages: r.document.passages }); } catch (e) { setErr(msg(e)); }
  }, []);
  useEffect(() => { if (open) void read(open); }, [open, read]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!TEXT_FILE.test(f.name)) { setNote({ text: "Pick a text file (.txt, .md, .csv or .json), or paste the text.", warn: true }); return; }
    if (f.size > 2 * 1024 * 1024) { setNote({ text: "Pick a file under 2 MB, or paste the part that matters.", warn: true }); return; }
    setContent(await f.text());
    setSourceName(f.name);
    if (!title) setTitle(f.name.replace(/\.[a-z]+$/i, ""));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setNote(null);
    try {
      const r = await retrievalApi.addDocument({ title: title.trim(), content, sourceName });
      setNote({ text: r.note, warn: r.document.quarantined });
      setTitle(""); setContent(""); setSourceName(undefined);
      await load();
    } catch (e2) { setNote({ text: msg(e2), warn: true }); } finally { setBusy(false); }
  };

  const remove = async (d: KnowledgeDocument) => {
    try { await retrievalApi.deleteDocument(d.sourceId); if (reading?.id === d.sourceId) setReading(null); await load(); } catch (e) { setErr(msg(e)); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <form onSubmit={save} className="hv-panel" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 13.5, color: INK, fontWeight: 500 }}>Add a document</div>
        <p style={{ fontSize: 12.5, color: BODY, margin: 0, lineHeight: 1.5 }}>
          Contracts, price lists, supplier terms, how you work with a customer. Agents, decisions and Ask Starlane will find it and cite it. It is never used as an instruction.
        </p>
        <label htmlFor="kn-title" className="sr-only">Title</label>
        <input id="kn-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title, e.g. Meridian supply agreement" maxLength={200}
          style={{ fontSize: 13.5, padding: "9px 11px", borderRadius: 8, border: `1px solid ${LINE}`, background: "#fff", color: INK }} />
        <label htmlFor="kn-text" className="sr-only">Text</label>
        <textarea id="kn-text" value={content} onChange={(e) => { setContent(e.target.value); setSourceName(undefined); }} rows={6} placeholder="Paste the text here, or choose a text file below."
          style={{ fontSize: 13, padding: "9px 11px", borderRadius: 8, border: `1px solid ${LINE}`, background: "#fff", color: INK, resize: "vertical", fontFamily: "inherit" }} />
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <label className="hover-dim" style={{ fontSize: 12.5, color: BODY, cursor: "pointer", textDecoration: "underline" }}>
            Choose a text file
            <input type="file" accept=".txt,.md,.markdown,.csv,.tsv,.json,.log,text/plain,text/markdown,text/csv,application/json" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
          </label>
          {sourceName && <span style={{ fontSize: 12, color: FAINT }}>{sourceName}</span>}
          <span style={{ flex: 1 }} />
          <button type="submit" className="btn-primary-v32" disabled={busy || !title.trim() || content.trim().length < 20} style={{ padding: "8px 16px", borderRadius: 8, fontSize: 13 }}>{busy ? "Saving…" : "Save document"}</button>
        </div>
        {note && <p role="status" style={{ fontSize: 12.5, margin: 0, color: note.warn ? WARN : "#477054" }}>{note.text}</p>}
      </form>

      {err && <ErrorBanner>{err}</ErrorBanner>}
      {docs === null && !err && <SkeletonRows rows={2} />}
      {docs && docs.length === 0 && <p style={{ fontSize: 13, color: FAINT, margin: 0 }}>No documents yet. Your records are already searchable; documents add what the ledger does not hold.</p>}
      {docs && docs.length > 0 && (
        <ul className="hv-panel" style={{ listStyle: "none", margin: 0, padding: "0 14px" }}>
          {docs.map((d, i) => (
            <li key={d.id} style={{ padding: "11px 0", borderTop: i ? `1px solid ${LINE}` : "none", display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
              <button type="button" onClick={() => void read(d.sourceId)} className="hover-dim" style={{ background: "none", border: "none", padding: 0, textAlign: "left", fontSize: 13.5, color: INK, fontWeight: 500, cursor: "pointer", minWidth: 0, overflowWrap: "anywhere" }}>{d.title}</button>
              <span style={{ fontSize: 12, color: d.quarantined ? WARN : FAINT }}>
                {d.quarantined ? "Held back from agents: reads like instructions to an AI" : `${d.chunks} passage${d.chunks === 1 ? "" : "s"}${d.embedded ? ", meaning-searchable" : ""}`} · added {ago(d.addedAt)}
              </span>
              <span style={{ flex: 1 }} />
              <button type="button" onClick={() => void remove(d)} className="hover-dim" style={{ background: "none", border: "none", padding: 0, fontSize: 12, color: BODY, textDecoration: "underline", cursor: "pointer" }}>Delete</button>
            </li>
          ))}
        </ul>
      )}

      {reading && (
        <section className="hv-panel fade-once" style={{ padding: 14 }} aria-label={`Text of ${reading.title}`}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
            <div style={{ fontSize: 13.5, color: INK, fontWeight: 500 }}>{reading.title}</div>
            <span style={{ flex: 1 }} />
            <button type="button" onClick={() => setReading(null)} className="hover-dim" style={{ background: "none", border: "none", fontSize: 12, color: BODY, cursor: "pointer" }}>Close</button>
          </div>
          {reading.passages.map((p, i) => (
            <p key={i} style={{ fontSize: 12.5, color: BODY, lineHeight: 1.55, whiteSpace: "pre-line", margin: "10px 0 0", overflowWrap: "anywhere" }}>{p.split("\n").slice(1).join("\n") || p}</p>
          ))}
        </section>
      )}
    </div>
  );
}

function IndexTab({ status, onReindex, busy }: { status: IndexStatus | null; onReindex: () => void; busy: boolean }) {
  if (!status) return <SkeletonRows rows={4} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <p style={{ fontSize: 12.5, color: BODY, margin: 0, lineHeight: 1.5 }}>
        {status.modeNote} Last indexed {ago(status.lastSyncedAt)}. The index refreshes itself when something asks a question and it is more than five minutes old.
      </p>
      {status.lastError && <ErrorBanner>The last indexing run failed: {status.lastError}</ErrorBanner>}
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ color: FAINT, fontSize: 11.5, textAlign: "left" }}>
            <th style={{ fontWeight: 400, padding: "6px 0" }}>Kind of record</th>
            <th style={{ fontWeight: 400, padding: "6px 0", textAlign: "right" }}>Records</th>
            <th style={{ fontWeight: 400, padding: "6px 0", textAlign: "right" }}>Passages</th>
            {status.mode === "hybrid" && <th style={{ fontWeight: 400, padding: "6px 0", textAlign: "right" }}>With meaning</th>}
          </tr>
        </thead>
        <tbody>
          {status.sources.map((s) => (
            <tr key={s.type} style={{ borderTop: `1px solid ${LINE}`, color: s.documents ? INK : FAINT }}>
              <td style={{ padding: "8px 0" }}>{s.label}{s.quarantined ? <span style={{ color: WARN }}> · {s.quarantined} held back</span> : null}</td>
              <td style={{ padding: "8px 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{s.documents}</td>
              <td style={{ padding: "8px 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{s.passages}</td>
              {status.mode === "hybrid" && <td style={{ padding: "8px 0", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{s.embedded}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <button type="button" className="btn-secondary-v32" onClick={onReindex} disabled={busy} style={{ padding: "8px 14px", borderRadius: 8, fontSize: 12.5 }}>{busy ? "Indexing…" : "Index now"}</button>
      </div>
    </div>
  );
}

function KnowledgePage() {
  const params = useSearchParams();
  const initialQ = params?.get("q") || "";
  const doc = params?.get("doc") || null;
  const [tab, setTab] = useState<Tab>(doc ? "documents" : "search");
  const [status, setStatus] = useState<IndexStatus | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setStatus(await retrievalApi.status()); setStatusErr(null); } catch (e) { setStatusErr(msg(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const reindex = async () => {
    setBusy(true);
    try { setStatus((await retrievalApi.reindex()).status); setStatusErr(null); } catch (e) { setStatusErr(msg(e)); } finally { setBusy(false); }
  };

  return (
    <DashboardLayout pageTitle="Knowledge">
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <PageHeader title="Knowledge" subtitle="What your agents, decisions and Ask Starlane look things up in, with the source of every answer" />
        {statusErr && <ErrorBanner>{statusErr}</ErrorBanner>}
        <ReviewLine>
          {status === null ? "Checking the index…"
            : status.totals.documents === 0 ? "Nothing is indexed yet. Starlane indexes your records the first time something asks a question, or press Index now."
            : `${status.totals.documents.toLocaleString("en-IN")} records indexed, last ${ago(status.lastSyncedAt)}. ${status.mode === "hybrid" ? "Search matches words and meaning." : "Search matches words."}`}
        </ReviewLine>
        <StatTiles loading={status === null} items={[
          { value: status?.totals.documents ?? 0, label: "Records" },
          { value: status?.sources.find((s) => s.type === "document")?.documents ?? 0, label: "Documents you added" },
          { value: status?.totals.quarantined ?? 0, label: "Held back from agents" },
        ]} />
        <Subnav items={TABS} active={tab} onChange={(k) => setTab(k as Tab)} />
        <div className="fade-once">
          {tab === "search" && <SearchTab initial={initialQ} />}
          {tab === "documents" && <DocumentsTab open={doc} />}
          {tab === "index" && <IndexTab status={status} onReindex={reindex} busy={busy} />}
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function Page() {
  return <Suspense fallback={null}><KnowledgePage /></Suspense>;
}
