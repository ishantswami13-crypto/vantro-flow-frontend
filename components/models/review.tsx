"use client";

// The parts of a full review. The server checks every line and says what is
// missing; these screens show its sentence.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { DaysOff, ErrorLine, Labelled, TierTag } from "@/components/models/ui";
import { can, count, day, modelsApi, type FullReview, type Judgement, type Rating, type ReviewDoc, type ReviewPart, type ReviewPerson, type ReviewSample, type ReplyPreview } from "@/lib/modelInventory";
import { lastName } from "@/lib/myName";

type Props = { d: FullReview; put: (r: FullReview) => void };

/** Runs one call at a time and keeps its error. */
function useRun() {
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); setErr(null); try { await fn(); return true; } catch (e) { setErr((e as Error).message); return false; } finally { setBusy(null); } };
  return { busy, err, run };
}

function Seg({ label, options, value, onChange }: { label: string; options: readonly string[]; value?: string | null; onChange: (v: string) => void }) {
  return <div className="mi-seg" role="group" aria-label={label}>{options.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}</div>;
}

function Area({ label, value, onChange, hint, required }: { label: string; value: string; onChange: (v: string) => void; hint?: string; required?: boolean }) {
  return <Labelled label={label} hint={hint} required={required} wide>{(id) => <textarea id={id} rows={3} maxLength={4000} value={value} onChange={(e) => onChange(e.target.value)} />}</Labelled>;
}

const PARTS: { key: ReviewPart; label: string }[] = [
  { key: "documents", label: "Documents" }, { key: "people", label: "People" }, { key: "sample", label: "Models to test" }, { key: "requirements", label: "Requirements" }, { key: "report", label: "Report" },
];

export function WorkingReview({ d, put }: Props) {
  const [part, setPart] = useState<ReviewPart>(d.review.stage === "Checking" ? "report" : "documents");
  const s = d.snapshot;
  const open = s.documents.filter((x) => x.status === "Asked").length, judged = s.counts.total - s.counts["Not judged"];
  const done: Record<ReviewPart, string> = { documents: open ? `${open} open` : "done", people: String(s.people.length), sample: String(s.sample.length), requirements: `${judged}/${s.counts.total}`, report: "" };
  return (
    <>
      {d.review.sent_back && <div className="mi-card mi-off"><b>Sent back.</b> {d.review.sent_back}</div>}
      {d.progress && <Progress p={d.progress} d={d} put={put} go={setPart} />}
      <div className="mi-pills" role="group" aria-label="Parts of the review">{PARTS.map((p) => <button key={p.key} type="button" aria-pressed={part === p.key} onClick={() => setPart(p.key)}>{p.label}{done[p.key] && <span className="mi-count">{done[p.key]}</span>}</button>)}</div>
      {d.review.stage === "Checking" && part !== "report" && <p className="mi-soft">This review is being checked, so it cannot be changed now.</p>}
      {part === "documents" && <Documents d={d} put={put} />}
      {part === "people" && <People d={d} put={put} />}
      {part === "sample" && <Sample d={d} put={put} />}
      {part === "requirements" && <Requirements d={d} put={put} />}
      {part === "report" && <Report d={d} put={put} go={setPart} />}
    </>
  );
}

const editable = (d: FullReview) => d.review.stage === "Open" && can(d.access, "Editor");

function Progress({ p, d, put, go }: Props & { p: NonNullable<FullReview["progress"]>; go: (x: ReviewPart) => void }) {
  const [dates, setDates] = useState(false);
  const { busy, err, run } = useRun();
  const late = p.steps.filter((x) => x.state === "Late").length, next = p.steps.find((x) => x.state !== "Done");
  const head = d.review.started_on > d.today ? `Starts ${day(d.review.started_on)}` : p.day > p.days ? `${count(p.day - p.days, "working day")} over` : p.day ? `Working day ${p.day} of ${p.days}` : "Started today";
  return (
    <section className="mi-card" aria-labelledby="mi-pr-h">
      <div className="mi-row"><h2 id="mi-pr-h" className="mi-h2">{head}</h2><span className={late ? "mi-check is-bad" : "mi-soft"}>{late ? `${count(late, "step")} late` : next ? "On time" : ""}</span></div>
      <ol className="mi-steps">{p.steps.map((x) => (
        <li key={x.key} className={x.state === "Late" ? "is-late" : x.state === "Done" ? "is-done" : x === next ? "is-next" : ""}>
          <button type="button" onClick={() => go(x.key === "check" ? "report" : x.key)}><b>{x.state === "To do" ? `By ${day(x.due_on)}` : x.state === "Late" ? `Late, was due ${day(x.due_on)}` : "Done"}</b>{x.name}</button>
        </li>))}</ol>
      {dates ? <Dates d={d} put={(r) => { put(r); setDates(false); }} cancel={() => setDates(false)} /> : (
        <div className="mi-buttons">
          <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("note", () => modelsApi.downloadReview(d.review.id, "progress"))}>{busy ? "Preparing…" : "Progress note for the lender (Word)"}</button>
          {editable(d) && <button type="button" className="sp-link" onClick={() => setDates(true)}>Change the dates</button>}
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

function Dates({ d, put, cancel }: Props & { cancel: () => void }) {
  const [due, setDue] = useState(d.review.due_on), [off, setOff] = useState(d.review.days_off);
  const { busy, err, run } = useRun();
  // Only a date changed by hand is sent. Otherwise the server moves it by the days off.
  const save = () => run("save", async () => put(await modelsApi.updateReview(d.review.id, { days_off: off, ...(due !== d.review.due_on ? { due_on: due } : {}) })));
  return (
    <div style={{ marginTop: 16 }}>
      <div className="mi-form">
        <Labelled label="Report date" hint="Moves by itself when you change the days off.">{(id) => <input id={id} type="date" min={d.review.started_on} value={due} onChange={(e) => setDue(e.target.value)} />}</Labelled>
        <DaysOff value={off} onChange={setOff} />
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons"><button type="button" className="sp-go" disabled={!!busy || !due} onClick={save}>{busy ? "Saving…" : "Save the dates"}</button><button type="button" className="sp-btn" onClick={cancel}>Cancel</button></div>
    </div>
  );
}

// ---- documents ------------------------------------------------------------
function Documents({ d, put }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const { busy, err, run } = useRun();
  const [name, setName] = useState("");
  return (
    <>
      <div className="mi-row">
        <p className="mi-text" style={{ maxWidth: 640 }}>Send the request on the first day. Halvor keeps a file&apos;s name and fingerprint, not the file.</p>
        <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("letter", () => modelsApi.downloadReview(d.review.id, "request"))}>{busy === "letter" ? "Preparing…" : "Download the request (Word)"}</button>
      </div>
      <div className="mi-table">
        {d.snapshot.documents.map((x) => (
          <div key={x.key} className="mi-gap">
            <button type="button" className="is-doc" aria-expanded={open === x.key} onClick={() => setOpen(open === x.key ? null : x.key)}>
              <span className="mi-para">{x.no}</span><span className="mi-ask">{x.name}{x.file && <span className="mi-sub">{x.file.name}</span>}</span>
              <span className={`mi-check ${x.status === "Received" ? "is-good" : x.status === "Does not exist" ? "is-bad" : ""}`}>{x.status === "Asked" ? "Not received" : x.status}</span>
            </button>
            {open === x.key && <DocForm key={`${x.status}${x.file?.sha256}`} x={x} d={d} put={put} />}
          </div>
        ))}
      </div>
      {editable(d) && (
        <form className="mi-filters" onSubmit={(e) => { e.preventDefault(); run("add", async () => { put(await modelsApi.saveReviewItem(d.review.id, "document", "new", { name, status: "Asked" })); setName(""); }); }}>
          <input className="mi-search" aria-label="Another document" placeholder="Another document" maxLength={300} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="sp-btn" disabled={!!busy || !name.trim()}>Add</button>
        </form>
      )}
      <ErrorLine>{err}</ErrorLine>
    </>
  );
}

function DocForm({ x, d, put }: Props & { x: ReviewDoc }) {
  const [status, setStatus] = useState(x.status), [on, setOn] = useState(x.on || d.today), [note, setNote] = useState(x.note || "");
  const { busy, err, run } = useRun();
  if (!editable(d)) return <div className="mi-gap-edit is-doc"><p className="mi-soft">{[x.on && `Received ${day(x.on)}`, x.note, x.file && `Fingerprint ${x.file.sha256}`].filter(Boolean).join(". ") || "No details yet."}</p></div>;
  const own = !(x.key in d.lists.docGaps);
  return (
    <div className="mi-gap-edit is-doc">
      <div className="mi-form">
        <div className="mi-field is-wide"><Seg label="What happened" options={d.lists.docStatus} value={status} onChange={setStatus} /></div>
        {status === "Received" && <Labelled label="Received on">{(id) => <input id={id} type="date" max={d.today} value={on} onChange={(e) => setOn(e.target.value)} />}</Labelled>}
        <Labelled label="Note" wide={status !== "Received"}>{(id) => <input id={id} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Labelled>
      </div>
      {x.file && <p className="mi-soft" style={{ marginTop: 10, overflowWrap: "anywhere" }}>{x.file.name}, fingerprint {x.file.sha256}</p>}
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons">
        <button type="button" className="sp-go" disabled={!!busy} onClick={() => run("save", async () => put(await modelsApi.saveReviewItem(d.review.id, "document", x.key, { name: x.name, status, on: status === "Received" ? on : null, note })))}>{busy === "save" ? "Saving…" : "Save"}</button>
        <label className="sp-btn" style={{ cursor: "pointer" }}>{busy === "file" ? "Reading…" : x.file ? "Replace the file" : "Record a file"}<input type="file" className="sr-only" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run("file", async () => put(await modelsApi.reviewFile(d.review.id, x.key, f))); }} /></label>
        {own && <button type="button" className="sp-link" disabled={!!busy} onClick={() => run("del", async () => put(await modelsApi.removeReviewItem(d.review.id, "document", x.key)))}>Take it off the list</button>}
      </div>
    </div>
  );
}

// ---- people ---------------------------------------------------------------
function People({ d, put }: Props) {
  const [edit, setEdit] = useState<string | null>(null);
  const met = new Set(d.snapshot.people.map((p) => p.job.toLowerCase())), missing = d.lists.roles.filter((r) => !met.has(r.toLowerCase()));
  const done = (r: FullReview) => { put(r); setEdit(null); };
  const { busy, err, run } = useRun();
  return (
    <>
      <div className="mi-row">
        <p className="mi-text" style={{ maxWidth: 700 }}>{missing.length ? <>Still to consider: {missing.join(", ")}.</> : "You have spoken to every role on the list."}</p>
        <div className="mi-buttons" style={{ marginTop: 0 }}><button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("ask", () => modelsApi.downloadReview(d.review.id, "interviews"))}>{busy ? "Preparing…" : "Questions to ask (Word)"}</button>
          {editable(d) && edit === null && <button type="button" className="sp-btn" onClick={() => setEdit("new")}>Add a person</button>}</div>
      </div>
      <ErrorLine>{err}</ErrorLine>
      {edit === "new" && <PersonForm d={d} put={done} cancel={() => setEdit(null)} />}
      {d.snapshot.people.map((p) => edit === p.key ? <PersonForm key={p.key} p={p} d={d} put={done} cancel={() => setEdit(null)} /> : (
        <section key={p.key} className="mi-card">
          <div className="mi-row"><h2 className="mi-h2">{p.name}, {p.job}</h2>{editable(d) && edit === null && <button type="button" className="sp-link" onClick={() => setEdit(p.key)}>Edit</button>}</div>
          <p className="mi-soft">{day(p.on)}</p><p className="mi-text" style={{ marginTop: 8, whiteSpace: "pre-line" }}>{p.said}</p>
        </section>
      ))}
    </>
  );
}

function PersonForm({ p, d, put, cancel }: Props & { p?: ReviewPerson; cancel: () => void }) {
  const [f, setF] = useState({ name: p?.name || "", job: p?.job || "", on: p?.on || d.today, said: p?.said || "" });
  const { busy, err, run } = useRun();
  const ask = d.lists.questions.find((x) => x.role.toLowerCase() === f.job.trim().toLowerCase());
  return (
    <form className="mi-card" onSubmit={(e) => { e.preventDefault(); run("save", async () => put(await modelsApi.saveReviewItem(d.review.id, "person", p?.key || "new", f))); }}>
      <div className="mi-form mi-three">
        <Labelled label="Name" required>{(id) => <input id={id} maxLength={200} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Labelled>
        <Labelled label="Role" required>{(id) => <><input id={id} list={`${id}-l`} maxLength={200} value={f.job} onChange={(e) => setF({ ...f, job: e.target.value })} /><datalist id={`${id}-l`}>{d.lists.roles.map((r) => <option key={r} value={r} />)}</datalist></>}</Labelled>
        <Labelled label="Date" required>{(id) => <input id={id} type="date" max={d.today} value={f.on} onChange={(e) => setF({ ...f, on: e.target.value })} />}</Labelled>
        {ask && <div className="mi-field is-wide mi-guide"><b>Ask</b><ul>{ask.questions.map((q) => <li key={q.ask}>{q.ask}</li>)}</ul></div>}
        <Area label="What you learned" required value={f.said} onChange={(said) => setF({ ...f, said })} hint="This goes into the report, next to the name." />
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={!!busy}>{busy === "save" ? "Saving…" : "Save"}</button><button type="button" className="sp-btn" onClick={cancel}>Cancel</button>
        {p && <button type="button" className="sp-link" disabled={!!busy} onClick={() => run("del", async () => put(await modelsApi.removeReviewItem(d.review.id, "person", p.key)))}>Remove</button>}</div>
    </form>
  );
}

// ---- sample ---------------------------------------------------------------
function Sample({ d, put }: Props) {
  const { busy, err, run } = useRun();
  const [pick, setPick] = useState("");
  const inIt = new Set(d.snapshot.sample.map((m) => m.id)), others = d.models.filter((m) => !inIt.has(m.id)), hints = others.filter((m) => d.suggested.includes(m.id));
  const add = (ids: string[]) => run("add", async () => { let r = d; for (const id of ids) r = await modelsApi.saveReviewItem(d.review.id, "sample", id, { results: {} }); put(r); setPick(""); });
  return (
    <>
      <p className="mi-text" style={{ maxWidth: 700 }}>Test at least three live models, the riskiest first. {hints.length > 0 && <>Halvor suggests {hints.map((m) => m.name).join(", ")}.</>}</p>
      {editable(d) && others.length > 0 && (
        <div className="mi-filters">
          {hints.length > 0 && <button type="button" className="sp-go" disabled={!!busy} onClick={() => add(hints.map((m) => m.id))}>{busy ? "Adding…" : `Add the ${count(hints.length, "suggestion")}`}</button>}
          <label className="cc-pill"><span className="sr-only">Another model</span><select value={pick} onChange={(e) => { setPick(e.target.value); if (e.target.value) add([e.target.value]); }} disabled={!!busy}><option value="">Add another model</option>{others.map((m) => <option key={m.id} value={m.id}>{m.model_ref} {m.name}</option>)}</select></label>
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
      {!d.models.length && <p className="mi-text">There is no live model in the inventory yet. Add or import the models first.</p>}
      {d.snapshot.sample.map((m) => <SampleCard key={m.id} m={m} d={d} put={put} />)}
    </>
  );
}

function SampleCard({ m, d, put }: Props & { m: ReviewSample }) {
  const [res, setRes] = useState(m.results), [note, setNote] = useState(m.note || "");
  const { busy, err, run } = useRun();
  const may = editable(d), left = d.lists.tests.filter((t) => !res[t.key]).length;
  const dirty = d.lists.tests.some((t) => res[t.key] !== m.results[t.key]) || note !== (m.note || "");
  return (
    <section className="mi-card" aria-label={m.name}>
      <div className="mi-row" style={{ marginBottom: 12 }}><div><h2 className="mi-h2">{m.name}</h2><p className="mi-soft">{m.model_ref}</p></div><TierTag tier={m.tier} /></div>
      {d.lists.tests.map((t) => (
        <div key={t.key} className="mi-test"><span>{t.ask} <span className="mi-soft">({t.paragraph})</span></span>
          {may ? <Seg label={t.ask} options={d.lists.testResult} value={res[t.key]} onChange={(v) => setRes({ ...res, [t.key]: v })} /> : <span className={`mi-check ${res[t.key] === "Fail" ? "is-bad" : res[t.key] === "Pass" ? "is-good" : ""}`}>{res[t.key] || "Not tested"}</span>}</div>
      ))}
      {may ? (
        <>
          <div className="mi-form" style={{ marginTop: 14 }}><Area label="What you saw" value={note} onChange={setNote} /></div>
          <ErrorLine>{err}</ErrorLine>
          <div className="mi-buttons"><button type="button" className="sp-go" disabled={!!busy || !dirty} onClick={() => run("save", async () => put(await modelsApi.saveReviewItem(d.review.id, "sample", m.id, { results: res, note })))}>{busy === "save" ? "Saving…" : "Save"}</button>
            <span className="mi-soft" role="status">{left ? `${count(left, "test")} left` : dirty ? "All tests answered, not saved yet" : "All tests answered"}</span>
            <button type="button" className="sp-link" style={{ marginLeft: "auto" }} disabled={!!busy} onClick={() => run("del", async () => put(await modelsApi.removeReviewItem(d.review.id, "sample", m.id)))}>Take it out</button></div>
        </>
      ) : m.note && <p className="mi-text" style={{ marginTop: 12 }}>{m.note}</p>}
    </section>
  );
}

// ---- requirements ---------------------------------------------------------
const SHOW = ["All", "Not judged", "To fix"] as const;
const ratingClass = (r: Rating | null) => (r === "Met" ? "is-good" : r === "Not met" ? "is-bad" : "");

function Requirements({ d, put }: Props) {
  const [show, setShow] = useState<(typeof SHOW)[number]>("All");
  const [open, setOpen] = useState<string | null>(null);
  const all = d.snapshot.requirements;
  // The open line stays in view after it is saved, whatever the filter says.
  const rows = all.filter((r) => r.key === open || show === "All" || (show === "Not judged" ? !r.rating : r.rating === "Partly met" || r.rating === "Not met"));
  const next = (key: string) => { const i = all.findIndex((r) => r.key === key); setOpen([...all.slice(i + 1), ...all.slice(0, i)].find((r) => !r.rating)?.key || null); };
  return (
    <>
      <div className="mi-pills" role="group" aria-label="Show">{SHOW.map((x) => <button key={x} type="button" aria-pressed={show === x} onClick={() => { setShow(x); setOpen(null); }}>{x}</button>)}</div>
      <div className="mi-table">
        {!rows.length && <p className="mi-empty">Nothing here.</p>}
        {rows.map((r) => (
          <div key={r.key} className="mi-gap">
            <button type="button" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>
              <span className="mi-para">{r.paragraph}</span><span className="mi-ask">{r.ask}</span><span className="mi-owner mi-soft">{r.owner || r.area}</span>
              <span className={`mi-check ${ratingClass(r.rating)}`}>{r.rating || "Not judged"}</span>
            </button>
            {open === r.key && <div className="mi-gap-edit">
              <Record r={r} />
              {d.review.stage !== "Final" && <div className="mi-guide" style={{ marginBottom: 16 }}><b>Look at</b><ul>{d.lists.guide[r.key].look.map((x) => <li key={x}>{x}</li>)}</ul><p><b>Enough for &quot;Met&quot;:</b> {d.lists.guide[r.key].met}</p></div>}
              {editable(d) ? <JudgeForm r={r} d={d} put={put} next={() => next(r.key)} /> : <Judged r={r} />}
            </div>}
          </div>
        ))}
      </div>
    </>
  );
}

function Record({ r }: { r: Judgement }) {
  return (
    <div className="mi-soft" style={{ marginBottom: 14 }}>
      {r.before && <p>Last review: {r.before.toLowerCase()}.</p>}
      <p>In Halvor today: {r.record.lines.join(" ") || "nothing on this one."}</p>
      {r.record.open.length > 0 && <p className="mi-bad">Still open: {r.record.open.map((o) => `${o.text} (${o.n})`).join(", ")}</p>}
    </div>
  );
}

function Judged({ r }: { r: Judgement }) {
  const rows = [["What we saw", r.seen], ["Based on", [...(r.basis || []).filter((b) => b !== "Document"), ...r.refs].join(", ")], [r.rating === "Not applicable" ? "Why" : "What is missing", r.gap], ["What to do", r.action], ["Owner", r.owner], ["By", day(r.due_on)], ["The lender's reply", r.response]].filter(([, v]) => v);
  return rows.length ? <dl className="mi-dl">{rows.map(([k, v]) => <div key={k} className="is-wide"><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null;
}

function JudgeForm({ r, d, put, next }: Props & { r: Judgement; next: () => void }) {
  const [f, setF] = useState({ rating: r.rating as string | null, seen: r.seen || "", gap: r.gap || "", action: r.action || "", when: r.when || "", owner: r.owner || "", due_on: r.due_on || "", response: r.response || "", basis: r.basis || [], docs: r.docs || [] });
  const { busy, err, run } = useRun();
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const got = d.snapshot.documents.filter((x) => x.status === "Received"), fits = (x: ReviewDoc) => !!d.lists.docGaps[x.key]?.includes(r.key);
  const docs = [...got.filter(fits), ...got.filter((x) => !fits(x))];
  const guide = d.lists.guide[r.key];
  const na = f.rating === "Not applicable", fix = f.rating === "Partly met" || f.rating === "Not met";
  const save = (then?: () => void) => run("save", async () => { put(await modelsApi.saveReviewItem(d.review.id, "requirement", r.key, f)); then?.(); });
  return (
    <div className="mi-form">
      <div className="mi-field is-wide"><Seg label="Rating" options={d.lists.ratings} value={f.rating} onChange={(rating) => set({ rating })} /></div>
      {na && <Area label="Why it does not apply" required value={f.gap} onChange={(gap) => set({ gap })} />}
      {f.rating && !na && (
        <>
          <Area label="What you saw" required value={f.seen} onChange={(seen) => set({ seen })} />
          <fieldset className="mi-set-b"><legend>Your judgement rests on (needed)</legend><div className="mi-ticks">{d.lists.basis.map((b) => <label key={b}><input type="checkbox" checked={f.basis.includes(b)} onChange={() => set({ basis: flip(f.basis, b) })} />{b}</label>)}</div></fieldset>
          {f.basis.includes("Document") && <fieldset className="mi-set-b"><legend>Which documents</legend><div className="mi-ticks" style={{ maxHeight: 190, overflowY: "auto" }}>{docs.length ? docs.map((x) => <label key={x.key}><input type="checkbox" checked={f.docs.includes(x.key)} onChange={() => set({ docs: flip(f.docs, x.key) })} />{x.no} {x.name}</label>) : <span className="mi-soft">No document is marked as received yet.</span>}</div></fieldset>}
        </>
      )}
      {fix && (
        <>
          {!f.gap && !f.action && <div className="mi-field is-wide"><div><button type="button" className="sp-btn" onClick={() => set({ gap: guide.gap, action: guide.action, when: f.when || guide.when })}>Start from suggested wording</button></div><span className="mi-soft">Change it to what you found at this lender.</span></div>}
          <Area label="What is missing" required value={f.gap} onChange={(gap) => set({ gap })} />
          <Area label="What to do" required value={f.action} onChange={(action) => set({ action })} />
          <div className="mi-field is-wide"><span className="mi-soft">How soon (needed)</span><div className="mi-seg" role="group" aria-label="How soon">{d.lists.when.map((w) => <button key={w.key} type="button" aria-pressed={f.when === w.key} onClick={() => set({ when: w.key })}>{w.key}, {w.say}</button>)}</div></div>
          <Labelled label="Owner at the lender">{(id) => <input id={id} maxLength={300} value={f.owner} onChange={(e) => set({ owner: e.target.value })} />}</Labelled>
          <Labelled label="Agreed date">{(id) => <input id={id} type="date" value={f.due_on} onChange={(e) => set({ due_on: e.target.value })} />}</Labelled>
          <Area label="The lender's reply" value={f.response} onChange={(response) => set({ response })} />
        </>
      )}
      <div className="is-wide mi-field"><ErrorLine>{err}</ErrorLine><div className="mi-buttons" style={{ marginTop: 4 }}><button type="button" className="sp-go" disabled={!!busy || !f.rating} onClick={() => save(next)}>{busy ? "Saving…" : "Save and go to the next"}</button><button type="button" className="sp-btn" disabled={!!busy || !f.rating} onClick={() => save()}>Save</button></div></div>
    </div>
  );
}

// ---- report ---------------------------------------------------------------
function Report({ d, put, go }: Props & { go: (p: ReviewPart) => void }) {
  const router = useRouter(), qc = useQueryClient();
  const [text, setText] = useState(d.review.conclusion || ""), [by, setBy] = useState(lastName), [note, setNote] = useState("");
  const { busy, err, run } = useRun();
  const id = d.review.id, checking = d.review.stage === "Checking", approver = can(d.access, "Approver");
  const step = (body: Record<string, unknown>) => run(String(body.to), async () => { put(await modelsApi.stepReview(id, body)); window.scrollTo(0, 0); });
  return (
    <>
      <section className="mi-card" aria-labelledby="mi-con-h">
        <h2 id="mi-con-h" className="mi-h2">Conclusion for the Board</h2>
        {editable(d) ? (
          <><textarea aria-labelledby="mi-con-h" className="mi-plain-area" rows={8} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="What is good, what is weak, and what the Board should decide." />
            <div className="mi-buttons"><button type="button" className="sp-btn" disabled={!!busy || text === (d.review.conclusion || "")} onClick={() => run("text", async () => put(await modelsApi.updateReview(id, { conclusion: text })))}>{busy === "text" ? "Saving…" : "Save the conclusion"}</button></div></>
        ) : <p className="mi-text" style={{ marginTop: 10, whiteSpace: "pre-line" }}>{d.review.conclusion || "Not written yet."}</p>}
      </section>
      {d.left.length > 0 && (
        <section className="mi-card" aria-labelledby="mi-left-h"><h2 id="mi-left-h" className="mi-h2">Before it can be closed</h2>
          <ul className="mi-todo" style={{ marginTop: 8 }}>{d.left.map((l) => <li key={l.text}>{l.part === "report" ? <span>{l.text}</span> : <button type="button" onClick={() => go(l.part)}>{l.text}</button>}</li>)}</ul></section>
      )}
      {d.snapshot.plan.length > 0 && <Replies d={d} put={put} />}
      <Files id={id} draft />
      {checking ? (approver ? (
        <section className="mi-card" aria-labelledby="mi-chk-h"><h2 id="mi-chk-h" className="mi-h2">Check it</h2>
          <p className="mi-text" style={{ margin: "6px 0 14px" }}>Read the draft report against the proof. A final report cannot be changed.{d.review.mine && " You prepared this review with the same sign-in, so the report will say that no second person checked it."}</p>
          <div className="mi-form">
            <Labelled label="Your name">{(x) => <input id={x} maxLength={200} value={by} onChange={(e) => setBy(e.target.value)} />}</Labelled>
            <Labelled label="Or what must change">{(x) => <input id={x} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}</Labelled>
          </div>
          <div className="mi-buttons"><button type="button" className="sp-go" disabled={!!busy || !by.trim() || d.left.length > 0} onClick={() => step({ to: "final", checked_by: by })}>{busy === "final" ? "Closing…" : "Close as final"}</button><button type="button" className="sp-btn" disabled={!!busy || !note.trim()} onClick={() => step({ to: "back", note })}>{busy === "back" ? "Sending…" : "Send back"}</button></div>
        </section>
      ) : <p className="mi-soft">Waiting for an Approver to check it.</p>) : editable(d) && (
        <div className="mi-buttons" style={{ marginTop: 0 }}>
          <button type="button" className="sp-go" disabled={!!busy || d.left.length > 0 || text !== (d.review.conclusion || "")} onClick={() => step({ to: "send" })}>{busy === "send" ? "Sending…" : "Send for checking"}</button>
          {approver && <Remove busy={!!busy} onYes={() => run("del", async () => { await modelsApi.deleteReview(id); await qc.invalidateQueries({ queryKey: ["model-inventory", "full-reviews"], exact: true }); router.push("/models/full-review"); })} />}
        </div>
      )}
      <ErrorLine>{err}</ErrorLine>
    </>
  );
}

function Remove({ busy, onYes }: { busy: boolean; onYes: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? <><span className="mi-text">Delete this review and everything in it?</span><button type="button" className="sp-btn mi-bad" disabled={busy} onClick={onYes}>Delete</button><button type="button" className="sp-btn" onClick={() => setSure(false)}>Keep it</button></> : <button type="button" className="sp-link" onClick={() => setSure(true)}>Delete this review</button>;
}

function Files({ id, draft = false }: { id: string; draft?: boolean }) {
  const { busy, err, run } = useRun();
  return (
    <section className="mi-start" style={{ marginTop: 0, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }} aria-label="Files">
      <div><h2 className="mi-h2">{draft ? "Draft report" : "The report"}</h2><p className="mi-text">A page for the Board, every finding, the plan, and the proof behind each judgement.</p><button type="button" className={draft ? "sp-btn" : "sp-go"} disabled={!!busy} onClick={() => run("report", () => modelsApi.downloadReview(id, "report"))}>{busy === "report" ? "Preparing…" : "Download (PDF)"}</button></div>
      <div><h2 className="mi-h2">Draft model risk policy</h2><p className="mi-text">Made from your own tiers and limits. Fill in the yellow parts and have legal check it.</p><button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("policy", () => modelsApi.downloadReview(id, "policy"))}>{busy === "policy" ? "Preparing…" : "Download (Word)"}</button></div>
      <div><h2 className="mi-h2">Slides for the Board</h2><p className="mi-text">The result, the plan and what the Board must decide. You can edit every slide.</p><button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("slides", () => modelsApi.downloadReview(id, "slides"))}>{busy === "slides" ? "Preparing…" : "Download (PowerPoint)"}</button></div>
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

/** The lender sees each open point before the report is final, and answers in Excel. */
function Replies({ d, put }: Props) {
  const { busy, err, run } = useRun();
  const [file, setFile] = useState<File | null>(null), [p, setP] = useState<ReplyPreview | null>(null), [saved, setSaved] = useState(0);
  const by = new Map(d.snapshot.requirements.map((r) => [r.key, r])), points = d.snapshot.plan.map((k) => by.get(k)!), answered = points.filter((r) => r.response).length, id = d.review.id;
  const read = (f: File) => run("read", async () => { setSaved(0); setP(null); setFile(f); setP(await modelsApi.readReplies(id, f)); });
  return (
    <section className="mi-card" aria-labelledby="mi-rep-h">
      <div className="mi-row"><h2 id="mi-rep-h" className="mi-h2">The lender&apos;s replies</h2><span className="mi-soft">{answered} of {count(points.length, "open point")} answered</span></div>
      <p className="mi-text" style={{ marginTop: 6 }}>Send the open points before you close the review. The lender fills in an owner, a date and a reply for each, and you read the same file back here.</p>
      <div className="mi-buttons">
        <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("points", () => modelsApi.downloadReview(id, "points"))}>{busy === "points" ? "Preparing…" : "Download the points (Excel)"}</button>
        {editable(d) && <label className="sp-btn" style={{ cursor: "pointer" }}>{busy === "read" ? "Reading…" : "Read their replies"}<input type="file" accept=".xlsx" className="sr-only" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) read(f); }} /></label>}
      </div>
      <ErrorLine>{err}</ErrorLine>
      {saved > 0 && <p className="mi-soft" role="status" style={{ marginTop: 10 }}>Saved the replies to {count(saved, "point")}.</p>}
      {p && file && (
        <div style={{ marginTop: 14 }}>
          <p className="mi-text"><b style={{ fontWeight: 500 }}>{p.changes.length ? `${count(p.changes.length, "point")} will change. Nothing is saved yet.` : "There is nothing new in this file."}</b></p>
          <ul className="mi-hist">
            {p.changes.map((c) => <li key={c.key}>Paragraph {c.paragraph}: {[c.set.owner && `owner ${c.set.owner}`, c.set.due_on && `by ${day(c.set.due_on)}`, c.set.response && `"${c.set.response}"`].filter(Boolean).join(", ")}</li>)}
            {p.notes.map((n) => <li key={n} className="mi-bad">{n}</li>)}
          </ul>
          <div className="mi-buttons">
            {p.changes.length > 0 && <button type="button" className="sp-go" disabled={!!busy} onClick={() => run("save", async () => { put(await modelsApi.saveReplies(id, file, p.fingerprint)); setSaved(p.changes.length); setP(null); })}>{busy === "save" ? "Saving…" : "Save the replies"}</button>}
            <button type="button" className="sp-btn" disabled={!!busy} onClick={() => setP(null)}>{p.changes.length ? "Cancel" : "Close"}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** For our own team, on the day the report is handed over. The server keeps nothing of it. */
function Delivery({ id }: { id: string }) {
  const [seller, setSeller] = useState(""), [from, setFrom] = useState(lastName);
  const { busy, err, run } = useRun();
  return (
    <form className="mi-card" aria-labelledby="mi-del-h" onSubmit={(e) => { e.preventDefault(); run("note", () => modelsApi.deliveryNote(id, { seller, from })); }}>
      <h2 id="mi-del-h" className="mi-h2">Hand it over</h2>
      <p className="mi-text" style={{ margin: "6px 0 14px" }}>A note for the lender to sign: what they received, and that a fee due on delivery counts from that date.</p>
      <div className="mi-form">
        <Labelled label="Your company" required>{(x) => <input id={x} maxLength={300} value={seller} onChange={(e) => setSeller(e.target.value)} />}</Labelled>
        <Labelled label="Your name" required>{(x) => <input id={x} maxLength={300} value={from} onChange={(e) => setFrom(e.target.value)} />}</Labelled>
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons"><button type="submit" className="sp-btn" disabled={!!busy || !seller.trim() || !from.trim()}>{busy ? "Writing…" : "Download the delivery note (Word)"}</button></div>
    </form>
  );
}

// ---- final ----------------------------------------------------------------
const BARS: [Rating, string][] = [["Met", "r-met"], ["Partly met", "r-partly"], ["Not met", "r-not"], ["Not applicable", "r-na"]];

export function FinalReview({ d }: { d: FullReview }) {
  const router = useRouter(), qc = useQueryClient(), s = d.snapshot;
  const { busy, err, run } = useRun();
  const [open, setOpen] = useState<string | null>(null);
  const by = new Map(s.requirements.map((r) => [r.key, r])), say = new Map(d.lists.when.map((w) => [w.key, w.say]));
  const rows = [...s.plan.map((k) => by.get(k)!), ...s.requirements.filter((r) => !s.plan.includes(r.key))];
  return (
    <>
      <div className="mi-stats">{BARS.map(([k]) => <div key={k} className="mi-stat" style={{ cursor: "default" }}><b>{s.counts[k]}</b><span>{k}</span></div>)}</div>
      <section className="mi-card" aria-labelledby="mi-fc-h"><h2 id="mi-fc-h" className="mi-h2">For the Board</h2><p className="mi-text" style={{ marginTop: 10, whiteSpace: "pre-line", maxWidth: 820 }}>{s.conclusion}</p></section>
      <Files id={d.review.id} />
      {d.proposal && can(d.access, "Editor") && <Delivery id={d.review.id} />}
      <section className="mi-card" aria-labelledby="mi-fa-h">
        <div className="mi-row" style={{ marginBottom: 12 }}><h2 id="mi-fa-h" className="mi-h2">By area</h2><span className="mi-legend">{BARS.map(([k, c], i) => <span key={k} className="mi-legend" style={{ marginLeft: i ? 8 : 0 }}><i className={c} />{k}</span>)}</span></div>
        {s.areas.map((a) => <div key={a.area} className="mi-area"><span style={{ padding: 0, fontSize: 13, fontWeight: 400 }}>{a.area}</span><div>{BARS.filter(([k]) => a[k]).map(([k, c]) => <span key={k} className={c} style={{ flex: a[k] }} aria-label={`${a[k]} ${k.toLowerCase()}`}>{a[k]}</span>)}</div></div>)}
      </section>
      <div className="mi-row"><h2 className="mi-h2">What to fix, in order</h2>{can(d.access, "Editor") && <button type="button" className="sp-btn" disabled={!!busy} onClick={() => run("apply", async () => { await modelsApi.applyReview(d.review.id); await qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] }); router.push("/models/gaps"); })}>{busy ? "Copying…" : "Copy to the gap tracker"}</button>}</div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-table">
        {rows.map((r) => (
          <div key={r.key} className="mi-gap">
            <button type="button" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>
              <span className="mi-para">{r.paragraph}</span><span className="mi-ask">{r.action || r.ask}</span><span className="mi-owner mi-soft">{r.action ? `${r.owner || "No owner yet"}, ${r.due_on ? day(r.due_on) : say.get(r.when || "")}` : r.area}</span>
              <span className={`mi-check ${ratingClass(r.rating)}`}>{r.rating}</span>
            </button>
            {open === r.key && <div className="mi-gap-edit">{r.action && <p className="mi-soft" style={{ marginBottom: 12 }}>{r.ask}</p>}<Judged r={r} /></div>}
          </div>
        ))}
      </div>
    </>
  );
}
