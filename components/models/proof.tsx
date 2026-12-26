"use client";

// Proof: the files behind a line of the record, the detail behind each yes,
// who let a model go live, and everything behind one point of the guidance.

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm, type QuickField } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { can, count, day, modelsApi, stamp, todayIST, type About, type Access, type Behind, type Changed, type Claim, type ClaimKey, type Detail, type GoLiveStep, type Proof } from "@/lib/modelInventory";

type Props = { d: Detail; onSaved: (r: Changed) => void };
const TYPES = ".pdf,.xlsx,.xls,.docx,.csv,.txt,.eml,.msg,.png,.jpg,.jpeg", LIMIT = 20;
const NAME_KEY = "halvor_my_name";
const lastName = () => { try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; } };
const keepName = (n: string) => { try { localStorage.setItem(NAME_KEY, n.trim()); } catch { /* storage off */ } };
const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/** A link, not a button, so that a Viewer can open a file where the rest of the page is locked. */
function FileLink({ p, onError }: { p: Proof; onError: (m: string | null) => void }) {
  const get = async (e: React.MouseEvent) => { e.preventDefault(); onError(null); try { await modelsApi.downloadProof(p); } catch (x) { onError((x as Error).message); } };
  return <a href={`#file-${p.id}`} onClick={get}>{p.file_name}</a>;
}

function FileLine({ p, access, onTaken }: { p: Proof; access?: Access; onTaken?: (r: Changed | Behind) => void }) {
  const [act, setAct] = useState<"print" | "back" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const back = p.taken_back;
  return (
    <li>
      <div>
        {back ? <><del>{p.file_name}</del> <span className="mi-soft">Taken back by {back.by} on {stamp(back.created_at)}. {back.reason}</span></> : <FileLink p={p} onError={setErr} />}
        <div className="mi-soft">{size(p.size)}, added by {p.added_by} on {stamp(p.created_at)}{p.account_email && `, signed in as ${p.account_email}`}</div>
        {p.note && <div className="mi-soft">{p.note}</div>}
        {act === "print" && <div className="mi-soft">Fingerprint (SHA-256) <span className="mi-print">{p.sha256}</span></div>}
        <ErrorLine>{err}</ErrorLine>
      </div>
      <span className="flex gap-3">
        <a href={`#print-${p.id}`} className="mi-soft" onClick={(e) => { e.preventDefault(); setAct(act === "print" ? null : "print"); }}>Fingerprint</a>
        {!back && onTaken && can(access, "Approver") && act !== "back" && <button type="button" className="sp-link" onClick={() => setAct("back")}>Take back</button>}
      </span>
      {act === "back" && onTaken && <div style={{ flex: "1 1 100%" }}><QuickForm submit="Take the file back" onCancel={() => setAct(null)} start={{ taken_by: lastName() }} onSubmit={async (b) => { onTaken(await modelsApi.takeBackProof(p.id, b)); setAct(null); }}
        fields={[{ key: "reason", label: "Why", required: true, hint: "The file is deleted. This line and the reason stay." }, { key: "taken_by", label: "Your name", required: true }]} /></div>}
    </li>
  );
}

function AttachForm<R>({ onAdd, onSaved, onCancel }: { onAdd: (f: File, v: Record<string, string>) => Promise<R>; onSaved: (r: R) => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const big = !!file && file.size > LIMIT * 1024 * 1024;
  return (
    <QuickForm submit="Attach the file" busyText="Attaching…" onCancel={onCancel} start={{ added_by: lastName() }} ready={!!file && !big} onSubmit={async (v) => { const r = await onAdd(file!, v); keepName(v.added_by); onSaved(r); }}
      fields={[{ key: "note", label: "What it shows" }, { key: "added_by", label: "Your name", required: true }]}>
      <div style={{ marginTop: 14 }}><Labelled label="File" required hint={big ? `This file is ${size(file!.size)}. The limit is ${LIMIT} MB.` : `PDF, Excel, Word, CSV, email or picture, up to ${LIMIT} MB. Halvor keeps its fingerprint, so a later change shows.`}>{(id) => <input id={id} type="file" accept={TYPES} style={{ height: "auto" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />}</Labelled></div>
    </QuickForm>
  );
}

/** The files on one line, with a way to add one. */
export function FileList<R>({ files, access, what = "Attach a file", onAdd, onSaved }: { files: Proof[]; access?: Access; what?: string; onAdd: (f: File, v: Record<string, string>) => Promise<R>; onSaved: (r: R | Changed | Behind) => void }) {
  const [adding, setAdding] = useState(false);
  return (
    <div style={{ marginTop: 10 }}>
      {files.length > 0 && <ul className="mi-files">{files.map((p) => <FileLine key={p.id} p={p} access={access} onTaken={onSaved} />)}</ul>}
      {adding ? <AttachForm onAdd={onAdd} onSaved={(r) => { setAdding(false); onSaved(r); }} onCancel={() => setAdding(false)} /> : can(access, "Editor") && <button type="button" className="sp-link" style={{ marginTop: files.length ? 6 : 0 }} onClick={() => setAdding(true)}>{what}</button>}
    </div>
  );
}

const ASK: Partial<Record<About, string>> = { validation: "Attach the signed report", finding: "Attach the proof", incident: "Attach a file", contract: "Attach the contract", notice: "Attach a screenshot or the approved text", fallback: "Attach the test record", go_live: "Attach the signed approval" };
export function ProofFiles({ d, about, refId, onSaved }: Props & { about: About; refId?: string }) {
  const files = d.model.proofs.filter((p) => p.about === about && (!refId || p.ref_id === refId));
  return <FileList files={files} access={d.access} what={ASK[about]} onSaved={(r) => onSaved(r as Changed)} onAdd={(f, v) => modelsApi.addProof(d.model.id, f, { ...v, about, ...(refId && { ref_id: refId }) })} />;
}

// ---- the detail behind each yes -------------------------------------------
type Part = { key: string; label: string; field: Omit<QuickField, "key" | "label"> };
const CLAIMS: Record<ClaimKey, { title: string; why: string; add: string; none: string; parts: Part[] }> = {
  contract: {
    title: "Vendor contract", add: "Write down the clauses", none: "No clause", why: "The RBI asks that the contract covers documents, audit rights and leaving the vendor (paragraph 45).",
    parts: [{ key: "contract", label: "The contract and its date", field: { required: true, wide: true } }, { key: "documents", label: "Clause on documents", field: { hint: "The number, or empty if there is none." } }, { key: "audit", label: "Clause on audit rights", field: {} }, { key: "exit", label: "Clause on leaving", field: {} }],
  },
  notice: {
    title: "What customers are told", add: "Write down the words", none: "Not written down", why: "Customers should know that AI is used and how to reach a person (paragraph 55).",
    parts: [{ key: "words", label: "The words customers see", field: { type: "long", required: true, wide: true } }, { key: "place", label: "Where they see them", field: { required: true } }, { key: "person", label: "How they reach a person", field: { required: true } }],
  },
  fallback: {
    title: "What takes over when it is off", add: "Write down the fallback", none: "Not written down", why: "Who runs the work by hand, and when that was last tried.",
    parts: [{ key: "what", label: "What takes over", field: { type: "long", required: true, wide: true } }, { key: "run_by", label: "Who runs it by hand", field: { required: true } }, { key: "tried_on", label: "Last tried on", field: { type: "date" } }, { key: "went", label: "How it went", field: { type: "long", wide: true } }],
  },
};

function ClaimCard({ d, onSaved, k }: Props & { k: ClaimKey }) {
  const [edit, setEdit] = useState(false);
  const t = CLAIMS[k], c: Claim | undefined = d.model.claims[k], m = d.model;
  const yes = k === "contract" ? m.vendor_contract === "Yes" && "The record says Yes" : k === "notice" ? m.customers_told === "Yes" && "The record says Yes" : m.fallback && `The record says: ${m.fallback}`;
  const start = c ? Object.fromEntries(t.parts.map((p) => [p.key, c.detail[p.key] || ""])) : k === "fallback" ? { what: m.fallback || "" } : {};
  return (
    <section className="mi-card" aria-label={t.title}>
      <div className="mi-row"><h2 className="mi-h2">{t.title}</h2>{!edit && can(d.access, "Editor") && <button type="button" className={c ? "sp-btn" : "sp-go"} onClick={() => setEdit(true)}>{c ? "Change" : t.add}</button>}</div>
      {!c && !edit && <p className="mi-text" style={{ marginTop: 8 }}>{t.why} {yes ? `${yes.replace(/\.$/, "")}, with nothing behind it yet.` : "Nothing is written down yet."}</p>}
      {c && !edit && <>
        <dl className="mi-dl" style={{ marginTop: 14 }}>{t.parts.map((p) => { const v = c.detail[p.key]; return <div key={p.key} className={p.field.wide ? "is-wide" : undefined}><dt>{p.label}</dt><dd className={v || p.key === "went" ? undefined : "is-missing"}>{(p.field.type === "date" ? day(v) : v) || (p.field.type === "date" ? "Never tried" : p.key === "went" ? "Not written down" : t.none)}</dd></div>; })}</dl>
        <p className="mi-soft" style={{ marginTop: 12 }}>Written down by {c.said_by} on {stamp(c.created_at)}{c.account_email && `, signed in as ${c.account_email}`}</p>
      </>}
      {edit && <QuickForm submit="Save" onCancel={() => setEdit(false)} start={{ ...start, said_by: lastName() }} onSubmit={async (b) => { onSaved(await modelsApi.saveClaim(m.id, { ...b, claim: k })); keepName(b.said_by); setEdit(false); }}
        fields={[...t.parts.map((p) => ({ key: p.key, label: p.label, ...p.field, ...(p.field.type === "date" && { max: d.today }) })), { key: "said_by", label: "Your name", required: true }]} />}
      <ProofFiles d={d} about={k} onSaved={onSaved} />
    </section>
  );
}

const PLACE: Record<About, string> = { validation: "Validation", finding: "Finding", incident: "Incident", drill: "Switch-off drill", contract: "Vendor contract", notice: "What customers are told", fallback: "What takes over", go_live: "Approval to go live", gap: "Whole company" };
export function ProofTab({ d, onSaved }: Props) {
  const m = d.model, vendor = m.source === "Vendor" || m.source === "In-house on a vendor model";
  const rest = m.proofs.filter((p) => !(p.about in CLAIMS));
  return (
    <>
      {vendor && <ClaimCard d={d} k="contract" onSaved={onSaved} />}
      <ClaimCard d={d} k="notice" onSaved={onSaved} />
      <ClaimCard d={d} k="fallback" onSaved={onSaved} />
      <section className="mi-card" aria-labelledby="mi-pf-h">
        <h2 id="mi-pf-h" className="mi-h2">{rest.length ? `${count(rest.length, "file")} on other lines` : "Files on other lines"}</h2>
        <p className="mi-soft" style={{ marginTop: 6 }}>Attach a file where it belongs: on a validation, a finding, an incident or a drill.</p>
        {rest.length > 0 && <ul className="mi-files">{rest.map((p) => <FileLine key={p.id} p={{ ...p, note: [PLACE[p.about], p.note].filter(Boolean).join(". ") }} />)}</ul>}
      </section>
    </>
  );
}

// ---- going live -------------------------------------------------------------
const until = (s: GoLiveStep) => (s.ends_on ? ` until ${day(s.ends_on)}` : "");
export function GoLive({ d, onSaved, onStale }: Props & { onStale: () => void }) {
  const [act, setAct] = useState<"ask" | "approve" | "refuse" | null>(null);
  const m = d.model, { approval: a, ask, refused } = m.go_live, live = m.status.startsWith("Live"), approver = can(d.access, "Approver");
  const over = !!a?.ends_on && a.ends_on < d.today;
  const done = (r: Changed) => { setAct(null); onSaved(r); };
  return (
    <section className="mi-card" aria-labelledby="mi-live-h">
      <div className="mi-row">
        <h2 id="mi-live-h" className="mi-h2">Going live</h2>
        {!act && <div className="flex gap-2 flex-wrap">
          {ask && approver && <button type="button" className="sp-btn" onClick={() => setAct("refuse")}>Refuse</button>}
          {approver && <button type="button" className={ask || (live && !a) ? "sp-go" : "sp-btn"} onClick={() => setAct("approve")}>{a ? "Decide again" : "Approve"}</button>}
          {!ask && can(d.access, "Editor") && (!approver || d.two_people) && <button type="button" className="sp-btn" onClick={() => setAct("ask")}>Ask for approval</button>}
        </div>}
      </div>
      <div className="mi-text" style={{ marginTop: 10 }}>
        {a ? <p>{a.done_by} approved it to go {a.to_status!.toLowerCase()}{until(a)}, on {stamp(a.created_at)}. {over && <span className="mi-bad">The exception has ended.</span>}</p>
          : live ? <p><span className="mi-bad">Live without approval.</span> The record says it is live, but nobody is named for that decision.</p>
          : <p>Not live. An Approver decides when it may be.</p>}
        {a && <p className="mi-soft" style={{ marginTop: 3 }}>Why: {a.reason?.replace(/[.\s]+$/, "")}.{a.account_email && ` Signed in as ${a.account_email}.`}</p>}
        {!!a?.still_open?.length && <p className="mi-soft" style={{ marginTop: 3 }}>Still open that day: {a.still_open.join("; ")}.</p>}
        {ask && <p style={{ marginTop: 8 }}>{ask.done_by} asked on {stamp(ask.created_at)} to make it {ask.to_status!.toLowerCase()}{until(ask)}: {ask.reason}</p>}
        {refused && <p style={{ marginTop: 8 }}>{refused.done_by} refused on {stamp(refused.created_at)}: {refused.reason}</p>}
      </div>
      {act === "refuse" && <QuickForm submit="Refuse" onCancel={() => setAct(null)} onSubmit={async (b) => done(await modelsApi.goLive(m.id, { ...b, step: "refuse" }))} fields={[{ key: "done_by", label: "Who is deciding", required: true }, { key: "reason", label: "Why", type: "long", required: true, wide: true }]} />}
      {(act === "ask" || act === "approve") && <LiveForm key={act} d={d} step={act} onSaved={done} onCancel={() => setAct(null)} onStale={onStale} />}
      {(a || m.proofs.some((p) => p.about === "go_live")) && <ProofFiles d={d} about="go_live" onSaved={onSaved} />}
    </section>
  );
}

function LiveForm({ d, step, onSaved, onCancel, onStale }: Props & { step: "ask" | "approve"; onCancel: () => void; onStale: () => void }) {
  const ask = d.model.go_live.ask;
  const [to, setTo] = useState(ask?.to_status || (d.model.status === "Live with exception" ? "Live with exception" : "Live"));
  const except = to === "Live with exception", open = d.open_if_live[to] || [];
  const tomorrow = new Date(Date.parse(`${todayIST()}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const fields: QuickField[] = [{ key: "done_by", label: step === "ask" ? "Your name" : "Who is deciding", required: true }, { key: "reason", label: "Why", type: "long", required: true, wide: true, hint: step === "approve" ? "Printed in the evidence report with the sign-in that recorded it." : undefined }];
  const [ends, setEnds] = useState(ask?.ends_on || "");
  const send = async (b: Record<string, string>) => {
    try { onSaved(await modelsApi.goLive(d.model.id, { ...b, step, to, ...(except && { ends_on: ends }), ...(step === "approve" && { seen: open }) })); } catch (x) {
      if ((x as { code?: string }).code === "STATE_CHANGED") onStale();
      throw x;
    }
  };
  return (
    <QuickForm submit={step === "ask" ? "Ask for approval" : except ? "Approve the exception" : "Approve it to go live"} fields={fields} onSubmit={send} onCancel={onCancel} ready={!except || ends >= tomorrow}>
      <div className="mi-form" style={{ marginTop: 14 }}>
        <div className="mi-field" role="group" aria-label="What it may do"><span className="mi-text">What it may do</span><div className="mi-seg">{["Live", "Live with exception"].map((x) => <button key={x} type="button" aria-pressed={to === x} onClick={() => setTo(x)}>{x}</button>)}</div></div>
        {except && <Labelled label="The exception ends on" required hint="After this day it shows as ended.">{(id) => <input id={id} type="date" min={tomorrow} value={ends} onChange={(e) => setEnds(e.target.value)} />}</Labelled>}
      </div>
      <div className="mi-behind">
        {open.length ? <><p className="mi-text"><b style={{ fontWeight: 500 }}>Still open if it is live today</b></p><ul style={{ marginTop: 6 }}>{open.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0", border: 0 }}>{x}</li>)}</ul><p className="mi-soft" style={{ marginTop: 6 }}>{step === "approve" ? "This list is kept with your approval." : "The person who decides sees this list too."}</p></> : <p className="mi-text">Nothing would be open on its record.</p>}
      </div>
    </QuickForm>
  );
}

// ---- what stands behind one point ---------------------------------------------
function Panel({ q, empty, children }: { q: { data?: Behind; isLoading: boolean; error: unknown }; empty: string; children?: React.ReactNode }) {
  const b = q.data, [err, setErr] = useState<string | null>(null);
  return (
    <div className="mi-behind" role="region" aria-label="Proof">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {!!q.error && <ErrorLine>{(q.error as Error).message}</ErrorLine>}
      {b && <>
        {!b.items.length && !b.written && !b.files.length && <p className="mi-text">{empty}</p>}
        {b.written && <p className="mi-text" style={{ marginBottom: b.items.length ? 12 : 0 }}><b style={{ fontWeight: 500 }}>Written by your team{b.written.owner && `, owner ${b.written.owner}`}.</b> {b.written.text}</p>}
        {b.items.length > 0 && <ul>{b.items.map((x, i) => (
          <li key={i}>
            <p className="mi-text"><Link href={`/models/${x.model.id}`} style={{ fontWeight: 500 }}>{x.model.name}</Link>. {x.claim}</p>
            <p className="mi-soft">{[x.by, x.on && day(x.on), x.account && `signed in as ${x.account}`].filter(Boolean).join(", ")}</p>
            {x.files.length ? <p className="mi-soft mi-files">{x.files.map((p) => <span key={p.id} style={{ display: "block" }}><FileLink p={p} onError={setErr} />, added by {p.added_by} on {stamp(p.created_at)}</span>)}</p> : <p className="mi-soft">No file attached.</p>}
          </li>
        ))}</ul>}
        {b.total > b.items.length && <p className="mi-soft">The first {b.items.length} of {b.total}. The evidence report lists more.</p>}
        <ErrorLine>{err}</ErrorLine>
        {children}
      </>}
    </div>
  );
}

export function BehindPoint({ modelId, pointKey }: { modelId: string; pointKey: string }) {
  const q = useQuery({ queryKey: ["model-inventory", "proof", modelId, pointKey], queryFn: () => modelsApi.behindPoint(modelId, pointKey), staleTime: 0, retry: 1 });
  return <Panel q={q} empty="Nothing is on record for this point yet." />;
}

export function BehindGap({ gapKey }: { gapKey: string }) {
  const qc = useQueryClient(), key = ["model-inventory", "proof", "gap", gapKey];
  const q = useQuery({ queryKey: key, queryFn: () => modelsApi.behindGap(gapKey), staleTime: 0, retry: 1 });
  const access = useQuery({ queryKey: ["model-inventory"], queryFn: modelsApi.overview, staleTime: 15_000, retry: 1 }).data?.access;
  return (
    <Panel q={q} empty="Nothing is on record for this yet. Attach the policy, minutes or letter that shows it.">
      <FileList files={q.data?.files || []} access={access} what="Attach a file for the whole company" onAdd={(f, v) => modelsApi.addGapProof(gapKey, f, v)} onSaved={(r) => { qc.setQueryData(key, r as Behind); qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] }); }} />
    </Panel>
  );
}
