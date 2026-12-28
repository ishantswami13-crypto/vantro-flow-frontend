"use client";

// Every review with a date, soonest first, and every one that was never done.
// Or the same work by person, together with the points that have no date.

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { saveCalendar } from "@/lib/calendarFile";
import { downloadCsv } from "@/components/command/Charts";
import { People } from "@/components/models/people";
import { SameNames } from "@/components/models/sameNames";
import { Leaver } from "@/components/models/leaver";
import { LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { can, count, csvCell, day, modelsApi, useOverview, type Review } from "@/lib/modelInventory";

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
  const [byPerson, setByPerson] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const access = useOverview().data?.access;
  const list = q.data?.reviews || [];
  // Open on what is late. If nothing is, open on everything.
  const now = view || (list.some(late) ? "late" : "all");
  const shown = list.filter(VIEWS.find(([k]) => k === now)![2]);
  const save = () => downloadCsv(`model-reviews-${q.data!.today}`, ["Due", "State", "Review", "Model ID", "Of", "Risk tier", "Who"], shown.map((r) => [r.due_on || "", r.state, r.what, csvCell(r.model_ref), csvCell(r.name), r.tier || "", csvCell(r.who)]));
  const ahead = list.filter((r) => r.state === "Due" && r.due_on);
  const calendar = () => saveCalendar(`model-reviews-${q.data!.today}`, ahead.map((r) => ({
    id: `${r.model_id || r.gap_key}-${r.what}-${r.name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 180), on: r.due_on!,
    title: `${r.what}: ${r.name}`, detail: [r.model_ref && `Model ID: ${r.model_ref}`, r.tier && `Risk tier: ${r.tier}`, `Who: ${r.who || "not named"}`, `From Halvor on ${day(q.data!.today)}. If the date moves in Halvor, download the file again.`].filter(Boolean).join("\n"),
  })));

  return (
    <ModelsShell title="Reviews" note="Validations, findings, committee reports, tier reviews, switch-off tests, exceptions and RBI actions.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {q.data && <div className="mi-seg" role="group" aria-label="Show by">{[false, true].map((b) => <button key={String(b)} type="button" aria-pressed={byPerson === b} onClick={() => setByPerson(b)}>{b ? "By person" : "By date"}</button>)}</div>}
      {q.data && byPerson && <><div className="mi-row"><p className="mi-soft" style={{ flex: "1 1 300px" }}>What each person has to do now or in the next 30 days. Copy a list and send it yourself: Halvor sends nothing.</p>{!leaving && can(access, "Approver") && <button type="button" className="sp-btn" onClick={() => setLeaving(true)}>Someone is leaving</button>}</div>{leaving && access && <Leaver access={access} onClose={() => setLeaving(false)} />}{can(access, "Editor") && <SameNames groups={q.data.same_names} />}<People people={q.data.people} /></>}
      {q.data && !byPerson && list.length === 0 && <div className="mi-card"><p className="mi-text">No review has a date yet. Dates appear here once models are scored and have a last validated date.</p></div>}
      {!byPerson && list.length > 0 && (
        <>
          <div className="mi-row">
            <div className="mi-pills" role="group" aria-label="Which reviews">{VIEWS.map(([k, label, test]) => <button key={k} type="button" aria-pressed={now === k} onClick={() => setView(k)}>{label} {list.filter(test).length}</button>)}</div>
            <span className="flex gap-4 flex-wrap"><button type="button" className="sp-link" onClick={calendar} disabled={!ahead.length}>Add coming dates to your calendar</button><button type="button" className="sp-link" onClick={save} disabled={!shown.length}>Download this list (CSV)</button></span>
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
