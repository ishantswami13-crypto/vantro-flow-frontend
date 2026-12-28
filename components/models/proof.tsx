"use client";

// Proof: the files behind a line of the record, the detail behind each yes,
// who let a model go live, and everything behind one point of the guidance.

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm, type QuickField } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { AgentLimits } from "@/components/models/agentlimits";
import { Reasons } from "@/components/models/reasons";
import { can, count, day, modelsApi, plusMonths, stamp, todayIST, type About, type Access, type Behind, type Changed, type Claim, type ClaimKey, type Detail, type GoLiveStep, type Proof } from "@/lib/modelInventory";

type Props = { d: Detail; onSaved: (r: Changed) => void };
const TYPES = ".pdf,.xlsx,.xlsm,.xlsb,.xls,.ods,.docx,.csv,.txt,.eml,.msg,.png,.jpg,.jpeg,.py,.ipynb,.r,.sas,.sql,.json", LIMIT = 20;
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
        {/\.(xlsm|xlsb)$/i.test(p.file_name) && !back && <div className="mi-soft">This kind of file can hold macros. Open it with macros switched off.</div>}
        {act === "print" && <div className="mi-soft">Fingerprint (SHA-256) <span className="mi-print">{p.sha256}</span></div>}
        <ErrorLine>{err}</ErrorLine>
      </div>
      <span className="flex gap-3">
        <a href={`#print-${p.id}`} className="mi-soft" onClick={(e) => { e.preventDefault(); setAct(act === "print" ? null : "print"); }}>Fingerprint</a>
        {!back && onTaken && can(access, "Approver") && act !== "back" && <button type="button" className="sp-link" onClick={() => setAct("back")}>Take back</button>}
      </span>
      {act === "back" && onTaken && <div style={{ flex: "1 1 100%" }}><QuickForm submit="Take the file back" onCancel={() => setAct(null)} onSubmit={async (b) => { onTaken(await modelsApi.takeBackProof(p.id, b)); setAct(null); }}
        fields={[{ key: "reason", label: "Why", required: true, hint: "The file is deleted. This line and the reason stay." }, { key: "taken_by", label: "Your name", required: true }]} /></div>}
    </li>
  );
}

function AttachForm<R>({ onAdd, onSaved, onCancel }: { onAdd: (f: File, v: Record<string, string>) => Promise<R>; onSaved: (r: R) => void; onCancel: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const big = !!file && file.size > LIMIT * 1024 * 1024;
  return (
    <QuickForm submit="Attach the file" busyText="Attaching…" onCancel={onCancel} ready={!!file && !big} onSubmit={async (v) => { const r = await onAdd(file!, v); onSaved(r); }}
      fields={[{ key: "note", label: "What it shows" }, { key: "added_by", label: "Your name", required: true }]}>
      <div style={{ marginTop: 14 }}><Labelled label="File" required hint={big ? `This file is ${size(file!.size)}. The limit is ${LIMIT} MB.` : `PDF, Excel, Word, CSV, email, picture or code, up to ${LIMIT} MB. Halvor keeps its fingerprint, so a later change shows. It does not look for viruses.`}>{(id) => <input id={id} type="file" accept={TYPES} style={{ height: "auto" }} onChange={(e) => setFile(e.target.files?.[0] || null)} />}</Labelled></div>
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

const ASK: Partial<Record<About, string>> = { validation: "Attach the signed report", finding: "Attach the proof", incident: "Attach a file", contract: "Attach the contract", notice: "Attach a screenshot or the approved text", fallback: "Attach the test record", agent: "Attach the approval or the list of access", reasons: "Attach the check against real cases", stress: "Attach the results", explain: "Attach an example", retired: "Attach the approval", go_live: "Attach the signed approval" };
export function ProofFiles({ d, about, refId, onSaved }: Props & { about: About; refId?: string }) {
  const files = d.model.proofs.filter((p) => p.about === about && (!refId || p.ref_id === refId));
  return <FileList files={files} access={d.access} what={ASK[about]} onSaved={(r) => onSaved(r as Changed)} onAdd={(f, v) => modelsApi.addProof(d.model.id, f, { ...v, about, ...(refId && { ref_id: refId }) })} />;
}

// ---- the detail behind each yes -------------------------------------------
type Part = { key: string; label: string; field: Omit<QuickField, "key" | "label">; /** The choices come from the server. */ explain?: boolean };
/** Parts that may stay empty without anything being wrong. */
const MAY_BE_EMPTY = ["went", "ends_on", "mitigants", "next", "controls", "told", "replaced_by", "keep_until", "differs", "libraries", "checked", "allowed"];
// The limits of an agent and the reasons for a refusal have cards of their own.
const REQ = { required: true } as const, LONG = { type: "long", wide: true } as const, DATE = { type: "date" } as const;
const CLAIMS: Record<Exclude<ClaimKey, "agent" | "reasons">, { title: string; why: string; add: string; none: string; submit?: string; parts: Part[] }> = {
  document: {
    title: "The finished model document", add: "Write it down", none: "Not written down", why: "Halvor drafts it on the Overview tab. When your team has finished it, say where it is kept and attach it here (paragraph 23).",
    parts: [{ key: "where", label: "Its name, and where it is kept", field: { ...LONG, ...REQ } }, { key: "written_by", label: "Written by", field: REQ }, { key: "written_on", label: "Date of this version", field: { ...DATE, ...REQ } }, { key: "agreed_by", label: "Read and agreed by", field: { hint: "Someone other than the writer." } }],
  },
  training: {
    title: "Who was trained on it", add: "Write down the training", none: "Not written down", why: "People who work with its results should know what it can do, and when to go against it (paragraph 58).",
    parts: [{ key: "who", label: "Who was trained, and how many", field: { ...LONG, ...REQ } }, { key: "what", label: "What they learned", field: { ...LONG, ...REQ, hint: "For example: what it looks at, where it is weak, how to overrule it and whom to tell." } }, { key: "trained_on", label: "Trained on", field: { ...DATE, ...REQ } }, { key: "by", label: "Trained by", field: REQ }, { key: "checked", label: "How you know that they understood", field: LONG }, { key: "next_due", label: "Next training due", field: DATE }],
  },
  exit_plan: {
    title: "How to leave this vendor", add: "Write down the plan", none: "Not written down", why: "What you do when the vendor stops, raises the price or is no longer good enough (paragraphs 45 and 46).",
    parts: [{ key: "replacement", label: "What would take its place", field: { ...LONG, ...REQ } }, { key: "notice", label: "Notice in the contract", field: { ...REQ, hint: "For example: 90 days." } }, { key: "time", label: "How long the move takes", field: REQ }, { key: "data_back", label: "How you get your data and records back", field: { ...LONG, ...REQ } }, { key: "owner", label: "Who leads the move", field: REQ }, { key: "rehearsed_on", label: "Last rehearsed on", field: DATE }, { key: "review_on", label: "Next review of the plan", field: DATE }],
  },
  data_place: {
    title: "Where customer data goes", add: "Write it down", none: "Not written down", why: "For a model that runs on somebody else's cloud or AI service. Your outsourcing and digital lending rules may ask where data is kept. Halvor writes down your answer and does not judge it.",
    parts: [{ key: "service", label: "The cloud or AI service", field: { ...REQ, hint: "Or: our own servers." } }, { key: "sent", label: "What is sent to it", field: { ...LONG, ...REQ } }, { key: "countries", label: "Countries where it is processed and kept", field: REQ }, { key: "abroad", label: "Does any of it leave India", field: { type: "choice", options: ["No", "Yes", "Not known"], required: true } }, { key: "kept", label: "How long the service keeps it, and whether it trains on it", field: LONG }, { key: "allowed", label: "Who agreed to that, and on what ground", field: { ...LONG, hint: "Needed when data leaves India." } }],
  },
  built_on: {
    title: "What it is built on", add: "Write it down", none: "Not written down", why: "A language model stands on one that somebody else published. When that one changes, so does yours (paragraphs 46 and 47).",
    parts: [{ key: "base", label: "The exact model, and who published it", field: { ...LONG, ...REQ } }, { key: "revision", label: "Its revision, and the fingerprint of its files", field: LONG }, { key: "licence", label: "Its licence, and what that allows", field: LONG }, { key: "service", label: "The company whose service it runs on", field: { hint: "Or: our own servers." } }, { key: "libraries", label: "Main libraries, with versions", field: { ...LONG, hint: "One on a line." } }, { key: "watched", label: "How you learn that the base changed", field: LONG }],
  },
  approved_file: {
    title: "The approved file", add: "Write it down", none: "Not written down", why: "For a model that is a spreadsheet or a script. Attach the approved copy, and Halvor can tell if the file in use is still the same one.",
    parts: [{ key: "place", label: "Where the approved file is kept", field: { ...REQ, wide: true } }, { key: "who_changes", label: "Who may change it", field: REQ }, { key: "checked_on", label: "File in use last compared on", field: DATE }, { key: "differs", label: "What differed", field: LONG }],
  },
  stress: {
    title: "Test with wrong, extreme or hostile input", add: "Write down the test", none: "Not written down", why: "What it does with missing, extreme or false values, or with somebody who tries to trick it (paragraph 50).",
    parts: [{ key: "tried", label: "What was tried", field: { type: "long", required: true, wide: true, hint: "For example: income left empty, income of 1 crore, a PAN used twice, and an instruction hidden in a document." } }, { key: "found", label: "What happened", field: { type: "long", required: true, wide: true } }, { key: "tested_on", label: "Tested on", field: { type: "date", required: true } }, { key: "tested_by", label: "Tested by", field: { required: true } }, { key: "held", label: "Did it hold up?", field: { type: "choice", options: ["Yes", "Partly", "No"], required: true } }, { key: "next", label: "What must change", field: { type: "long", wide: true, hint: "Needed when it did not hold up fully." } }],
  },
  explain: {
    title: "How far its results can be explained", add: "Write it down", none: "Not written down", why: "A model that refuses people needs more than one that sorts a list. Paragraph 49 asks for results that can be explained as far as the use needs.",
    parts: [{ key: "needed", label: "What its use needs", explain: true, field: { type: "choice", required: true } }, { key: "reached", label: "What it can do now", explain: true, field: { type: "choice", required: true } }, { key: "why", label: "Why that is enough for its use", field: { type: "long", required: true, wide: true } }, { key: "controls", label: "What you do about the difference", field: { type: "long", wide: true, hint: "Needed when it explains less than its use needs. For example, a person decides each case." } }],
  },
  retired: {
    title: "Taking it out of use for good", add: "Take it out of use", none: "Not written down", submit: "Take it out of use for good", why: "When it is no longer needed. The record stays, with the reason and how you know that nothing still uses it.",
    parts: [{ key: "retired_on", label: "Out of use since", field: { type: "date", required: true } }, { key: "approved_by", label: "Approved by", field: { required: true } }, { key: "why", label: "Why", field: { type: "long", required: true, wide: true } }, { key: "checked", label: "How you know that nothing still uses it", field: { type: "long", required: true, wide: true } }, { key: "told", label: "Who was told", field: {} }, { key: "replaced_by", label: "What took its place", field: {} }, { key: "keep_until", label: "Its records are kept until", field: { type: "date" } }],
  },
  contract: {
    title: "Vendor contract", add: "Write down the clauses", none: "No clause", why: "The RBI asks that the contract covers documents, audit rights, keeping the service running and leaving the vendor (paragraph 45).",
    parts: [{ key: "contract", label: "The contract and its date", field: { required: true, wide: true } }, { key: "documents", label: "Clause on documents", field: { hint: "The number, or empty if there is none." } }, { key: "audit", label: "Clause on audit rights", field: {} }, { key: "continuity", label: "Clause on keeping the service running", field: {} }, { key: "exit", label: "Clause on leaving", field: {} }, { key: "ends_on", label: "Contract ends on", field: { type: "date" } }, { key: "register", label: "Line in your outsourcing register", field: { hint: "If you treat it as an outsourcing. Halvor does not decide that." } },
      { key: "mitigants", label: "What the vendor does not give, and what you do about it", field: { type: "long", wide: true, hint: "Paragraph 45 asks for this when a clause is missing. For example: we test its output each quarter, and a second vendor is ready." } }],
  },
  notice: {
    title: "What customers are told", add: "Write down the words", none: "Not written down", why: "Customers should know that AI is used and how to reach a person (paragraph 55).",
    parts: [{ key: "words", label: "The words customers see", field: { type: "long", required: true, wide: true } }, { key: "place", label: "Where they see them", field: { required: true } }, { key: "person", label: "How they reach a person", field: { required: true } }],
  },
  fallback: {
    title: "What takes over when it is off", add: "Write down the fallback", none: "Not written down", why: "Who runs the work by hand, and when that was last tried.",
    parts: [{ key: "what", label: "What takes over", field: { type: "long", required: true, wide: true } }, { key: "run_by", label: "Who runs it by hand", field: { required: true } }, { key: "tried_on", label: "Last tried on", field: { type: "date" } }, { key: "went", label: "How it went", field: { type: "long", wide: true } }],
  },
  switch_off: {
    title: "How to switch it off", add: "Write down the steps", none: "Not written down", why: "The steps, so that someone on duty who has never done it can follow them at night.",
    parts: [{ key: "steps", label: "The steps", field: { type: "long", required: true, wide: true, rows: 6, hint: "One on a line, in order. End with how you check that nothing still calls it." } }, { key: "stand_in", label: "Who else may do it", field: { hint: "For when the first person is away." } }, { key: "reach", label: "How to reach them at any hour", field: { hint: "Such as the duty phone. No private numbers." } }, { key: "target_minutes", label: "Target, in minutes", field: { hint: "Your own limit. The RBI gives none." } }, { key: "back_on", label: "Who agrees before it starts again", field: { wide: true } }],
  },
};

/** Holds the file in use against the approved copy. The file stays in the browser. */
function SameFile({ files }: { files: Proof[] }) {
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  if (!files.length) return <p className="mi-soft" style={{ marginTop: 12 }}>Attach the approved copy to compare the file in use with it.</p>;
  const look = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await f.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const hit = files.find((p) => p.sha256 === sum), last = files[files.length - 1];
    setSaid(hit === last ? { ok: true, text: `${f.name} is the approved file, down to the last byte.` } : hit ? { ok: false, text: `${f.name} is an older approved file, ${hit.file_name}. The newest is ${last.file_name}.` } : { ok: false, text: `${f.name} is not the approved file ${last.file_name}. Even saving it again without a change makes it another file, so open both and compare them.` });
  };
  return (
    <div style={{ marginTop: 14 }}>
      <Labelled label="Compare the file in use" hint="It stays on this computer.">{(id) => <input id={id} type="file" onChange={look} />}</Labelled>
      {said && <p role="status" className={said.ok ? "mi-text" : "mi-text mi-bad"} style={{ marginTop: 6 }}>{said.text}</p>}
    </div>
  );
}

export function ClaimCard({ d, onSaved, k }: Props & { k: keyof typeof CLAIMS }) {
  const [edit, setEdit] = useState(false);
  const t = CLAIMS[k], c: Claim | undefined = d.model.claims[k], m = d.model, may = can(d.access, k === "retired" ? "Approver" : "Editor");
  const yes = k === "contract" ? m.vendor_contract === "Yes" && "The record says Yes" : k === "notice" ? m.customers_told === "Yes" && "The record says Yes" : k === "fallback" && m.fallback && `The record says: ${m.fallback}`;
  const start = c ? Object.fromEntries(t.parts.map((p) => [p.key, c.detail[p.key] || ""])) : k === "fallback" ? { what: m.fallback || "" } : {};
  return (
    <section className="mi-card" aria-label={t.title}>
      <div className="mi-row"><h2 className="mi-h2">{t.title}</h2>{!edit && may && <button type="button" className={c || k === "retired" ? "sp-btn" : "sp-go"} onClick={() => setEdit(true)}>{c ? "Change" : t.add}</button>}</div>
      {!c && !edit && <p className="mi-text" style={{ marginTop: 8 }}>{t.why} {yes ? `${yes.replace(/\.$/, "")}, with nothing behind it yet.` : k === "retired" ? (may ? "" : "An Approver does this.") : "Nothing is written down yet."}</p>}
      {c && !edit && <>
        <dl className="mi-dl" style={{ marginTop: 14 }}>{t.parts.map((p) => { const v = c.detail[p.key]; return <div key={p.key} className={p.field.wide ? "is-wide" : undefined}><dt>{p.label}</dt><dd className={v || MAY_BE_EMPTY.includes(p.key) || (k === "switch_off" && p.key !== "steps") ? undefined : "is-missing"}>{(p.field.type === "date" ? day(v) : v) || (p.key === "tried_on" ? "Never tried" : MAY_BE_EMPTY.includes(p.key) ? "Not written down" : t.none)}</dd></div>; })}</dl>
        {!!c.earlier?.length && <div style={{ marginTop: 12 }}><h3 className="mi-h3">Earlier</h3><ul className="mi-hist">{c.earlier.map((e, i) => <li key={i} className="mi-text">{day(e.trained_on)}: {e.who}{e.by ? `, trained by ${e.by}` : ""}</li>)}</ul></div>}
        {c.changed_on && <p className="mi-soft" style={{ marginTop: 12 }}>This changed on {day(c.changed_on)}. A validation from before that day was of something else.</p>}
        <p className="mi-soft" style={{ marginTop: 12 }}>Written down by {c.said_by} on {stamp(c.created_at)}{c.account_email && `, signed in as ${c.account_email}`}{c.model_version && `, for version ${c.model_version}`}</p>
      </>}
      {edit && <QuickForm submit={t.submit || "Save"} onCancel={() => setEdit(false)} start={start} onSubmit={async (b) => { onSaved(await modelsApi.saveClaim(m.id, { ...b, claim: k })); setEdit(false); }}
        fields={[...t.parts.map((p) => ({ key: p.key, label: p.label, ...p.field, ...(p.explain && { options: d.lists.explain }), ...(["tried_on", "tested_on", "retired_on", "written_on", "trained_on", "rehearsed_on", "checked_on"].includes(p.key) && { max: d.today }) })), { key: "said_by", label: "Your name", required: true }]} />}
      {k === "approved_file" && <SameFile files={d.model.proofs.filter((p) => p.about === "approved_file" && !p.taken_back)} />}
      {k !== "switch_off" && (k !== "retired" || c) && <ProofFiles d={d} about={k} onSaved={onSaved} />}
    </section>
  );
}

const PLACE: Record<About, string> = { validation: "Validation", finding: "Finding", incident: "Incident", drill: "Switch-off drill", contract: "Vendor contract", notice: "What customers are told", fallback: "What takes over", agent: "What this agent may do", reasons: "Reasons for a refusal", stress: "Test with hostile input", built_on: "What it is built on", data_place: "Where customer data goes", exit_plan: "How to leave the vendor", training: "Who was trained on it", document: "The model document", approved_file: "The approved file", explain: "How far results can be explained", retired: "Taken out of use", go_live: "Approval to go live", policy: "Board policy", gap: "Whole company" };
export function ProofTab({ d, onSaved }: Props) {
  const m = d.model, vendor = m.source === "Vendor" || m.source === "In-house on a vendor model";
  // Shown where it applies, and where something was written down before the record changed.
  const has = (k: "agent" | "reasons") => !!m.claims[k] || m.proofs.some((p) => p.about === k);
  const agent = !!m.cards?.agent || has("agent"), refuses = !!m.cards?.reasons || has("reasons");
  // A card stands open where the guidance asks for it, or where something is written down. The others are one button each.
  const [opened, setOpened] = useState<string[]>([]), may = can(d.access, "Editor");
  const asks = new Set(m.cards?.more);
  const MORE = (["document", "training", "exit_plan", "built_on", "data_place", "approved_file"] as const).filter((k) => k !== "exit_plan" || vendor);
  const shown = (k: (typeof MORE)[number]) => !!m.claims[k] || opened.includes(k) || asks.has(k) || m.proofs.some((p) => p.about === k);
  const rest = m.proofs.filter((p) => !(p.about in CLAIMS) && p.about !== "agent" && p.about !== "reasons");
  return (
    <>
      {agent && <AgentLimits d={d} onSaved={onSaved} />}
      {refuses && <Reasons d={d} onSaved={onSaved} />}
      {vendor && <ClaimCard d={d} k="contract" onSaved={onSaved} />}
      <ClaimCard d={d} k="notice" onSaved={onSaved} />
      <ClaimCard d={d} k="fallback" onSaved={onSaved} />
      {(m.model_type || m.claims.stress) && <ClaimCard d={d} k="stress" onSaved={onSaved} />}
      <ClaimCard d={d} k="explain" onSaved={onSaved} />
      {MORE.filter(shown).map((k) => <ClaimCard key={k} d={d} k={k} onSaved={onSaved} />)}
      {may && MORE.some((k) => !shown(k)) && (
        <section className="mi-card" aria-labelledby="mi-more-h">
          <h2 id="mi-more-h" className="mi-h2">Also keep with this model</h2>
          <p className="mi-soft" style={{ marginTop: 6 }}>Only where it fits. Nothing here counts as open until you need it.</p>
          <div className="mi-buttons" style={{ flexWrap: "wrap" }}>{MORE.filter((k) => !shown(k)).map((k) => <button key={k} type="button" className="sp-btn" onClick={() => setOpened([...opened, k])}>{CLAIMS[k].title}</button>)}</div>
        </section>
      )}
      {(m.status !== "Under development" || m.claims.retired) && <ClaimCard d={d} k="retired" onSaved={onSaved} />}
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
const EXCEPTION = "Live with exception";
const stop = (t: string | null | undefined) => (t || "").replace(/[.\s]+$/, "");

/** Who let it go live, on what terms, and what the record says about that decision. */
function Approval({ a }: { a: GoLiveStep }) {
  const r = a.record, met = a.committee_added;
  return (
    <>
      <p>{a.done_by} approved it to go {a.to_status!.toLowerCase()}{until(a)}, on {stamp(a.created_at)}.{r?.committee && ` Decided by ${r.committee}${r.committee_on ? ` on ${day(r.committee_on)}` : ""}${r.committee_minute ? `, minute ${r.committee_minute}` : ""}.`}</p>
      <p className="mi-soft" style={{ marginTop: 3 }}>Why: {stop(a.reason)}.{a.account_email && ` Signed in as ${a.account_email}.`}</p>
      {r?.controls && <p className="mi-soft" style={{ marginTop: 3 }}>Controls until then: {stop(r.controls)}.</p>}
      {!!a.still_open?.length && <p className="mi-soft" style={{ marginTop: 3 }}>Still open that day: {a.still_open.join("; ")}.</p>}
      {a.same_person && <p className="mi-soft mi-bad" style={{ marginTop: 3 }}>The sign-in that approved it also scored it or asked for it. An inspector will ask about that.</p>}
      {met && <p className="mi-soft" style={{ marginTop: 3 }}>The committee decided after the approval. {met.by} wrote it down on {stamp(met.created_at)}: {stop(met.note)}.</p>}
      {a.committee_missing && <p className="mi-soft mi-bad" style={{ marginTop: 3 }}>{r?.needs_committee} Your rules send that to a committee{r?.committee_later ? `. ${a.done_by} approved it before the committee decided.` : ", and no committee and date are written down."}</p>}
    </>
  );
}

export function GoLive({ d, onSaved, onStale }: Props & { onStale: () => void }) {
  const [act, setAct] = useState<"ask" | "approve" | "refuse" | "committee" | null>(null), [old, setOld] = useState(false);
  const m = d.model, { approval: a, ask, refused, changed, history } = m.go_live, live = m.status.startsWith("Live"), approver = can(d.access, "Approver"), before = d.before_live;
  const over = !!a?.ends_on && a.ends_on < d.today, earlier = history.filter((s) => s.step === "Approved" && s.created_at !== a?.created_at);
  const done = (r: Changed) => { setAct(null); onSaved(r); };
  const again = !!a && (changed.length > 0 || over);
  // With the two-person rule, nobody can approve before someone else has asked.
  const mayApprove = approver && !before.tier.length && (!d.two_people || !!ask);
  return (
    <section className="mi-card" aria-labelledby="mi-live-h">
      <div className="mi-row">
        <h2 id="mi-live-h" className="mi-h2">Going live</h2>
        {!act && <div className="flex gap-2 flex-wrap">
          {ask && approver && <button type="button" className="sp-btn" onClick={() => setAct("refuse")}>Refuse</button>}
          {a?.committee_missing && approver && <button type="button" className="sp-btn" onClick={() => setAct("committee")}>Add the committee&apos;s decision</button>}
          {mayApprove && <button type="button" className={ask || again || (live && !a) ? "sp-go" : "sp-btn"} onClick={() => setAct("approve")}>{again ? "Approve again" : a ? "Decide again" : "Approve"}</button>}
          {!ask && can(d.access, "Editor") && (!approver || d.two_people) && <button type="button" className={d.two_people && (again || (live && !a)) ? "sp-go" : "sp-btn"} onClick={() => setAct("ask")}>Ask for approval</button>}
        </div>}
      </div>
      <div className="mi-text" style={{ marginTop: 10 }}>
        {a ? <><Approval a={a} />{over && <p className="mi-bad" style={{ marginTop: 3 }}>The exception has ended.</p>}</>
          : live ? <p><span className="mi-bad">Live without approval.</span> The record says it is live, but nobody is named for that decision.{approver && d.two_people && !ask ? " Ask for approval first, or have an Editor ask. Then someone else approves it." : ""}</p>
          : <p>Not live. An Approver decides when it may be{d.two_people && !ask ? ", once somebody else has asked" : ""}.</p>}
        {changed.length > 0 && a && (
          <div className="mi-behind">
            <p><b style={{ fontWeight: 500 }} className="mi-bad">Changed since it was approved</b></p>
            <div className="mi-change">{changed.map((c) => <div key={c.label} style={{ display: "contents" }}><span>{c.label}</span><span><span className="sr-only">from </span><del>{c.from || "not set"}</del> to <ins>{c.to || "not set"}</ins></span></div>)}</div>
            <p className="mi-soft" style={{ marginTop: 6 }}>The approval was for the model as it was that day. {!approver ? "Ask an Approver to look at it again." : d.two_people && !ask ? "Ask for approval first, or have an Editor ask. Then someone else approves it." : "Look at it again and approve it, or take it out of use."}</p>
          </div>
        )}
        {ask && <p style={{ marginTop: 8 }}>{ask.done_by} asked on {stamp(ask.created_at)} to make it {ask.to_status!.toLowerCase()}{until(ask)}: {stop(ask.reason)}.{ask.record?.controls && ` Controls until then: ${stop(ask.record.controls)}.`}</p>}
        {ask && approver && d.two_people && <p className="mi-soft" style={{ marginTop: 3 }}>Two people must stand behind it, so whoever asked cannot approve it too.</p>}
        {refused && <p style={{ marginTop: 8 }} className={refused.committee_refused ? "mi-bad" : undefined}>{refused.committee_refused ? `${refused.reason} Written down by ${refused.done_by}.` : `${refused.done_by} refused on ${stamp(refused.created_at)}: ${refused.reason}`}</p>}
      </div>
      {!act && !a && (before.tier.length > 0 || before.Live.length > 0) && (
        <div className="mi-behind">
          <p className="mi-text"><b style={{ fontWeight: 500 }}>What has to come first</b></p>
          <ul style={{ marginTop: 6 }}>{before.tier.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0", border: 0 }}>{x} Nothing goes live before a person has approved its tier.</li>)}{before.Live.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0", border: 0 }}>{x} Until that is put right, it can only go live as an exception, with an end date and controls.</li>)}</ul>
        </div>
      )}
      {act === "refuse" && <QuickForm submit="Refuse" onCancel={() => setAct(null)} onSubmit={async (b) => done(await modelsApi.goLive(m.id, { ...b, step: "refuse" }))} fields={[{ key: "done_by", label: "Your name", required: true }, { key: "reason", label: "Why", type: "long", required: true, wide: true }]} />}
      {act === "committee" && <QuickForm submit="Add their decision" onCancel={() => setAct(null)} onSubmit={async (b) => { try { done(await modelsApi.goLive(m.id, { ...b, step: "committee" })); } catch (x) { if ((x as { code?: string }).code === "STATE_CHANGED") onStale(); throw x; } }} fields={[
        { key: "committee", label: "Decided by", required: true, hint: "The name of the committee." }, { key: "committee_on", label: "Date of their decision", type: "date", required: true, max: d.today }, { key: "committee_minute", label: "Number of the minute", required: true, length: 100 }, { key: "done_by", label: "Your name", required: true },
        { key: "outcome", label: "Did they agree?", required: true, options: ["Agreed", "Not agreed"], hint: "If they did not, the approval ends that day, and a model that is live shows as live without approval." }, { key: "reason", label: "What they decided", type: "long", required: true, wide: true }]} />}
      {(act === "ask" || act === "approve") && <LiveForm key={act} d={d} step={act} onSaved={done} onCancel={() => setAct(null)} onStale={onStale} />}
      {earlier.length > 0 && <a href="#mi-live-old" aria-expanded={old} className="sp-link" style={{ display: "inline-block", marginTop: 12 }} onClick={(e) => { e.preventDefault(); setOld(!old); }}>{old ? "Hide earlier approvals" : `Earlier approvals, ${earlier.length}`}</a>}
      {old && <ul id="mi-live-old" className="mi-hist">{[...earlier].reverse().map((s) => <li key={s.created_at}><Approval a={s} /></li>)}</ul>}
      {(a || m.proofs.some((p) => p.about === "go_live")) && <ProofFiles d={d} about="go_live" onSaved={onSaved} />}
    </section>
  );
}

function LiveForm({ d, step, onSaved, onCancel, onStale }: Props & { step: "ask" | "approve"; onCancel: () => void; onStale: () => void }) {
  const ask = d.model.go_live.ask, before = d.before_live, approve = step === "approve";
  const [to, setTo] = useState(ask?.to_status || (d.model.status === EXCEPTION || (approve && before.Live.length) ? EXCEPTION : "Live"));
  const except = to === EXCEPTION, open = d.open_if_live[to] || [], needs = before.committee[to];
  const tomorrow = new Date(Date.parse(`${todayIST()}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const [ends, setEnds] = useState(ask?.ends_on || ""), [controls, setControls] = useState(ask?.record?.controls || ""), [less, setLess] = useState(false), [later, setLater] = useState(false);
  // Halvor holds the approver to what was asked: never more, and less only when they say so.
  const other = approve && !!ask && (to !== ask.to_status || (except && ends !== (ask.ends_on || "")));
  const ex = d.exceptions, passes = except && ex.count / ex.of > ex.limit + 1e-9;
  const blocked = approve && !except && before.Live.length > 0;
  const fields: QuickField[] = [
    { key: "done_by", label: "Your name", required: true },
    ...(approve ? [{ key: "committee", label: "Decided by", hint: needs ? `${needs} Your rules send that to a committee, so name it with the date and the minute, or tick below that it has not decided yet.` : "The committee, when it was not you alone." } as QuickField, { key: "committee_on", label: "Date of their decision", type: "date", max: d.today } as QuickField, { key: "committee_minute", label: "Number of the minute", length: 100 } as QuickField] : []),
    { key: "reason", label: "Why", type: "long", required: true, wide: true, hint: approve ? "Printed in the evidence report with the sign-in that recorded it." : undefined },
  ];
  const send = async (b: Record<string, string>) => {
    try { onSaved(await modelsApi.goLive(d.model.id, { ...b, step, to, ...(except && { ends_on: ends, controls }), ...(approve && { seen: open, seen_record: before.seen, not_as_asked: less, ...(later && { committee_later: true }) }) })); } catch (x) {
      if ((x as { code?: string }).code === "STATE_CHANGED") onStale();
      throw x;
    }
  };
  return (
    <QuickForm submit={!approve ? "Ask for approval" : except ? "Approve the exception" : "Approve it to go live"} fields={fields} onSubmit={send} onCancel={onCancel} ready={!blocked && (!except || (ends >= tomorrow && (!approve || !!controls.trim()))) && (!other || less)}>
      <div className="mi-form" style={{ marginTop: 14 }}>
        <div className="mi-field" role="group" aria-label="What it may do"><span className="mi-text">What it may do</span><div className="mi-seg">{["Live", EXCEPTION].map((x) => <button key={x} type="button" aria-pressed={to === x} onClick={() => { setTo(x); setLess(false); }}>{x}</button>)}</div>{!except && before.Live.length > 0 && <span className="mi-hint mi-bad">{before.Live[0]} Until that is put right, only an exception can be approved.</span>}</div>
        {except && <Labelled label="The exception ends on" required hint="At most 12 months from today. After this day it shows as ended.">{(id) => <input id={id} type="date" min={tomorrow} max={plusMonths(d.today, 12)} value={ends} onChange={(e) => setEnds(e.target.value)} />}</Labelled>}
        {except && <Labelled label="Controls until then" required={approve} wide hint="What keeps customers safe while the points below are open, such as a person checking each refusal.">{(id) => <textarea id={id} rows={2} maxLength={4000} value={controls} onChange={(e) => setControls(e.target.value)} />}</Labelled>}
      </div>
      {passes && <p className="mi-text mi-bad" style={{ marginTop: 12 }}>With this one, {ex.count} of {ex.of} live {ex.of === 1 ? "model runs" : "models run"} with an exception, {Math.round((ex.count / ex.of) * 100)}%. Your limit is {Math.round(ex.limit * 1000) / 10}%, so the next Board report will say that it is passed.</p>}
      {other && <div className="mi-ticks" style={{ marginTop: 12 }}><label><input type="checkbox" checked={less} onChange={(e) => setLess(e.target.checked)} /><span>{ask!.done_by} asked for {ask!.to_status!.toLowerCase()}{until(ask!)}. I am giving less than that. For more, refuse this request and have the other one asked for.</span></label></div>}
      {approve && needs && <div className="mi-ticks" style={{ marginTop: 12 }}><label><input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} /><span>The committee has not decided yet. I approve it before that, in my own name. The Board report says so until the decision is written down.</span></label></div>}
      <div className="mi-behind">
        {open.length ? <><p className="mi-text"><b style={{ fontWeight: 500 }}>Still open if it is live today</b></p><ul style={{ marginTop: 6 }}>{open.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0", border: 0 }}>{x}</li>)}</ul><p className="mi-soft" style={{ marginTop: 6 }}>{approve ? "This list is kept with your approval." : "The person who decides sees this list too."}</p></> : <p className="mi-text">Nothing would be open on its record.</p>}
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
