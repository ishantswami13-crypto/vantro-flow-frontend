"use client";

// What an AI agent may do: alone, with a person, and never; what it can reach;
// who allowed it and when that is looked at again. One card, and one page to print.

import { useState } from "react";
import { QuickForm, type QuickField } from "@/components/models/forms";
import { ErrorLine } from "@/components/models/ui";
import { ProofFiles } from "@/components/models/proof";
import { can, day, modelsApi, stamp, type Changed, type Detail } from "@/lib/modelInventory";

type Part = QuickField & { /** Missing here leaves the card incomplete. */ must?: boolean };
const PARTS: Part[] = [
  { key: "alone", label: "What it may do alone", type: "long", required: true, wide: true, must: true },
  { key: "person", label: "What needs a person first", type: "long", wide: true, must: true },
  { key: "never", label: "What it must never do", type: "long", wide: true, must: true },
  { key: "reach", label: "What it can reach", type: "long", wide: true, must: true, rows: 4, hint: "One system on each line, ending in read, write, or read and write. For example, Loan system: read. Give it the least that it needs." },
  { key: "limits", label: "Limits on money or volume", type: "long", wide: true, must: true, hint: "For example, 200 messages an hour, and no payment. If there is no limit, say so and why." },
  { key: "allowed_by", label: "Who allowed it", must: true },
  { key: "allowed_on", label: "Allowed on", type: "date" },
  { key: "log", label: "Where its actions are logged", type: "long", wide: true, must: true, hint: "The system or table that keeps a line for each action." },
  { key: "reviewed_on", label: "Its access was last reviewed on", type: "date" },
  { key: "reviewed_by", label: "Reviewed by" },
  { key: "review_result", label: "What the review found", type: "long", wide: true, hint: "For example, one right taken away, the rest still needed." },
  { key: "next_review", label: "Next review of its access", type: "date", must: true, hint: "Within a year." },
];

export function AgentLimits({ d, onSaved }: { d: Detail; onSaved: (r: Changed) => void }) {
  const [edit, setEdit] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const m = d.model, c = m.claims.agent, v = c?.detail || {}, late = !!v.next_review && v.next_review < d.today;
  const print = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr(null);
    try { await modelsApi.downloadAgentCard(m.id); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="mi-card" aria-labelledby="mi-agent-h">
      <div className="mi-row"><h2 id="mi-agent-h" className="mi-h2">What this agent may do</h2>{!edit && can(d.access, "Editor") && <button type="button" className={c ? "sp-btn" : "sp-go"} onClick={() => setEdit(true)}>{c ? "Change" : "Write down the limits"}</button>}</div>
      {!c && !edit && <p className="mi-text" style={{ marginTop: 8 }}>The RBI asks you to define what an AI agent may do, give it the least access, trace each action and review its access (paragraph 54(ii)). Nothing is written down yet.</p>}
      {c && !edit && <>
        <dl className="mi-dl" style={{ marginTop: 14 }}>{PARTS.map((p) => {
          const t = p.type === "date" ? day(v[p.key]) : v[p.key], bad = (!t && p.must) || (p.key === "next_review" && late);
          return <div key={p.key} className={p.wide ? "is-wide" : undefined}><dt>{p.label}</dt><dd className={bad ? "is-missing" : undefined}>{t ? `${t}${p.key === "next_review" && late ? ", overdue" : ""}` : p.must ? "Missing" : "Not written down"}</dd></div>;
        })}</dl>
        <p className="mi-soft" style={{ marginTop: 12 }}>Written down by {c.said_by} on {stamp(c.created_at)}{c.account_email && `, signed in as ${c.account_email}`}. Halvor does not control the agent, so its access must be set to match in each system.</p>
        {/* A link, so that a Viewer can print it too. */}
        {m.cards?.agent && <a href="#agent-card" className="sp-link" style={{ display: "inline-block", marginTop: 10 }} aria-disabled={busy} onClick={print}>{busy ? "Making the page…" : "Print it on one page, with places to sign (PDF)"}</a>}
        <ErrorLine>{err}</ErrorLine>
      </>}
      {edit && <QuickForm submit="Save the limits" onCancel={() => setEdit(false)} start={Object.fromEntries(PARTS.map((p) => [p.key, v[p.key] || ""]))}
        onSubmit={async (b) => { onSaved(await modelsApi.saveClaim(m.id, { ...b, claim: "agent" })); setEdit(false); }}
        fields={[...PARTS.map(({ must: _must, ...p }) => ({ ...p, ...((p.key === "allowed_on" || p.key === "reviewed_on") && { max: d.today }) })), { key: "said_by", label: "Your name", required: true }]} />}
      <ProofFiles d={d} about="agent" onSaved={onSaved} />
    </section>
  );
}
