"use client";

// The full readiness review: the list of reviews, and one review with its parts.

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DaysOff, ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { FinalReview, WorkingReview } from "@/components/models/review";
import { can, count, day, modelsApi, type FullReview, type FullReviews } from "@/lib/modelInventory";
import { lastName } from "@/lib/myName";

const LIST = ["model-inventory", "full-reviews"];

export default function FullReviewPage() {
  return <Suspense><Page /></Suspense>;
}

function Page() {
  const id = useSearchParams().get("id");
  return id ? <One key={id} id={id} /> : <All />;
}

function All() {
  const q = useQuery({ queryKey: LIST, queryFn: modelsApi.fullReviews, retry: 1 });
  const [adding, setAdding] = useState(false), [offering, setOffering] = useState(false);
  const d = q.data;
  const start = adding || (d && !d.reviews.length);
  return (
    <ModelsShell title="Full review" note="Collect documents, speak to people, test a sample of models and judge all 35 requirements. A second person checks it, and the Board gets a report."
      actions={d && can(d.access, "Editor") ? <>
        {d.proposal && !offering && <button type="button" className="sp-btn" onClick={() => setOffering(true)}>Write a proposal</button>}
        {!start && <button type="button" className="sp-go" onClick={() => setAdding(true)}>Start a review</button>}
      </> : undefined}>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && offering && <Proposal d={d} close={() => setOffering(false)} />}
      {d && start && (can(d.access, "Editor") ? <Start d={d} onCancel={d.reviews.length ? () => setAdding(false) : undefined} /> : <p className="mi-text">No review has been started yet.</p>)}
      {d && d.reviews.length > 0 && (
        <div className="mi-table">
          <div className="mi-tr mi-rev mi-th" aria-hidden="true"><span>Company</span><span>Stage</span><span>Report date</span><span>Result</span></div>
          {d.reviews.map((r) => (
            <Link key={r.id} href={`/models/full-review?id=${r.id}`} className="mi-tr mi-rev">
              <span className="min-w-0"><span className="mi-name">{r.company}</span><span className="mi-sub">Led by {r.lead}</span></span>
              <span>{{ Open: "In progress", Checking: "Being checked", Final: "Final" }[r.stage]}</span>
              <span className={r.stage !== "Final" && r.due_on < d.today ? "mi-bad" : ""}>{day(r.due_on)}</span>
              <span>{r.counts ? `${r.counts.Met} met, ${r.counts["Partly met"]} partly, ${r.counts["Not met"]} not` : `${r.judged} of ${d.total} judged`}</span>
            </Link>
          ))}
        </div>
      )}
    </ModelsShell>
  );
}

function Start({ d, onCancel }: { d: FullReviews; onCancel?: () => void }) {
  const router = useRouter(), qc = useQueryClient();
  const [f, setF] = useState({ company: d.company, lead: "", started_on: d.today, due_on: "", days_off: [] as string[] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { const r = await modelsApi.startReview(f); qc.setQueryData([...LIST, r.review.id], r); qc.invalidateQueries({ queryKey: LIST, exact: true }); router.push(`/models/full-review?id=${r.review.id}`); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mi-card" style={{ maxWidth: 820 }}>
      <h2 className="mi-h2" style={{ marginBottom: 16 }}>Start a review</h2>
      <div className="mi-form">
        <Labelled label="Company" required>{(id) => <input id={id} value={f.company} maxLength={300} onChange={(e) => setF({ ...f, company: e.target.value })} />}</Labelled>
        <Labelled label="Who leads the review" required>{(id) => <input id={id} value={f.lead} maxLength={200} onChange={(e) => setF({ ...f, lead: e.target.value })} />}</Labelled>
        <Labelled label="Start">{(id) => <input id={id} type="date" value={f.started_on} onChange={(e) => setF({ ...f, started_on: e.target.value })} />}</Labelled>
        <Labelled label="Report date" hint={`Leave empty for ${count(d.days, "working day")} after the start.`}>{(id) => <input id={id} type="date" value={f.due_on} onChange={(e) => setF({ ...f, due_on: e.target.value })} />}</Labelled>
        <DaysOff value={f.days_off} onChange={(days_off) => setF({ ...f, days_off })} />
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !f.company.trim() || !f.lead.trim()}>{busy ? "Starting…" : "Start"}</button>{onCancel && <button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>}</div>
    </form>
  );
}

/** For our own team. The server keeps nothing of it. */
function Proposal({ d, close }: { d: FullReviews; close: () => void }) {
  const [f, setF] = useState({ company: "", contact: "", seller: "", from: lastName(), fee: "", start: d.today });
  const [off, setOff] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const field = (key: keyof typeof f, label: string, o: { required?: boolean; hint?: string; type?: string } = {}) => (
    <Labelled label={label} hint={o.hint} required={o.required}>{(id) => <input id={id} type={o.type} inputMode={key === "fee" ? "numeric" : undefined} maxLength={300} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />}</Labelled>
  );
  const answers = async () => { setBusy(true); setErr(null); try { await modelsApi.assurance({ company: f.company, seller: f.seller, from: f.from }); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  const named = f.company.trim() && f.seller.trim() && f.from.trim();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await modelsApi.proposal({ ...f, days_off: off }); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="mi-card" style={{ maxWidth: 820 }}>
      <h2 className="mi-h2">Write a proposal</h2>
      <p className="mi-text" style={{ margin: "6px 0 16px" }}>You get a Word file with the scope, the dates, the fee and what the lender must send. Fill in the yellow parts, and have a lawyer read it before the first one is signed. The second file answers what their IT, legal and purchase teams usually ask, and says plainly what is not in place yet.</p>
      <div className="mi-form">
        {field("company", "Lender", { required: true })}
        {field("contact", "Who it is for")}
        {field("seller", "Your company", { required: true })}
        {field("from", "Your name", { required: true })}
        {field("fee", "Fee in rupees, before GST", { required: true, hint: "Half on signing, half when the report is delivered." })}
        {field("start", "Start", { type: "date" })}
        <DaysOff value={off} onChange={setOff} />
      </div>
      <ErrorLine>{err}</ErrorLine>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !named || !f.fee.trim()}>{busy ? "Writing…" : "Download the proposal (Word)"}</button><button type="button" className="sp-btn" disabled={busy || !named} onClick={answers}>Download the answers (Word)</button><button type="button" className="sp-btn" onClick={close}>Close</button></div>
    </form>
  );
}

function One({ id }: { id: string }) {
  const key = [...LIST, id], qc = useQueryClient();
  const q = useQuery({ queryKey: key, queryFn: () => modelsApi.fullReview(id), retry: 1 });
  const d = q.data;
  const put = (r: FullReview) => { qc.setQueryData(key, r); qc.invalidateQueries({ queryKey: LIST, exact: true }); };
  const note = d && (d.final
    ? `Final, ${day(d.snapshot.on)}. Led by ${d.review.lead}. ${d.final.second ? `Checked by ${d.final.checkedBy}.` : `Closed by ${d.final.checkedBy}, with no second person.`}`
    : `${d.review.stage === "Checking" ? "Being checked. " : ""}Led by ${d.review.lead}. Started ${day(d.review.started_on)}, report by ${day(d.review.due_on)}.`);
  return (
    <ModelsShell title={d?.review.company || "Full review"} back={{ href: "/models/full-review", label: "All reviews" }} tabs={false} note={note}>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && (d.final ? <FinalReview d={d} /> : <WorkingReview d={d} put={put} />)}
    </ModelsShell>
  );
}
