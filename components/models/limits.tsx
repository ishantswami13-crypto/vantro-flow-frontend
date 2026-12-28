"use client";

// Limits of the company that are passed, and what was decided about each one:
// bring it back, or accept it until a day. Halvor only writes it down.

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { can, day, modelsApi, type Access, type Limit } from "@/lib/modelInventory";

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`, BACK = "Bring it back", ACCEPT = "Accept it until then";
const undecided = (l: Limit) => l.decision?.state !== "Stands";

export function OverLimits({ limits, access, today }: { limits: Limit[]; access: Access; today: string }) {
  const over = limits.filter((l) => l.over), open = over.filter(undecided).length;
  const box = useRef<HTMLDetailsElement>(null);
  // Waiting for me links here, so what it points at is open.
  useEffect(() => { if (window.location.hash === "#mi-limits-h" && box.current) { box.current.open = true; box.current.scrollIntoView(); } }, []);
  if (!over.length) return null;
  return (
    <details ref={box} className="mi-card mi-how" id="mi-limits-h">
      <summary><h2 className="mi-h2">Over your limits</h2><span className="mi-soft">{over.length} passed. {open ? `${open} without a decision that stands` : "Each has a decision"}</span></summary>
      <ul className="mi-hist">{over.map((l) => <One key={l.key} l={l} access={access} today={today} />)}</ul>
    </details>
  );
}

function One({ l, access, today }: { l: Limit; access: Access; today: string }) {
  const qc = useQueryClient(), [act, setAct] = useState<string | null>(null), d = l.decision, end = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return (
    <li>
      <p className="mi-text">{l.name}{l.vendor ? ` (${l.vendor})` : ""}: <b className="mi-bad" style={{ fontWeight: 500 }}>{pct(l.now)}</b>, {l.count} of {l.of}. {l.in_settings === undefined ? `Your limit is ${pct(l.limit)}.` : `The limit in your policy is ${pct(l.limit)}. Settings says ${pct(l.in_settings)}, and the stricter one counts.`}{l.note && ` ${l.note.charAt(0).toUpperCase()}${l.note.slice(1)}.`}</p>
      {d && <p className="mi-text" style={{ whiteSpace: "pre-wrap" }}>{d.decision === BACK ? "To be brought back under the limit" : "Accepted for now"}, by {day(d.due_on)}. {d.plan}</p>}
      {d && <p className="mi-soft">{d.owner} answers for it. Decided by {d.decided_by} on {day(d.decided_on)}{d.minute_no ? `, minute ${d.minute_no}` : ""}{d.account_email ? ` (${d.account_email})` : ""}.</p>}
      {d && d.state !== "Stands" && <p className="mi-text mi-bad">{d.state === "Late" ? "That day has passed, and it is still over the limit." : `It was ${pct(d.was_now)} then, and has grown to ${pct(l.now)}.`} Decide again.</p>}
      {!d && <p className="mi-soft">No decision about this is on record.</p>}
      {!act && can(access, "Approver") && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setAct(BACK)}>Bring it back</button><button type="button" className="sp-btn" onClick={() => setAct(ACCEPT)}>Accept it until a day</button></div>}
      {act && <QuickForm key={act} submit="Save the decision" start={{ decided_on: today }} onCancel={() => setAct(null)} onSubmit={async (b) => { await modelsApi.decideLimit(l.key, { ...b, decision: act, seen_now: l.now }); await qc.invalidateQueries({ queryKey: ["model-inventory"] }); setAct(null); }} fields={[
        { key: "words", label: act === BACK ? "What is done" : "Why it is accepted", type: "long", required: true, wide: true }, { key: "owner", label: "Who answers for it", required: true },
        { key: "due_on", label: act === BACK ? "Back under the limit by" : "Accepted until", type: "date", required: true, max: end, hint: "Within 12 months." },
        { key: "decided_by", label: "Who decided", required: true, hint: "Your name, or the committee." }, { key: "decided_on", label: "Decided on", type: "date", required: true, max: today }, { key: "minute_no", label: "Number of the minute" }]} />}
    </li>
  );
}
