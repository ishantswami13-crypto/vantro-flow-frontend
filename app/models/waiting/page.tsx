"use client";

// What waits for the person signed in: first what only they may decide, then
// what is in their name. Every line opens the place where it is done. And one
// paper with the decisions for the next meeting.

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { can, count, day, modelsApi, type WaitingRow } from "@/lib/modelInventory";
import { lastName } from "@/lib/myName";

const FIRST = 15;

export default function WaitingPage() {
  const [name] = useState(lastName);
  const q = useQuery({ queryKey: ["model-inventory", "waiting", "list", name], queryFn: () => modelsApi.waiting(name), retry: 1, staleTime: 0 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [rest, setRest] = useState(false);
  const d = q.data;
  const paper = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadMeeting(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const decide = d?.yours.filter((r) => r.group === "decide") || [], todo = d?.yours.filter((r) => r.group === "do") || [];
  const late = d?.yours.filter((r) => r.late).length || 0;

  return (
    <ModelsShell title="Waiting for me" note="What you have to decide or do now, or in the next 30 days. Press a line to go where it is done." actions={<button type="button" className="sp-btn" disabled={busy || !d} onClick={paper}>{busy ? "Preparing…" : "Decisions for the meeting (PDF)"}</button>}>
      <ErrorLine>{err}</ErrorLine>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          {!d.yours.length && (
            <section className="mi-card">
              <h2 className="mi-h2">Nothing waits for you</h2>
              <p className="mi-text" style={{ marginTop: 6 }}>{d.others.length ? `${count(d.others.length, "line")} below ${d.others.length === 1 ? "waits" : "wait"} for other people.` : "New requests and coming dates appear here by themselves."}{!can(d.access, "Approver") && " An Approver of your team decides on requests."}</p>
            </section>
          )}
          {late > 0 && <p className="mi-text"><span className="mi-bad">{count(late, "line")} {late === 1 ? "is" : "are"} late.</span> Those come first.</p>}
          {d.held && <p className="mi-text">{d.held}</p>}
          <Lines title="To decide" rows={decide} today={d.today} />
          <Lines title="To do" rows={todo} today={d.today} />
          {d.others.length > 0 && <button type="button" className="sp-link" style={{ alignSelf: "flex-start" }} aria-expanded={rest} onClick={() => setRest(!rest)}>{rest ? "Hide what waits for others" : `Show ${count(d.others.length, "line")} that ${d.others.length === 1 ? "waits" : "wait"} for others`}</button>}
          {rest && <Lines title="Waiting for others" rows={d.others} today={d.today} />}
          <p className="mi-soft">The list is made from the record each time, so there is nothing to keep up to date here. Your own lines are found by your sign-in and {name ? <>the name {name}</> : "your name"}.</p>
        </>
      )}
    </ModelsShell>
  );
}

function Lines({ title, rows, today }: { title: string; rows: WaitingRow[]; today: string }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="mi-h3">{title}, {rows.length}</h2>
      <div className="mi-table">
        {(all ? rows : rows.slice(0, FIRST)).map((r) => (
          <Link key={r.key} href={r.href} className="mi-tr mi-wait">
            <span className="min-w-0"><span className="mi-name">{r.what}</span>
              <span className="mi-soft">{[r.model && `${r.model.name}, ${r.model.model_ref}`, r.asked_by && `from ${r.asked_by}`, r.why && `Why: ${r.why}`].filter(Boolean).join(" · ")}</span></span>
            <span className="mi-c-tier">{r.model && <TierTag tier={r.model.tier} approved={r.model.approved} />}</span>
            <span className={r.late ? "mi-bad" : "mi-soft"}>{r.due_on ? `${r.due_on < today ? "Was due" : r.due_on === today ? "Due today," : "Due"} ${day(r.due_on)}` : r.late ? "Late" : r.days ? `Waiting ${count(r.days, "day")}` : r.days === 0 ? "New today" : ""}</span>
          </Link>
        ))}
      </div>
      {rows.length > FIRST && <button type="button" className="sp-link" style={{ marginTop: 10 }} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </section>
  );
}
