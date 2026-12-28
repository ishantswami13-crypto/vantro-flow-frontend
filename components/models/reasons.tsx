"use client";

// The reasons a customer is given for a refusal: how they are found, the list
// with the exact words, who can explain one case, and a small tool that puts a
// customer's codes into a letter. The words are the lender's own. No AI.

import { useState } from "react";
import { QuickForm, type QuickField } from "@/components/models/forms";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { ProofFiles } from "@/components/models/proof";
import { can, count, day, modelsApi, stamp, type Changed, type Detail } from "@/lib/modelInventory";

const FIELDS: QuickField[] = [
  { key: "method", label: "How the main reasons are found", type: "long", required: true, wide: true, hint: "For example, the three factors that lowered this customer's score the most." },
  { key: "codes", label: "The list of reasons", type: "long", required: true, wide: true, rows: 8, length: 12000, hint: "One on each line, 3 to 40, with the exact words the customer sees. For example, R01: Your income is too low for this loan amount." },
  { key: "who", label: "Who can explain a single case" },
  { key: "kept", label: "How long the reasons are kept" },
  { key: "officer", label: "Grievance officer, and how to reach them", hint: "Printed in the refusal letter, so give the office's phone or email." },
  { key: "reply_days", label: "Days to answer a complaint", length: 3, hint: "Your own number, such as 30." },
  { key: "checked_on", label: "Last checked against real cases", type: "date" },
];

export function Reasons({ d, onSaved }: { d: Detail; onSaved: (r: Changed) => void }) {
  const [edit, setEdit] = useState(false);
  const m = d.model, c = m.claims.reasons, v = c?.detail || {}, codes = (v.codes || "").split("\n").filter(Boolean).map((l) => { const at = l.indexOf(": "); return [l.slice(0, at), l.slice(at + 2)]; });
  const show = (label: string, t: string | null | undefined, wide = false) => <div className={wide ? "is-wide" : undefined}><dt>{label}</dt><dd className={t ? undefined : "is-missing"}>{t || "Missing"}</dd></div>;
  return (
    <section className="mi-card" aria-labelledby="mi-why-h">
      <div className="mi-row"><h2 id="mi-why-h" className="mi-h2">Reasons for a refusal</h2>{!edit && can(d.access, "Editor") && <button type="button" className={c ? "sp-btn" : "sp-go"} onClick={() => setEdit(true)}>{c ? "Change" : "Write down the reasons"}</button>}</div>
      {!c && !edit && <p className="mi-text" style={{ marginTop: 8 }}>Its scores say that it can refuse or harm a customer. The RBI asks for results that can be explained (paragraph 49), and a customer should hear the main reasons in plain words. Nothing is written down yet.</p>}
      {c && !edit && <>
        {c.model_version && m.version && c.model_version !== m.version && <p className="mi-text mi-bad" style={{ marginTop: 10 }}>Written for version {c.model_version}. Version {m.version} is in use now, so the letter waits until someone checks the list and saves it again.</p>}
        <dl className="mi-dl" style={{ marginTop: 14 }}>
          {show("How the main reasons are found", v.method, true)}
          <div className="is-wide"><dt>{count(codes.length, "reason")}, in the words a customer sees</dt><dd><ul className="mi-points" style={{ marginTop: 6 }}>{codes.map(([code, words]) => <li key={code}><span className="mi-para">{code}</span><div>{words}</div></li>)}</ul></dd></div>
          {show("Who can explain a single case", v.who)}
          {show("How long the reasons are kept", v.kept)}
          {show("Grievance officer", v.officer)}
          {show("Days to answer a complaint", v.reply_days)}
          {show("Last checked against real cases", day(v.checked_on))}
        </dl>
        <p className="mi-soft" style={{ marginTop: 12 }}>Written down by {c.said_by} on {stamp(c.created_at)}{c.account_email && `, signed in as ${c.account_email}`}</p>
        {can(d.access, "Editor") && <Letter id={m.id} first={codes[0]?.[0] || ""} />}
      </>}
      {edit && <QuickForm submit="Save the reasons" onCancel={() => setEdit(false)} start={Object.fromEntries(FIELDS.map((f) => [f.key, f.key === "checked_on" && c?.model_version && c.model_version !== m.version ? "" : v[f.key] || ""]))}
        onSubmit={async (b) => { onSaved(await modelsApi.saveClaim(m.id, { ...b, claim: "reasons" })); setEdit(false); }}
        fields={[...FIELDS.map((f) => (f.type === "date" ? { ...f, max: d.today } : f)), { key: "said_by", label: "Your name", required: true }]} />}
      <ProofFiles d={d} about="reasons" onSaved={onSaved} />
    </section>
  );
}

/** Nothing here is saved, so leaving the page asks nothing. */
function Letter({ id, first }: { id: string; first: string }) {
  const [codes, setCodes] = useState(""), [text, setText] = useState(""), [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const make = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setCopied(null);
    try { setText((await modelsApi.refusalWords(id, codes)).text); } catch (x) { setText(""); setErr((x as Error).message); } finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied("yes"); setTimeout(() => setCopied(null), 3000); } catch { setCopied("no"); } };
  return (
    <form data-not-typed onSubmit={make} className="mi-decide">
      <h3 className="mi-h3">Words for a refusal letter</h3>
      <Labelled label="The customer's reason codes" hint={`The main reasons first, such as ${first}. Halvor puts your own words into a letter. It keeps no copy and sends nothing.`}>{(x) => <input id={x} value={codes} maxLength={500} onChange={(e) => setCodes(e.target.value)} />}</Labelled>
      <div className="mi-buttons" style={{ marginTop: 12 }}><button type="submit" className="sp-btn" disabled={busy || !codes.trim()}>{busy ? "Writing…" : "Show the letter"}</button><ErrorLine>{err}</ErrorLine></div>
      {text && <div className="mi-behind" role="region" aria-label="The letter">
        <p className="mi-text" style={{ whiteSpace: "pre-line" }}>{text}</p>
        <div className="mi-buttons" style={{ marginTop: 14 }}><button type="button" className="sp-go" onClick={copy}>Copy the letter</button><span className="mi-soft" role="status">{copied === "yes" ? "Copied. Fill in the parts in brackets." : copied === "no" ? "Copying is blocked here. Select the text and copy it." : ""}</span></div>
      </div>}
    </form>
  );
}
