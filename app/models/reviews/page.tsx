"use client";

// Every review with a date, soonest first, and every one that was never done.

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { downloadCsv } from "@/components/command/Charts";
import { LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { count, csvCell, day, modelsApi, type Review } from "@/lib/modelInventory";

const late = (r: Review) => r.state !== "Due";
const TAB: Record<string, string> = { Validation: "?tab=validation", Finding: "?tab=validation", "Report to committee": "?tab=validation", "Switch-off test": "?tab=switch" };
const VIEWS = [
  ["late", "Overdue or missing", late],
  ["30", "Next 30 days", (r: Review) => r.state === "Due" && r.days! <= 30],
  ["90", "Next 90 days", (r: Review) => r.state === "Due" && r.days! <= 90],
  ["all", "All", () => true],
] as const;

export default function ReviewsPage() {
  const q = useQuery({ queryKey: ["model-inventory", "reviews"], queryFn: modelsApi.reviews, retry: 1, staleTime: 0 });
  const [view, setView] = useState<string | null>(null);
  const list = q.data?.reviews || [];
  // Open on what is late. If nothing is, open on everything.
  const now = view || (list.some(late) ? "late" : "all");
  const shown = list.filter(VIEWS.find(([k]) => k === now)![2]);
  const save = () => downloadCsv(`model-reviews-${q.data!.today}`, ["Due", "State", "Review", "Model ID", "Of", "Risk tier", "Who"], shown.map((r) => [r.due_on || "", r.state, r.what, csvCell(r.model_ref), csvCell(r.name), r.tier || "", csvCell(r.who)]));

  return (
    <ModelsShell title="Reviews" note="Validations, findings, committee reports, tier reviews, switch-off tests, exceptions and RBI actions, by date.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {q.data && list.length === 0 && <div className="mi-card"><p className="mi-text">No review has a date yet. Dates appear here once models are scored and have a last validated date.</p></div>}
      {list.length > 0 && (
        <>
          <div className="mi-row">
            <div className="mi-pills" role="group" aria-label="Which reviews">{VIEWS.map(([k, label, test]) => <button key={k} type="button" aria-pressed={now === k} onClick={() => setView(k)}>{label} {list.filter(test).length}</button>)}</div>
            <button type="button" className="sp-link" onClick={save} disabled={!shown.length}>Download this list (CSV)</button>
          </div>
          <div className="mi-table">
            <div className="mi-tr mi-th mi-due" aria-hidden="true"><span>Review</span><span>Of</span><span className="mi-c-tier">Risk tier</span><span>Who</span><span>Due</span></div>
            {shown.map((r, i) => (
              <Link key={`${r.model_id || r.gap_key}-${r.what}-${i}`} href={r.model_id ? `/models/${r.model_id}${TAB[r.what] || ""}` : "/models/gaps"} className="mi-tr mi-due">
                <span>{r.what}</span>
                <span className="mi-c-name min-w-0"><span className="mi-name">{r.name}</span>{r.model_ref && <span className="mi-sub">{r.model_ref}</span>}</span>
                <span className="mi-c-tier">{r.tier && <TierTag tier={r.tier} />}</span>
                <span className="mi-c-who">{r.who || <span className="mi-bad">Not named</span>}</span>
                <span className={late(r) ? "mi-bad" : undefined}>{r.due_on ? <>{day(r.due_on)}<span style={{ display: "block", fontSize: 12 }}>{r.days === 0 ? "today" : r.days! < 0 ? `${count(-r.days!, "day")} late` : `in ${count(r.days!, "day")}`}</span></> : r.state}</span>
              </Link>
            ))}
            {shown.length === 0 && <div className="mi-empty">Nothing here.</div>}
          </div>
        </>
      )}
    </ModelsShell>
  );
}
