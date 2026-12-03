"use client";

// Knowledge: one page for everything Starlane can look things up in.
//
// Search records / Workspace documents / What is indexed (from FE #101):
// the retrieval index over this workspace's own records (customers, invoices,
// suppliers, purchases, products, decisions, what you taught Starlane, agent
// results) plus documents added for it. Backend: lib/routes/retrieval.js.
// Every result names the record it came from. Documents whose text reads like
// instructions to an AI are kept but held back from agents.
//
// Collections (from FE #91): documents grouped into collections that people
// and agents can search. Scope decides who can read a collection (only me, a
// team, or the whole organization) and the server enforces it on every search,
// including an agent's. Search is by words, and also by meaning when the
// server has embeddings switched on; the page says which ran. Text files are
// read in this browser; PDF and Word (.docx) files are sent to the server,
// which reads their text and keeps only the text.

import { Fragment, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { PageHeader, Subnav, StatTiles, ErrorBanner, SkeletonRows, ReviewLine, Button } from "@/components/v32/ui";
import { IconLibrary, IconUpload, IconTrash } from "@/components/v32/icons";
import SourceList from "@/components/retrieval/SourceList";
import { retrievalApi, MODE_LABEL, type IndexStatus, type KnowledgeDocument, type SearchResponse } from "@/lib/retrieval";
import { platformApi, type Collection } from "@/lib/platform";
import { useActiveOrg, useWorkspace, can, PlatformErrorBanner, Loading, Chip, Field, Section, useAction, InlineError, when, EmptyState } from "@/components/platform/ui";
import { startThread } from "@/lib/scanStore";

// ── Collections (scoped, shared) ──

const TEXT_FILES = ".txt,.md,.markdown,.csv,.tsv,.json,.html,.htm,.xml,.log,.yaml,.yml";
const SERVER_FILES = ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_CHARS = 1_000_000;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const isServerFile = (f: File) => /\.(pdf|docx)$/i.test(f.name);

/** Show «highlighted» search terms without rendering any HTML from the server. */
function Snippet({ text }: { text: string }) {
  const parts = text.split(/(«[^»]*»)/g);
  return <>{parts.map((p, i) => (p.startsWith("«") && p.endsWith("»") ? <mark key={i} style={{ background: "rgba(140,104,38,0.16)", color: "inherit", padding: "0 1px" }}>{p.slice(1, -1)}</mark> : <Fragment key={i}>{p}</Fragment>))}</>;
}

function scopeLabel(c: Collection) {
  return c.scope === "personal" ? "Only me" : c.scope === "team" ? `Team${c.teamName ? `: ${c.teamName}` : ""}` : "Organization";
}

function CollectionView({ c, onDeleted }: { c: Collection; onDeleted: () => void }) {
  const qc = useQueryClient();
  const docs = useQuery({ queryKey: ["platform", "documents", c.id], queryFn: () => platformApi.documents(c.id) });
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [source, setSource] = useState<{ name: string; type: string } | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [openDoc, setOpenDoc] = useState<string | null>(null);
  const doc = useQuery({ queryKey: ["platform", "document", openDoc], queryFn: () => platformApi.document(openDoc as string).then((r) => r.document), enabled: !!openDoc });
  const act = useAction();
  const refresh = () => qc.invalidateQueries({ queryKey: ["platform"] });

  async function pick(file: File | undefined) {
    if (!file) return;
    act.setError(null);
    if (isServerFile(file)) {
      if (file.size > MAX_UPLOAD_BYTES) { act.setError("Files up to 15 MB can be added to Knowledge."); return; }
      setFile(file); setContent(""); setSource(null);
      setTitle((t) => t || file.name.replace(/\.[^.]+$/, ""));
      return;
    }
    if (/\.(doc|xls|xlsx|ppt|pptx)$/i.test(file.name)) { act.setError("Only Word (.docx) and PDF are read from documents. Save older .doc files as .docx or PDF."); return; }
    if (file.size > 4 * MAX_CHARS) { act.setError("That file is too large. Text documents up to about 1 million characters are supported."); return; }
    setReading(file.name);
    try {
      const text = await file.text();
      if (text.length > MAX_CHARS) { act.setError("That file has more than 1 million characters. Split it into smaller documents."); return; }
      if (/\u0000/.test(text.slice(0, 2000))) { act.setError("That file is not text. Choose a PDF, a Word (.docx) file or a text file."); return; }
      setFile(null);
      setContent(text);
      setTitle((t) => t || file.name.replace(/\.[^.]+$/, ""));
      setSource({ name: file.name, type: file.type || "text/plain" });
    } finally { setReading(null); }
  }
  async function add() {
    const r = await act.run(() => file
      ? platformApi.uploadDocument(c.id, file, title.trim() || undefined)
      : platformApi.addDocument(c.id, { title: title.trim(), content, sourceName: source?.name, mimeType: source?.type, sourceKind: source ? "upload" : "paste" }));
    if (r) { setTitle(""); setContent(""); setSource(null); setFile(null); await refresh(); }
  }

  return (
    <div className="pf-stack">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="hv-block-title" style={{ fontSize: 22 }}>{c.name}</h2>
          <p style={{ margin: 0, fontSize: 12.5, color: "#6E6A63" }}>{scopeLabel(c)} · {c.documentCount} document{c.documentCount === 1 ? "" : "s"}{c.ownerEmail ? ` · created by ${c.ownerEmail}` : ""}</p>
          {c.description && <p style={{ margin: "6px 0 0", fontSize: 13, color: "#43433F" }}>{c.description}</p>}
        </div>
        {c.canWrite && <Button small disabled={act.busy} onClick={() => { if (window.confirm(`Delete "${c.name}" and its ${c.documentCount} document(s)? Agents that use it will lose access. This cannot be undone.`)) act.run(async () => { await platformApi.deleteCollection(c.id); await refresh(); onDeleted(); }); }}><IconTrash size={12} /> Delete collection</Button>}
      </div>

      <Section title="Documents">
        {docs.isLoading ? <Loading rows={3} /> : docs.error ? <PlatformErrorBanner error={docs.error} what="Documents" /> : (docs.data?.documents || []).length === 0 ? (
          <p style={{ fontSize: 12.5, color: "#8F8A81", margin: 0 }}>No documents yet.</p>
        ) : (
          <div className="pf-list">
            {(docs.data?.documents || []).map((d) => (
              <Fragment key={d.id}>
                <div className="pf-row">
                  <button type="button" className="pf-row-main text-left" onClick={() => setOpenDoc(openDoc === d.id ? null : d.id)} aria-expanded={openDoc === d.id}>
                    <div className="pf-row-title">{d.title}</div>
                    <div className="pf-row-sub">{d.sourceName || d.sourceKind} · {d.chunkCount} passage{d.chunkCount === 1 ? "" : "s"} · {(d.byteSize / 1024).toFixed(d.byteSize < 10240 ? 1 : 0)} KB · {when(d.createdAt)}{d.uploadedBy ? ` · ${d.uploadedBy}` : ""}</div>
                  </button>
                  {d.status !== "ready" && <Chip tone="warn">{d.statusDetail || d.status}</Chip>}
                  {c.canWrite && <Button small disabled={act.busy} onClick={() => { if (window.confirm(`Delete "${d.title}"?`)) act.run(async () => { await platformApi.deleteDocument(c.id, d.id); await refresh(); }); }}>Delete</Button>}
                </div>
                {openDoc === d.id && <div style={{ padding: "0 16px 14px" }}>{doc.isLoading ? <Loading rows={1} /> : doc.data ? <><pre className="pf-pre">{doc.data.text}</pre>{doc.data.truncated && <p style={{ fontSize: 12, color: "#8F8A81" }}>Showing the beginning of the document.</p>}</> : <PlatformErrorBanner error={doc.error} what="The document" />}</div>}
              </Fragment>
            ))}
          </div>
        )}
      </Section>

      {c.canWrite && (
        <Section title="Add a document" description="Paste text or choose a PDF, Word or text file. Agents with access can cite it once it is added.">
          <div className="pf-stack" style={{ gap: 10 }}>
            <Field label="Title" htmlFor="doc-title"><input id="doc-title" className="pf-input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            {file ? (
              <div className="pf-note" role="status">
                <strong style={{ fontWeight: 500 }}>{file.name}</strong> ({(file.size / 1024).toFixed(file.size < 10240 ? 1 : 0)} KB). Starlane reads its text when you add it and keeps only the text. Scanned PDFs without a text layer are refused.{" "}
                <button type="button" onClick={() => setFile(null)} style={{ textDecoration: "underline" }}>Remove</button>
              </div>
            ) : (
              <Field label="Text" htmlFor="doc-text" hint={source ? `From ${source.name} (${content.length.toLocaleString()} characters)` : "Paste the text, or choose a PDF, Word (.docx) or text file."}>
                <textarea id="doc-text" className="pf-textarea" rows={4} value={content} onChange={(e) => { setContent(e.target.value); setSource(null); }} />
              </Field>
            )}
            <div className="flex items-center flex-wrap" style={{ gap: 8 }}>
              <label className="btn-secondary-v32 inline-flex items-center gap-1.5" style={{ padding: "6px 12px", borderRadius: 6, fontSize: 12.5, border: "1px solid #E4E1DA", cursor: "pointer" }}>
                <IconUpload size={12} /> {reading ? `Reading ${reading}…` : file ? "Choose another file" : "Choose a file"}
                <input type="file" aria-label="Choose a PDF, Word or text file" accept={`${SERVER_FILES},${TEXT_FILES}`} style={{ display: "none" }} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              <Button small primary disabled={act.busy || (file ? false : !title.trim() || !content.trim())} onClick={add}>{act.busy ? (file ? "Reading and adding…" : "Adding…") : "Add document"}</Button>
            </div>
            <InlineError error={act.error} />
          </div>
        </Section>
      )}
    </div>
  );
}

function NewCollection({ onCreated }: { onCreated: (id: string) => void }) {
  const org = useActiveOrg();
  const ws = useWorkspace();
  const teams = useQuery({ queryKey: ["platform", "teams", org], queryFn: () => platformApi.teams() });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scope, setScope] = useState<"personal" | "team" | "organization">("organization");
  const [teamId, setTeamId] = useState("");
  const act = useAction();
  const qc = useQueryClient();
  async function create() {
    const r = await act.run(() => platformApi.createCollection({ name: name.trim(), description: description.trim() || undefined, scope, teamId: scope === "team" ? teamId : null }));
    if (r) { await qc.invalidateQueries({ queryKey: ["platform", "collections"] }); onCreated(r.id); }
  }
  return (
    <div className="pf-stack">
      <h2 className="hv-block-title" style={{ fontSize: 22 }}>New collection</h2>
      <Field label="Name" htmlFor="c-name"><input id="c-name" className="pf-input" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Customer contracts" /></Field>
      <Field label="Description" htmlFor="c-desc"><input id="c-desc" className="pf-input" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      <div className="pf-grid2">
        <Field label="Who can read it" htmlFor="c-scope" hint="Agents can only read it when the person they run for can.">
          <select id="c-scope" className="pf-select" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="organization">Everyone in the organization</option>
            <option value="team">A team</option>
            <option value="personal">Only me</option>
          </select>
        </Field>
        {scope === "team" && (
          <Field label="Team" htmlFor="c-team"><select id="c-team" className="pf-select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">Choose a team</option>
            {(teams.data?.teams || []).filter((t) => t.isMember || can(ws.data, "teams.manage")).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select></Field>
        )}
      </div>
      <div><Button primary disabled={act.busy || !name.trim() || (scope === "team" && !teamId)} onClick={create}>Create collection</Button></div>
      <InlineError error={act.error} />
    </div>
  );
}

function CollectionsTab() {
  const org = useActiveOrg();
  const ws = useWorkspace();
  const cols = useQuery({ queryKey: ["platform", "collections", org], queryFn: () => platformApi.collections(), retry: false });
  const [selected, setSelected] = useState<string | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const search = useQuery({ queryKey: ["platform", "search", org, submitted], queryFn: () => platformApi.search(submitted), enabled: submitted.trim().length > 1 });
  const list = cols.data?.collections || [];
  const current = list.find((c) => c.id === selected) || null;
  const canWrite = can(ws.data, "knowledge.write");

  return (
    <>
      <p style={{ fontSize: 12.5, color: "#43433F", margin: "0 0 12px", lineHeight: 1.5 }}>
        Collections are shared by scope: only you, a team, or the whole organization. The server checks the scope on every search, including an agent's, so a team's collection is never read by another team's agents.
      </p>
      {canWrite && <div style={{ marginBottom: 12 }}><Button primary onClick={() => setSelected("new")}>New collection</Button></div>}
      <div className="pf-stack fade-once">
        <PlatformErrorBanner error={cols.error} what="Knowledge" />
        <form className="flex items-center" style={{ gap: 8, maxWidth: 640 }} onSubmit={(e) => { e.preventDefault(); setSubmitted(query); }}>
          <input aria-label="Search knowledge" className="pf-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search every collection you can read" />
          <Button primary type="submit" disabled={query.trim().length < 2}>Search</Button>
        </form>
        {submitted.trim().length > 1 && (
          <Section title={`Results for "${submitted}"`} aside={search.data ? `${search.data.results.length} passage${search.data.results.length === 1 ? "" : "s"} in ${search.data.searchedCollections} collection${search.data.searchedCollections === 1 ? "" : "s"}` : undefined}>
            {search.data && (
              <p style={{ fontSize: 12, color: "#8F8A81", margin: "0 0 8px" }}>
                {search.data.mode === "hybrid" ? "Searched by meaning and by words." : "Searched by words."}{search.data.note ? ` ${search.data.note}` : ""}
              </p>
            )}
            {search.isLoading ? <Loading rows={2} /> : search.error ? <PlatformErrorBanner error={search.error} what="Search" /> : (search.data?.results || []).length === 0 ? (
              <p style={{ fontSize: 12.5, color: "#8F8A81", margin: 0 }}>{search.data?.mode === "hybrid" ? "Nothing matched by meaning or by words." : "Nothing matched. Word search looks for the words themselves, so try the terms the document uses."}</p>
            ) : (
              <div className="pf-list">
                {(search.data?.results || []).map((r, i) => (
                  <button key={`${r.documentId}-${r.chunk}`} type="button" className="pf-row w-full text-left" style={{ alignItems: "flex-start" }} onClick={() => setSelected(r.collectionId)}>
                    <span style={{ fontSize: 12, color: "#8F8A81", minWidth: 22 }}>[{i + 1}]</span>
                    <div className="pf-row-main">
                      <div style={{ fontSize: 13.5, color: "#1F1D1A", lineHeight: 1.55 }}><Snippet text={r.snippet} /></div>
                      <div className="pf-row-sub">{r.citation}{r.matchedBy?.length ? ` · matched by ${r.matchedBy.join(" and ")}` : ""}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Section>
        )}

        {cols.isLoading && <Loading rows={3} />}
        {cols.data && (
          <div className="hv-detail" style={{ gridTemplateColumns: "minmax(0, 300px) minmax(0, 1fr)" }}>
            <div>
              {list.length === 0 ? (
                <EmptyState icon={<IconLibrary size={18} />} title="No collections yet" body={canWrite ? "Create a collection, add documents, then give agents access to it." : "Nobody has shared a collection with you yet."} />
              ) : (
                <div className="pf-list">
                  {list.map((c) => (
                    <button key={c.id} type="button" className="pf-row w-full text-left" style={selected === c.id ? { background: "#F6F5F1" } : undefined} onClick={() => setSelected(c.id)}>
                      <div className="pf-row-main"><div className="pf-row-title">{c.name}</div><div className="pf-row-sub">{scopeLabel(c)} · {c.documentCount} doc{c.documentCount === 1 ? "" : "s"}</div></div>
                    </button>
                  ))}
                </div>
              )}
              <p style={{ fontSize: 12, color: "#8F8A81", margin: "10px 0 0" }}>Files in the Finance Vault stay in <a href="/library" style={{ textDecoration: "underline" }}>Vault</a>.</p>
            </div>
            <div>
              {selected === "new" ? <NewCollection onCreated={(id) => setSelected(id)} />
                : current ? <CollectionView key={current.id} c={current} onDeleted={() => setSelected(null)} />
                : list.length > 0 && <p style={{ fontSize: 13, color: "#8F8A81", margin: 0 }}>Choose a collection to see its documents.</p>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}


// ── Records and workspace documents (retrieval index) ──

const INK = "#191917";
const BODY = "#43433F";
const FAINT = "#6E6E69";
const LINE = "rgba(25,25,23,0.08)";
const WARN = "#8C6826";
const TEXT_FILE = /\.(txt|md|markdown|csv|tsv|json|log)$/i;

// One Knowledge page for both halves of what Starlane can look up:
//   - records and workspace documents (record retrieval, lib/routes/retrieval.js),
//     which agents, decisions and Ask Starlane cite;
//   - shared collections with a scope (personal, team, organization;
//     lib/platform), searched by people and by agents that were given access.
type Tab = "search" | "collections" | "documents" | "index";
const TABS = [
  { key: "search", label: "Search records" },
  { key: "collections", label: "Collections" },
  { key: "documents", label: "Workspace documents" },
  { key: "index", label: "What is indexed" },
];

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
  const initialTab = params?.get("tab");
  const [tab, setTab] = useState<Tab>(doc ? "documents" : initialTab === "collections" ? "collections" : "search");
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
        <PageHeader title="Knowledge" subtitle="Your records, workspace documents and shared collections: what people, agents, decisions and Ask Starlane look things up in, with the source of every answer" />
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
          {tab === "collections" && <CollectionsTab />}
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
