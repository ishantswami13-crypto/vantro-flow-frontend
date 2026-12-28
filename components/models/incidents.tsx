"use client";

// What went wrong with one model: who was affected, when it stopped, the cause
// and what was put right. Lines are only added, so a wrong number is put right
// by an update and a closed incident stays as it was closed.

import { useState } from "react";
import { ProofFiles } from "@/components/models/proof";
import { QuickForm, type QuickField } from "@/components/models/forms";
import type { TabProps } from "@/components/models/validation";
import { can, count, day, modelsApi, type Incident } from "@/lib/modelInventory";

type Act = Incident["steps"][number]["kind"];
const rupees = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const num = (v: number) => v.toLocaleString("en-IN");
const affected = (n: number | null) => (n === null ? "customers affected: not known" : n === 0 ? "no customer affected" : `${num(n)} ${n === 1 ? "customer" : "customers"} affected`);
const CUSTOMERS: QuickField = { key: "customers", label: "Customers affected", hint: "Leave it empty when you do not know yet." };
const NAME: QuickField = { key: "done_by", label: "Your name", required: true };

export function IncidentsTab({ d, onSaved }: TabProps) {
  const [adding, setAdding] = useState(false), [kind, setKind] = useState("");
  const list = d.model.life.incidents, open = list.filter((i) => i.state !== "Closed" && i.state !== "Mistake"), closed = list.length - open.length;
  // With nothing open, what happened before is what there is to see.
  const [asked, setAll] = useState<boolean | null>(null), all = asked ?? !open.length;
  return (
    <section className="mi-card" aria-labelledby="mi-inc-h">
      <div className="mi-row"><h2 id="mi-inc-h" className="mi-h2">{open.length ? count(open.length, "open incident") : "No open incidents"}</h2>{!adding && <button type="button" className={list.length ? "sp-btn" : "sp-go"} onClick={() => setAdding(true)}>Record an incident</button>}</div>
      {!list.length && !adding && <p className="mi-text" style={{ marginTop: 10 }}>Record it when the model stops, gives wrong results, is misused, brings a customer complaint or nearly goes wrong. Paragraphs 56 to 59 of the RBI guidance ask you to review incidents and near misses.</p>}
      {adding && <QuickForm submit="Record it" onCancel={() => setAdding(false)} start={{ happened_on: d.today, noticed_on: d.today }} onChange={(v) => setKind(v.kind)} onSubmit={async (b) => { onSaved(await modelsApi.addIncident(d.model.id, b)); setAdding(false); }} fields={[
        { key: "title", label: "What happened", required: true, wide: true }, { key: "kind", label: "What kind it was", type: "choice", options: d.lists.incidents, required: true }, { key: "severity", label: "Severity", type: "choice", options: d.lists.severity, required: true },
        { key: "happened_on", label: "Happened on", type: "date", required: true, max: d.today }, { key: "noticed_on", label: "Noticed on", type: "date", required: true, max: d.today }, CUSTOMERS, ...(kind === "Customer complaint" ? [{ key: "complaint_no", label: "Complaint number", length: 100 }, { key: "reply_due_on", label: "An answer is due on", type: "date" as const, hint: "Halvor puts it on your list and says when it is late." }] : []), { key: "reported_by", label: "Reported by", required: true },
        { key: "detail", label: "Details", type: "long", wide: true, hint: "Do not write customers' names or numbers here." }]} />}
      <ul className="mi-hist">{(all ? list : open).map((i) => <Row key={i.id} i={i} d={d} onSaved={onSaved} />)}</ul>
      {closed > 0 && <button type="button" className="sp-link" onClick={() => setAll(!all)}>{all ? "Hide closed" : `Show ${closed} closed`}</button>}
    </section>
  );
}

const ASK: Record<Act, { submit: string; fields: (today: string, levels: readonly string[], approver: boolean, lists: TabProps["d"]["lists"]) => QuickField[] }> = {
  Money: { submit: "Record the loss", fields: (_today, _levels, _approver, { lossTypes: losses }) => [{ key: "loss", label: "Loss so far, in rupees", required: true, hint: "The whole loss up to now, not only what is new. Write 0 when there was none." }, { key: "recovered", label: "Of that, what came back", hint: "In rupees." }, { key: "from_insurer", label: "Of what came back, from the insurer", hint: "In rupees." }, { key: "loss_type", label: "Kind of loss", type: "choice", options: losses, hint: "The seven kinds used for operational risk." }, { key: "risk_ref", label: "Line in your operational risk register", length: 100 }, NAME, { key: "note", label: "What the loss was", type: "long", required: true, wide: true }] },
  Ombudsman: { submit: "Write it down", fields: (today, _levels, _approver, lists) => [{ key: "outcome", label: "Where it stands", type: "choice", options: lists.rulings, required: true }, { key: "reference", label: "Case number", length: 100 }, { key: "step_on", label: "Date it happened", type: "date", required: true, max: today }, { key: "due_on", label: "Your answer to them is due on", type: "date", hint: "Halvor puts it on your list." }, NAME, { key: "note", label: "What happened there", type: "long", required: true, wide: true, hint: "Do not write the customer's name or number here." }] },
  Answered: { submit: "Record the answer", fields: (today, _levels, _approver, lists) => [{ key: "step_on", label: "Answered on", type: "date", required: true, max: today }, { key: "outcome", label: "What came of it", type: "choice", options: lists.replies }, NAME, { key: "note", label: "What the customer was told", type: "long", required: true, wide: true, hint: "Do not write the customer's name or number here." }] },
  Mistake: { submit: "Mark it as a mistake", fields: () => [NAME, { key: "note", label: "Why it is not an incident", type: "long", required: true, wide: true, hint: "It stays on the record, crossed out of the counts." }] },
  Update: { submit: "Add the update", fields: (_today, levels, approver) => [{ key: "note", label: "What is new", type: "long", required: true, wide: true }, CUSTOMERS, { key: "severity", label: "Severity now", type: "choice", options: levels, hint: approver ? "Only if it changed." : "Only if it changed. An Approver can make it lower." }, NAME] },
  Escalated: { submit: "Write it down", fields: (today) => [{ key: "told", label: "Who was told", required: true, hint: "Such as the Chief Risk Officer. Halvor sends them nothing: tell them yourself." }, { key: "step_on", label: "Told on", type: "date", required: true, max: today }, { key: "step_at", label: "At what time", type: "time" }, NAME, { key: "note", label: "What they were told", type: "long", required: true, wide: true }] },
  Stopped: { submit: "Record that it stopped", fields: (today) => [{ key: "note", label: "How it was stopped", type: "long", required: true, wide: true }, { key: "step_on", label: "Stopped on", type: "date", required: true, max: today }, NAME] },
  Closed: { submit: "Close the incident", fields: () => [
    { key: "cause", label: "The cause", type: "long", required: true, wide: true }, { key: "put_right", label: "What was put right for customers", type: "long", required: true, wide: true, hint: "If nothing was needed, say why." },
    { ...CUSTOMERS, hint: "Only if the number changed." }, NAME, { key: "finding", label: "What must still change", wide: true, hint: "If you fill this in, Halvor opens a finding for it." }, { key: "owner", label: "Who will do it" }, { key: "due_on", label: "Do it by", type: "date" }] },
};

function Row({ i, d, onSaved }: TabProps & { i: Incident }) {
  const [act, setAct] = useState<Act | null>(null);
  const closed = i.steps.find((s) => s.kind === "Closed"), titleId = `mi-inc-${i.id}`;
  const send = async (b: Record<string, string>) => { onSaved(await modelsApi.addIncidentStep(i.id, { ...b, kind: act })); setAct(null); };
  return (
    <li>
      <article aria-labelledby={titleId}>
        <div className="mi-row" style={{ alignItems: "flex-start" }}>
          <div className="min-w-0" style={{ flex: "1 1 300px" }}>
            <h3 id={titleId} style={{ fontWeight: 500, fontSize: "inherit" }}>{i.title}</h3>
            <div className="mi-soft"><span className={i.severity === "High" ? "mi-bad" : undefined}>{i.severity}</span> · {i.kind}, {affected(i.customers_now)}{i.severity_first && `. First written down as ${i.severity_first}`}</div>
            <div className="mi-soft">Happened {day(i.happened_on)}, noticed {day(i.noticed_on)}, reported by {i.reported_by}{i.followed_by && i.followed_by !== i.reported_by && `, followed up by ${i.followed_by}`}{i.model_version && `. Version ${i.model_version} was in use`}</div>
            {i.kind === "Customer complaint" && (i.complaint_no || i.reply_due_on || i.answered_on) && <div className="mi-soft">{i.complaint_no && `Complaint ${i.complaint_no}. `}{i.answered_on ? `Answered on ${day(i.answered_on)}.` : i.reply_due_on && <span className={i.reply_due_on < d.today ? "mi-bad" : undefined}>{i.reply_due_on < d.today ? "An answer was due on" : "An answer is due by"} {day(i.reply_due_on)}.</span>}</div>}
            {i.loss != null && <div className="mi-soft">Loss {rupees(i.loss)}{i.recovered != null && `, of which ${rupees(i.recovered)} came back${i.from_insurer ? ` (${rupees(i.from_insurer)} from the insurer)` : ""}`}{i.loss_type && `. ${i.loss_type}`}{i.risk_ref && `, line ${i.risk_ref} in the risk register`}</div>}
            {i.state === "Mistake" && <div className="mi-soft">Entered by mistake. It counts nowhere.</div>}
            {i.detail && <p className="mi-text" style={{ marginTop: 4, whiteSpace: "pre-line" }}>{i.detail}</p>}
          </div>
          {i.state !== "Mistake" && !act && <div className="flex gap-2 flex-wrap">
            {!closed && <><button type="button" className="sp-btn" onClick={() => setAct("Update")}>Add an update</button>
            <button type="button" className="sp-btn" onClick={() => setAct("Escalated")}>Someone higher was told</button></>}
            <button type="button" className="sp-btn" onClick={() => setAct("Money")}>{i.loss == null ? "Add the loss" : "Change the loss"}</button>
            {i.kind === "Customer complaint" && <><button type="button" className="sp-btn" onClick={() => setAct("Answered")}>{i.answered_on ? "Another answer was sent" : "The customer was answered"}</button><button type="button" className="sp-btn" onClick={() => setAct("Ombudsman")}>{i.ombudsman ? "News from the Ombudsman" : "It went to the Ombudsman"}</button></>}
            {i.state === "Open" && <button type="button" className="sp-btn" onClick={() => setAct("Stopped")}>It has stopped</button>}
            {!closed && can(d.access, "Approver") && <button type="button" className="sp-btn" onClick={() => setAct("Closed")}>Close it</button>}
            {can(d.access, "Approver") && <button type="button" className="sp-btn" onClick={() => setAct("Mistake")}>Entered by mistake</button>}
          </div>}
        </div>
        {i.steps.filter((s) => s.kind !== "Closed").map((s) => <p key={s.id} className="mi-text" style={{ marginTop: 6, whiteSpace: "pre-line" }}><b style={{ fontWeight: 500 }}>{s.kind === "Stopped" ? `Stopped ${day(s.step_on)}` : s.kind === "Escalated" ? `${s.told} was told on ${day(s.step_on)}${s.step_at ? ` at ${s.step_at}` : ""}` : s.kind === "Answered" ? `The customer was answered on ${day(s.step_on)}${s.outcome ? `: ${s.outcome.toLowerCase()}` : ""}` : s.kind === "Ombudsman" ? `With the Ombudsman${s.reference ? `, case ${s.reference}` : ""}, ${day(s.step_on)}: ${(s.outcome || "still waiting").toLowerCase()}${s.due_on ? `. Our answer is due by ${day(s.due_on)}` : ""}` : s.kind === "Mistake" ? `Marked as a mistake on ${day(s.step_on)}` : s.kind === "Money" ? `Loss ${rupees(s.loss || 0)}, written down on ${day(s.step_on)}` : day(s.step_on)}, {s.done_by}.</b>{s.severity && ` Now ${s.severity}.`} {s.note}</p>)}
        {closed && <dl className="mi-dl" style={{ marginTop: 10 }}><div><dt>Cause</dt><dd style={{ whiteSpace: "pre-line" }}>{closed.cause}</dd></div><div><dt>Put right</dt><dd style={{ whiteSpace: "pre-line" }}>{closed.put_right}</dd></div><div><dt>Closed</dt><dd>{day(closed.step_on)}, by {closed.done_by}</dd></div></dl>}
        <ProofFiles d={d} about="incident" refId={i.id} onSaved={onSaved} />
        {act && <QuickForm key={act} submit={ASK[act].submit} fields={ASK[act].fields(d.today, d.lists.severity, can(d.access, "Approver"), d.lists)} start={{ step_on: d.today, ...(act === "Money" && i.loss != null && { loss: String(i.loss), recovered: i.recovered == null ? "" : String(i.recovered), loss_type: i.loss_type || "", from_insurer: i.from_insurer == null ? "" : String(i.from_insurer), risk_ref: i.risk_ref || "" }) }} onCancel={() => setAct(null)} onSubmit={send} />}
      </article>
    </li>
  );
}
