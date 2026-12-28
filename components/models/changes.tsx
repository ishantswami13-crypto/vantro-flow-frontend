"use client";

// Changes to one model: asked for, approved or refused, then made. A big
// change needs a new validation afterwards.

import { useState } from "react";
import { QuickForm, type QuickField } from "@/components/models/forms";
import type { TabProps } from "@/components/models/validation";
import { can, day, modelsApi, type ModelChange } from "@/lib/modelInventory";

const WORD = { Asked: "Waiting for approval", Approved: "Approved, not made yet", Refused: "Refused", Made: "Made", Dropped: "Dropped" };

export function ChangesTab({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false);
  const list = d.model.life.changes;
  return (
    <section className="mi-card" aria-labelledby="mi-chg-h">
      <div className="mi-row"><h2 id="mi-chg-h" className="mi-h2">Changes</h2>{!adding && <button type="button" className="sp-go" onClick={() => setAdding(true)}>Ask for a change</button>}</div>
      <p className="mi-text" style={{ marginTop: 10 }}>Version now: {d.model.version || "not set"}.</p>
      {adding && <QuickForm submit="Ask for approval" onCancel={() => setAdding(false)} onSubmit={async (b) => { onSaved(await modelsApi.askChange(d.model.id, b)); setAdding(false); }} fields={[
        { key: "what", label: "What will change", type: "long", required: true, wide: true }, { key: "why", label: "Why", type: "long", required: true, wide: true },
        { key: "size", label: "Size", type: "choice", options: ["Small", "Big"], required: true, hint: "Big: new data, a new method, a new use, or different decisions. It must be validated again. Your policy decides the line." }, { key: "asked_by", label: "Who is asking", required: true }, { key: "already_on", label: "If it is already made: on which day", type: "date", max: d.today, hint: "Leave it empty for a change that is still to come. A change made before its approval is shown as that." }]} />}
      {!list.length && !adding && <p className="mi-soft" style={{ marginTop: 8 }}>No change has been recorded.</p>}
      <ul className="mi-hist">{list.map((c) => <Row key={c.id} c={c} d={d} onSaved={onSaved} />)}</ul>
    </section>
  );
}

function Row({ c, d, onSaved }: TabProps & { c: ModelChange }) {
  const [to, setTo] = useState<"Approved" | "Refused" | "Made" | "Dropped" | null>(null);
  const decide = (label: string): QuickField[] => [{ key: "by", label: "Who is deciding", required: true }, { key: "reason", label, type: "long", required: true }];
  const met: QuickField[] = [{ key: "committee", label: "Decided by", hint: c.size === "Big" ? "A big change to a model that your rules send to a committee goes there too, with the date and the minute." : "The committee, when it was not you alone." }, { key: "committee_on", label: "Date of their decision", type: "date", max: d.today }, { key: "minute", label: "Number of the minute", length: 100 }];
  const form = {
    Approved: { submit: "Approve", fields: [...decide("Why, and what was tested"), ...met] }, Refused: { submit: "Refuse", fields: decide("Why") }, Dropped: c.status === "Refused" ? { submit: "Record it as taken back", fields: [{ key: "by", label: "Who took it back", required: true }, { key: "reason", label: "What was done, and when", type: "long" as const, required: true }] } : { submit: "Drop it", fields: decide("Why") },
    Made: { submit: "Record it as made", fields: [{ key: "version_after", label: "New version", required: true }, { key: "made_on", label: "Made on", type: "date" as const, required: true, max: d.today }, { key: "by", label: "Made by", required: true }] },
  };
  return (
    <li>
      <div className="mi-row" style={{ alignItems: "flex-start" }}>
        <div className="min-w-0" style={{ flex: "1 1 300px" }}>
          <b style={{ fontWeight: 500 }}>{c.what}</b>
          <div className="mi-soft">{c.size} · <span className={c.status === "Asked" ? "mi-bad" : undefined}>{WORD[c.status]}</span>{c.made_on && ` on ${day(c.made_on)} by ${c.made_by}, version ${c.version_before || "not set"} to ${c.version_after}`}</div>
          <div className="mi-soft" style={{ marginTop: 4 }}>Asked by {c.asked_by} on {day(c.asked_on)}: {c.why}</div>
          {c.already_on && <div className="mi-soft mi-bad">Made on {day(c.already_on)}, before it was approved.{c.status === "Refused" ? " It was refused, and it stays on the list of points to fix until it is taken back." : c.status === "Approved" ? " Mark it as made to close it." : ""}</div>}
          {c.decided_by && <div className="mi-soft">{c.status === "Made" ? "Approved" : c.status} by {c.decided_by} on {day(c.decided_on)}: {c.decision_reason}</div>}
        </div>
        {!to && c.status === "Refused" && c.already_on && <button type="button" className="sp-btn" onClick={() => setTo("Dropped")}>It was taken back</button>}
        {!to && (c.status === "Asked" || c.status === "Approved") && (
          <div className="flex gap-2 flex-wrap">
            <button type="button" className="sp-btn" onClick={() => setTo("Dropped")}>Drop</button>
            {c.status === "Asked" ? can(d.access, "Approver") && <><button type="button" className="sp-btn" onClick={() => setTo("Refused")}>Refuse</button><button type="button" className="sp-go" onClick={() => setTo("Approved")}>Approve</button></> : <button type="button" className="sp-go" onClick={() => setTo("Made")}>Mark as made</button>}
          </div>
        )}
      </div>
      {to && <QuickForm key={to} {...form[to]} start={{ made_on: c.already_on || d.today }} onCancel={() => setTo(null)} onSubmit={async (b) => { onSaved(await modelsApi.stepChange(c.id, { ...b, status: to })); setTo(null); }} />}
    </li>
  );
}
