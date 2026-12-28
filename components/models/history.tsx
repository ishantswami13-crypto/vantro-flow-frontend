"use client";

// Everything that has happened to one model, newest first, with the value
// before and after each change. The server only ever adds lines.

import { useState } from "react";
import { checkWord, FAIR_WORD, OVERRIDE_WORD, SECOND_WORD, count, day, stamp, type CheckState, type ClaimKey, type Detail, type Factor } from "@/lib/modelInventory";
import { DEEP_WORD, type DeepState } from "@/lib/deepTests";

const FINDING_LABEL: Record<string, string> = { title: "Finding", severity: "Severity", detail: "Details", owner: "Owner", due_on: "Due" };
const CLAIM_WORD: Record<ClaimKey, string> = { contract: "the clauses of the vendor contract", notice: "what customers are told", built_on: "what it is built on", data_place: "where customer data goes", exit_plan: "how to leave the vendor", training: "who was trained on it", document: "the finished model document", approved_file: "the approved file", fallback: "what takes over when it is off", agent: "what this agent may do", reasons: "the reasons for a refusal", switch_off: "how to switch it off", stress: "a test with wrong, extreme or hostile input", explain: "how far its results can be explained", retired: "that it is out of use for good" };
const CHANGE_STEP: Record<string, string> = { Asked: "asked for", Approved: "approved", Refused: "refused", Made: "made", Dropped: "dropped" };
const HANDED: Record<string, string> = { findings: "the finding", changes: "the change", incidents: "the incident", drills: "the drill on" };
type Change = { label: string; from: string; to: string };
type Line = { at: string; who: string | null; text: string; extra?: string; changes?: Change[] };
type EventDetail = {
  changes?: Record<string, [unknown, unknown]>; now?: { score?: number; tier?: string; url?: string; fallback_url?: string | null } | null; was?: { score?: number; tier?: string; url?: string } | null;
  did?: string; points?: [string, number | null, number][]; by?: string; result?: string; tested_on?: string; file?: string; new_key?: boolean;
  on?: string; to?: string; finished_on?: string; outcome?: string; findings?: number; runs?: unknown[]; title?: string; severity?: string; source?: string; why?: string; fields?: Record<string, [unknown, unknown]>; softer?: boolean; reworded?: boolean; gini?: number | null;
  said?: string; told?: string; controls?: string | null; committee?: string | null; committee_on?: string | null; same_person?: string[];
  from?: string; handed?: { kind: string; title: string; to: string }[];
  together?: number; version?: string; approved_by?: string; test?: string; gap_key?: string; claim?: string; suggested?: string; chosen?: string; ends_on?: string | null; open?: string[];
  step?: string; size?: string; what?: string; label?: string; state?: string; attribute?: string; other?: string; accepted?: boolean; made_by?: string; found?: number; section?: string; model?: string; from_draft?: boolean; as?: string;
};

function lines(d: Detail): Line[] {
  const field = (k: string) => d.lists.fields.find((f) => f.key === k);
  const show = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "not set" : field(k)?.type === "date" || k === "scored_on" ? day(String(v)) : String(v));
  // The eleven points, by name, when a file brought new ones.
  const points = (factors: Factor[], [a, z]: [unknown, unknown]) => factors.map((f, i) => ({ label: f.name, from: show("", (a as number[] | null)?.[i]), to: show("", (z as number[] | null)?.[i]) })).filter((c) => c.from !== c.to);
  const OTHER: Record<string, string> = { claimed_tier: "Tier in your own list", scored_by: "Scored by", scored_on: "Scored on", score_note: "Why these scores" };
  const changes = (c: EventDetail["changes"]): Change[] => Object.entries(c || {}).flatMap(([k, v]) => (k === "scores" ? points(d.lists.factors, v) : [{ label: field(k)?.label || OTHER[k] || k, from: show(k, v[0]), to: show(k, v[1]) }]));

  const decisions: Line[] = d.decisions.map((t) => ({
    at: t.created_at, who: t.account_email, extra: `Why: ${t.reason}`,
    text: t.action === "Changed" ? `${t.decided_by} changed the tier to ${t.tier_after}. The score gave ${t.calc_tier}.` : `${t.decided_by} approved ${t.tier_after}${t.action === "Imported" ? ` on ${day(t.decided_on)}, as recorded in the workbook` : ""}.`,
  }));
  const switches: Line[] = d.switches.map((s) => ({
    at: s.created_at, who: s.account_email, extra: s.action === "confirmed" ? s.reason : `Why: ${s.reason}`,
    text: s.action === "off" ? `${s.decided_by} switched it off${s.drill ? " for a drill" : ""}.` : s.action === "on" ? `${s.decided_by} switched it on again.` : `${s.decided_by} confirmed that it had stopped, that nothing still called it and that the fallback was working.`,
  }));
  const events: Line[] = d.events.map((e) => {
    const x = e.detail as EventDetail;
    const at = { at: e.created_at, who: e.account_email };
    switch (e.kind) {
      case "handed_over": return { ...at, text: `${x.by} handed over what ${x.from} held here${x.handed?.length ? `: ${x.handed.map((h) => `${HANDED[h.kind] || h.kind} "${h.title}" to ${h.to}`).join("; ")}` : ""}.`, extra: `Why: ${x.why}`, changes: changes(x.changes) };
      case "added": return { ...at, text: "Added to the inventory." };
      case "scored": return { ...at, text: `${x.by} scored it ${x.now?.score}, which gives ${x.now?.tier}.${x.was ? ` It was ${x.was.score}, ${x.was.tier}.` : ""}`, changes: x.was ? x.points?.map(([label, a, z]) => ({ label, from: String(a), to: String(z) })) : undefined };
      case "switch_test": return { ...at, text: `Switch-off test recorded: ${x.result}, ${day(x.tested_on)}.` };
      case "imported": return { ...at, text: x.changes ? `Updated from ${x.file}.` : `Imported from ${x.file}.`, changes: changes(x.changes) };
      case "gateway": return { ...at, text: !x.now ? "Its calls no longer go through Halvor." : !x.was ? `Its calls now go through Halvor, to ${x.now.url}.` : x.was.url !== x.now.url ? `Its calls now go to ${x.now.url}. They went to ${x.was.url}.` : x.new_key ? "A new key was made for its callers. The old one stopped working." : "Its fallback address changed.", extra: x.now?.fallback_url ? `Fallback: ${x.now.fallback_url}` : undefined };
      case "validated": return { ...at, text: `${x.by} finished a validation on ${day(x.on)}: ${x.outcome}${x.findings ? `, with ${count(x.findings, "finding")}` : ""}${x.runs?.length ? `${x.findings ? " and" : ", with"} ${count(x.runs.length, "test run")}` : ""}.`, changes: changes(x.changes) };
      case "reported": return { ...at, text: `The validation of ${day(x.finished_on)} was reported to ${x.to} on ${day(x.on)}.` };
      case "finding": return { ...at, text: `${x.by} raised a finding, ${x.severity}: ${x.title}`, extra: `From: ${x.source}` };
      case "finding_edited": return { ...at, text: x.softer ? `${x.by} made a finding less serious, or gave it more time: ${x.title}` : x.reworded ? `${x.by} changed the words of a High finding: ${x.title}` : `Finding edited: ${x.title}`, extra: x.why ? `Why: ${x.why}` : undefined, changes: Object.entries(x.fields || {}).map(([k, [a, z]]) => ({ label: FINDING_LABEL[k] || k, from: k === "due_on" ? day(a as string) || "not set" : show("", a), to: k === "due_on" ? day(z as string) || "not set" : show("", z) })) };
      case "finding_status": return { ...at, text: `${x.by} ${String(x.now) === "Open" ? "opened a finding again" : String(x.now) === "Fixed" ? "closed a finding as fixed" : "accepted the risk of a finding"}: ${x.title}`, extra: `Why: ${x.why}` };
      case "change": return { ...at, text: `${x.by} ${CHANGE_STEP[x.step!] || x.step} a ${x.size === "Big" ? "big" : "small"} change: ${x.what}`, extra: x.why ? `Why: ${x.why}` : undefined, changes: changes(x.changes) };
      case "check": return { ...at, text: `${x.by} ran a performance check, "${x.label}": ${checkWord(x.state as CheckState, x.gini === undefined ? 0 : x.gini).toLowerCase()}.` };
      case "fairness": return { ...at, text: `${x.by} compared approvals by ${x.attribute?.toLowerCase()}, "${x.label}": ${FAIR_WORD[x.state as CheckState].toLowerCase()}.` };
      case "challenge": return { ...at, text: `${x.by} compared it with a second score, ${x.other}, "${x.label}": ${SECOND_WORD[x.state as CheckState].toLowerCase()}.` };
      case "scorecard": return { ...at, text: `Version ${x.version} of the approved points table was put in. Approved by ${x.approved_by}.` };
      case "deep_test": return { ...at, text: `${x.by} ran a deep test, "${x.test}", on ${x.label}: ${DEEP_WORD[x.state as DeepState].toLowerCase()}.` };
      case "deep_report": return { ...at, text: "The report of a deep test was downloaded." };
      case "exported": return { ...at, text: `A list was downloaded: ${x.what}.` };
      case "overrides": return { ...at, text: `${x.by} counted the decisions against it, "${x.label}": ${OVERRIDE_WORD[x.state as CheckState].toLowerCase()}.` };
      case "drill": return { ...at, text: x.did === "cancelled" ? "A switch-off drill was cancelled." : `${x.by} started a switch-off drill.` };
      case "incident": return { ...at, text: `${x.by} recorded an incident, ${x.severity}: ${x.title}` };
      case "incident_step": return { ...at, text: `${x.by} ${x.step === "Closed" ? "closed an incident" : x.step === "Stopped" ? "recorded that an incident had stopped" : x.step === "Money" ? "wrote down the loss of an incident" : x.step === "Answered" ? "wrote down the answer to a customer" : x.step === "Mistake" ? "marked an incident as entered by mistake" : x.step === "Escalated" ? `wrote down that ${x.told} was told of an incident` : "added an update to an incident"}: ${x.title}`, extra: x.step === "Closed" ? `Cause: ${x.why}` : x.why };
      case "proof": return { ...at, text: `${x.by} ${x.did === "added" ? "attached" : "took back"} a file: ${x.file}.`, extra: x.why ? `Why: ${x.why}` : undefined };
      case "claim": return { ...at, text: `${x.by} wrote down ${CLAIM_WORD[x.claim as ClaimKey]}.`, extra: x.said, changes: changes(x.changes) };
      case "kind_check": return { ...at, text: `${x.by} answered the questions on "is this a model?" and chose ${x.chosen}.${x.chosen === x.suggested ? "" : ` The answers pointed to ${x.suggested}.`}`, extra: x.why ? `Why: ${x.why}` : undefined, changes: changes(x.changes) };
      case "agent_card": return { ...at, text: "The page \"What this agent may do\" was downloaded." };
      case "validation_plan": return { ...at, text: "The validation plan was downloaded." };
      case "go_live": return { ...at, text: x.step === "Ended" ? "It is no longer live, so the approval ended." : x.step === "Committee" ? `${x.by} wrote down that ${x.committee} decided on ${day(x.committee_on)}, after the approval.` : `${x.by} ${x.step === "Asked" ? "asked to make it" : x.step === "Approved" ? "approved it to go" : "refused to let it go"} ${x.to?.toLowerCase()}${x.ends_on ? `, until ${day(x.ends_on)}` : ""}${(x.together || 1) > 1 ? `, in one step with ${count(x.together! - 1, "other model")}` : ""}.`, extra: [x.why && `Why: ${x.why}`, x.committee && `Decided by ${x.committee}${x.committee_on ? ` on ${day(x.committee_on)}` : ""}.`, x.controls && `Controls until then: ${x.controls}`, x.open?.length && `Still open that day: ${x.open.join("; ")}.`].filter(Boolean).join(" ") || undefined, changes: changes(x.changes) };
      case "document_read": return { ...at, text: `The local AI model ${x.model} read ${x.file} and suggested ${count(x.found || 0, "value")}.` };
      case "suggestion": return { ...at, text: x.accepted ? `${x.by} accepted a suggestion from ${x.file}.` : `${x.by} turned down a suggestion: ${field(x.what!)?.label || x.what}.`, changes: changes(x.changes) };
      case "report_section": return { ...at, text: `${x.by} ${x.from_draft ? "accepted an AI draft for" : "wrote"} a section of a validation report.` };
      case "ai_draft": return { ...at, text: `${x.by} asked the local AI model ${x.model} for a draft of a validation report section.` };
      case "committee_paper": return { ...at, text: "An approval paper was downloaded." };
      case "model_document": return { ...at, text: `The model document was downloaded, with ${count(x.found || 0, "part")} left to fill in.` };
      case "validation_report": return { ...at, text: `The validation report was downloaded${x.as === "Word" ? " as a Word file" : ""}.` };
      case "changed": return { ...at, text: x.same_person ? `The names ${x.same_person.join(", ")} were joined into one, because they are one person.` : (x.together || 1) > 1 ? `Changed, in one step for ${count(x.together!, "entry", "entries")}.` : "Changed.", changes: changes(x.changes) };
      case "problem": return { ...at, text: `${x.by} reported a problem: ${x.title}` };
      case "problem_answer": return { ...at, text: `${x.by} answered the reported problem "${x.title}": ${x.outcome === "Incident" ? "it is an incident" : "it is not an incident"}.`, extra: `Why: ${x.why}` };
      case "staff_page": return { ...at, text: "The page for the people who use it was downloaded." };
      default: return { ...at, text: "Changed.", changes: changes(x.changes) };
    }
  });
  return [...decisions, ...switches, ...events].sort((a, b) => b.at.localeCompare(a.at));
}

export function History({ d }: { d: Detail }) {
  const [all, setAll] = useState(false);
  const list = lines(d);
  return (
    <section className="mi-card" aria-labelledby="mi-hist-h">
      <h2 id="mi-hist-h" className="mi-h2">History</h2>
      <p className="mi-soft" style={{ marginTop: 6 }}>Lines are only ever added. Nobody can edit one in Halvor.</p>
      <ul className="mi-hist">
        {(all ? list : list.slice(0, 8)).map((l, i) => (
          <li key={i}>
            {l.text}
            {l.extra && <div className="mi-soft">{l.extra}</div>}
            {!!l.changes?.length && (
              <div className="mi-change">
                {l.changes.map((c) => <div key={c.label} style={{ display: "contents" }}><span>{c.label}</span><span><span className="sr-only">from </span><del>{c.from}</del> to <ins>{c.to}</ins></span></div>)}
              </div>
            )}
            <div className="mi-soft" style={{ marginTop: 4 }}>{stamp(l.at)}{l.who ? `, signed in as ${l.who}` : ""}</div>
          </li>
        ))}
      </ul>
      {list.length > 8 && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </section>
  );
}
