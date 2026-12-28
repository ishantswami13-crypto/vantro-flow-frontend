"use client";

// For the people who work with a model every day, also with read-only access:
// one page to print, and a way to say that something looks wrong. An Editor
// answers each report: it is an incident, or it is not, and why.

import { useState } from "react";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine } from "@/components/models/ui";
import type { TabProps } from "@/components/models/validation";
import { can, day, modelsApi, type Problem } from "@/lib/modelInventory";

/** The card beside the record. */
export function ForUsers({ d, onSaved }: TabProps) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [sent, setSent] = useState(false), [err, setErr] = useState<string | null>(null);
  const print = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadStaffPage(d.model.id); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mi-card" aria-labelledby="mi-users-h">
      <h2 id="mi-users-h" className="mi-h2">For the people who use it</h2>
      <p className="mi-soft" style={{ marginTop: 6 }}>One page to print: what it is for, what to tell a customer, and what to do when it is down.</p>
      <div className="mi-buttons"><button type="button" className="sp-btn" disabled={busy} onClick={print}>{busy ? "Making the page…" : "Download the page"}</button>{!open && <button type="button" className="sp-btn" onClick={() => { setSent(false); setOpen(true); }}>Report a problem</button>}</div>
      {sent && <p className="mi-text" role="status" style={{ marginTop: 10 }}>Written down. It waits for {d.model.owner && d.model.owner !== "Not public" ? d.model.owner : "the owner of the model"} under Incidents. Halvor sends no message, so tell them too if it is urgent.</p>}
      {open && <QuickForm submit="Report it" busyText="Writing it down…" start={{ seen_on: d.today }} onCancel={() => setOpen(false)} onSubmit={async (b) => { onSaved(await modelsApi.reportProblem(d.model.id, b)); setOpen(false); setSent(true); }} fields={[
        { key: "what", label: "What looks wrong", type: "long", required: true, wide: true }, { key: "example", label: "An example", wide: true, hint: "Such as a case number. No names or phone numbers of customers." },
        { key: "seen_on", label: "You saw it on", type: "date", required: true, max: d.today }, { key: "reported_by", label: "Your name", required: true }]} />}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

/** What users reported, on the Incidents tab: the ones without an answer first. */
export function Problems({ d, onSaved }: TabProps) {
  const [all, setAll] = useState(false), list = d.problems || [], open = list.filter((p) => !p.outcome);
  if (!list.length) return null;
  return (
    <section className="mi-card" aria-labelledby="mi-prob-h">
      <h2 id="mi-prob-h" className="mi-h2">{open.length ? `${open.length} reported by users, without an answer` : "Every report from users has an answer"}</h2>
      <ul className="mi-hist">{(all ? list : open).map((p) => <One key={p.id} p={p} d={d} onSaved={onSaved} />)}</ul>
      {list.length > open.length && <button type="button" className="sp-link" onClick={() => setAll(!all)}>{all ? "Hide the answered ones" : `Show ${list.length - open.length} with an answer`}</button>}
    </section>
  );
}

function One({ p, d, onSaved }: TabProps & { p: Problem }) {
  const [act, setAct] = useState<"Incident" | "No incident" | null>(null);
  return (
    <li>
      <p className="mi-text" style={{ whiteSpace: "pre-wrap" }}>{p.what}</p>
      <p className="mi-soft">Seen on {day(p.seen_on)} by {p.reported_by}{p.account_email ? ` (${p.account_email})` : ""}{p.example ? `. Example: ${p.example}` : ""}</p>
      {p.outcome && <p className="mi-text">{p.outcome === "Incident" ? "Taken up as an incident" : "Not an incident"}, says {p.answered_by}: {p.answer}</p>}
      {!p.outcome && !act && can(d.access, "Editor") && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setAct("Incident")}>It is an incident</button><button type="button" className="sp-btn" onClick={() => setAct("No incident")}>It is not</button></div>}
      {act && <QuickForm key={act} submit={act === "Incident" ? "Record the incident" : "Save the answer"} onCancel={() => setAct(null)} onSubmit={async (b) => { onSaved(await modelsApi.answerProblem(p.id, { ...b, outcome: act })); setAct(null); }} fields={[
        { key: "answer", label: act === "Incident" ? "What you know so far" : "Why it is not an incident", type: "long", required: true, wide: true },
        ...(act === "Incident" ? [{ key: "kind", label: "What kind it was", type: "choice" as const, options: d.lists.incidents, required: true }, { key: "severity", label: "Severity", type: "choice" as const, options: d.lists.severity, required: true }] : []),
        { key: "answered_by", label: "Your name", required: true }]} />}
    </li>
  );
}
