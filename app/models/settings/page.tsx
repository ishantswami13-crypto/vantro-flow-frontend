"use client";

// The lender's own numbers: weights, cut-offs, months and limits. The RBI
// guidance gives none of these, and the page says so.

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PolicyCard } from "@/components/models/policy";
import { DemoButton } from "@/components/models/demo";
import { Backups } from "@/components/models/backups";
import { ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { QuickForm } from "@/components/models/forms";
import { OFFLINE } from "@/lib/offline";
import { can, modelsApi, stamp, useOverview, type AiState, type Settings, type Tier } from "@/lib/modelInventory";

const TIERS: Tier[] = ["High", "Medium", "Low"];
// Shares are typed as whole or decimal percents and stored as fractions.
const toPct = (v: number) => Math.round(v * 1000) / 10;
const fromPct = (v: number) => Math.round(v * 10) / 1000;

export default function ModelSettingsPage() {
  const q = useOverview();
  const qc = useQueryClient();
  // What the page showed when it was opened, so that nobody writes over what a colleague saved since.
  const [s, setS] = useState<Settings | null>(null), [seen, setSeen] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null), [words, setWords] = useState(false);
  useEffect(() => { if (q.data && !s) { setS(structuredClone(q.data.settings)); setSeen(q.data.settings); } }, [q.data, s]);
  const edit = (f: (x: Settings) => void) => { const x = structuredClone(s!); f(x); setS(x); setMsg(null); };
  const admin = can(q.data?.access, "Admin");
  const sum = s ? Math.round((s.weights.Materiality + s.weights.Complexity + s.weights.Other) * 1000) / 10 : 100;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setMsg(null);
    try {
      const saved = await modelsApi.saveSettings(s!, why?.trim() || undefined, seen || undefined);
      setSeen(saved.settings); setWhy(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["model-inventory"] }), qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] })]);
      setMsg("Saved. Every tier and due date now follows these.");
    } catch (x) {
      // Asking for less than before needs a reason, and only the server knows what was there.
      if ((x as { code?: string }).code === "NEEDS_REASON") setWhy((w) => w ?? "");
      setErr((x as Error).message);
    } finally { setBusy(false); }
  };
  const num = (label: string, value: number, put: (n: number) => void, max = 100, step = 1) => (
    <input type="number" min={0} max={max} step={step} aria-label={label} value={Number.isNaN(value) ? "" : value} onChange={(e) => put(e.target.value === "" ? NaN : Number(e.target.value))} required />
  );

  return (
    <ModelsShell title="Settings" note="Take these numbers from your Board-approved model risk policy. The RBI guidance does not give any. The ones you see first are Fortheon's starting points.">
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {q.data && <PolicyCard access={q.data.access} />}
      {q.data && !q.data.settings_saved && <p className="mi-text" style={{ maxWidth: 820 }}><b style={{ fontWeight: 500 }}>Nobody has confirmed these numbers yet.</b> They are Halvor&rsquo;s starting values, and your Board report says so. Change what your policy sets differently, then save, even if you change nothing.</p>}
      {s && (
        <form onSubmit={save} className="flex flex-col" style={{ gap: 20, maxWidth: 820 }}>
          <section className="mi-card">
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>How the score is weighted</h2>
            <div className="mi-set is-one">
              {(["Materiality", "Complexity", "Other"] as const).map((g) => [<span key={g}>{g === "Other" ? "Other factors" : g}, %</span>, <span key={`${g}i`}>{num(`${g} weight, percent`, toPct(s.weights[g]), (n) => edit((x) => { x.weights[g] = fromPct(n); }), 100, 0.1)}</span>])}
            </div>
            {sum !== 100 && <p className="mi-error" style={{ marginTop: 10 }}>These add up to {Number.isNaN(sum) ? "nothing yet" : `${sum}%`}. They must add up to 100%.</p>}
          </section>
          <section className="mi-card">
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>Where the tiers start, on a score of 0 to 100</h2>
            <div className="mi-set is-one">
              <span>High from</span>{num("High from", s.cutoffs.High, (n) => edit((x) => { x.cutoffs.High = n; }))}
              <span>Medium from</span>{num("Medium from", s.cutoffs.Medium, (n) => edit((x) => { x.cutoffs.Medium = n; }))}
              <span>Always High when it decides and can seriously harm a customer</span><YesNo label="Always High when it decides and can seriously harm a customer" v={s.alwaysHigh.decidesAndHarms} set={(b) => edit((x) => { x.alwaysHigh.decidesAndHarms = b; })} />
              <span>Always High when it moves big money for a regulated duty</span><YesNo label="Always High when it moves big money for a regulated duty" v={s.alwaysHigh.bigMoneyRegulated} set={(b) => edit((x) => { x.alwaysHigh.bigMoneyRegulated = b; })} />
            </div>
          </section>
          <section className="mi-card">
            <div className="mi-row"><h2 className="mi-h2">What the points mean in your company</h2><button type="button" className="sp-btn" aria-expanded={words} onClick={() => setWords(!words)}>{words ? "Hide" : Object.keys(s.meanings || {}).length ? "Change" : "Write it down"}</button></div>
            <p className="mi-text" style={{ marginTop: 10 }}>{Object.keys(s.meanings || {}).length ? `Written down for ${Object.keys(s.meanings!).length} of ${q.data!.lists.factors.length} questions.` : "Optional. One person's 3 is another's 2, so say what each point means here, such as an amount in rupees. It shows next to the question and in the reports."}</p>
            {words && <div className="mi-form" style={{ marginTop: 14 }}>{q.data!.lists.factors.map((f) => <Labelled key={f.name} label={f.name} wide hint={f.levels.map((l, i) => `${i + 1}: ${l}`).join(". ")}>{(id) => <textarea id={id} rows={2} maxLength={400} value={s.meanings?.[f.name] || ""} onChange={(e) => edit((x) => { const m = { ...x.meanings, [f.name]: e.target.value }; if (!e.target.value) delete m[f.name]; x.meanings = m; })} />}</Labelled>)}</div>}
          </section>
          <section className="mi-card">
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>How often to check, in months</h2>
            <div className="mi-set is-three">
              <span className="mi-soft">Risk tier</span><span className="mi-soft">Validate again</span><span className="mi-soft">Test switch-off</span><span className="mi-soft">Check results</span>
              {TIERS.map((t) => [<span key={t}>{t}</span>, <span key={`${t}v`}>{num(`${t}: validate again after months`, s.months[t].validate, (n) => edit((x) => { x.months[t].validate = n; }), 120)}</span>, <span key={`${t}s`}>{num(`${t}: test switch-off after months`, s.months[t].switchOff, (n) => edit((x) => { x.months[t].switchOff = n; }), 120)}</span>, <span key={`${t}c`}>{num(`${t}: check results after months`, s.months[t].check, (n) => edit((x) => { x.months[t].check = n; }), 120)}</span>])}
            </div>
            <p className="mi-soft" style={{ marginTop: 12 }}>The tier itself is reviewed every 12 months. Paragraph 17 asks for at least once a year.</p>
          </section>
          <section className="mi-card">
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>Limits for the whole company, as a share of live models</h2>
            <div className="mi-set is-one">
              <span>With validation missing or overdue, %</span>{num("Missing or overdue validation limit, percent", toPct(s.limits.overdueValidation), (n) => edit((x) => { x.limits.overdueValidation = fromPct(n); }), 100, 0.1)}
              <span>Running with an exception, %</span>{num("Exceptions limit, percent", toPct(s.limits.exceptions), (n) => edit((x) => { x.limits.exceptions = fromPct(n); }), 100, 0.1)}
              <span>Relying on one vendor, %</span>{num("One vendor limit, percent", toPct(s.limits.oneVendor), (n) => edit((x) => { x.limits.oneVendor = fromPct(n); }), 100, 0.1)}
              <span>Outside their performance limits, %</span>{num("Outside performance limits, percent", toPct(s.limits.outside), (n) => edit((x) => { x.limits.outside = fromPct(n); }), 100, 0.1)}
              <span>With a serious or repeated incident in 12 months, %</span>{num("Incidents limit, percent", toPct(s.limits.incidents), (n) => edit((x) => { x.limits.incidents = fromPct(n); }), 100, 0.1)}
            </div>
          </section>
          {why !== null && <section className="mi-card"><Labelled label="Why it is changed" required hint="This is printed in the Board report with your sign-in.">{(id) => <textarea id={id} rows={2} maxLength={1000} value={why} onChange={(e) => setWhy(e.target.value)} autoFocus />}</Labelled></section>}
          <div className="mi-buttons" style={{ marginTop: 0 }}>
            <button type="submit" className="sp-go" disabled={busy || (why !== null && !why.trim()) || sum !== 100 || !admin}>{busy ? "Saving…" : "Save settings"}</button>
            <button type="button" className="sp-btn" onClick={() => { setS({ ...structuredClone(q.data!.defaults), ...(s.meanings && { meanings: s.meanings }) }); setMsg("Starting points filled in. Save to use them."); }}>Use the starting points</button>
            <span role="status" className="mi-soft">{msg}</span><ErrorLine>{err}</ErrorLine>
            {!admin && <span className="mi-soft">Only an Admin can change these.</span>}
          </div>
          <p className="mi-soft">A change here can move a model to another tier. Any tier that moves needs approving again.</p>
        </form>
      )}
      {q.data && <Backups access={q.data.access} />}
      {q.data && !q.data.demo && (
        <section className="mi-card" style={{ maxWidth: 820 }} aria-labelledby="mi-demo-h">
          <div className="mi-row"><h2 id="mi-demo-h" className="mi-h2">Demo lender</h2><DemoButton /></div>
          <p className="mi-text" style={{ marginTop: 10 }}>A made-up lender with a short tour, to show Halvor to someone. Your own inventory is kept apart and comes back when you leave the demo.</p>
        </section>
      )}
      {/* The offline build ships without a model and takes no address for one. */}
      {q.data && !OFFLINE && <AiSwitch ai={q.data.ai} admin={admin} onSaved={() => qc.invalidateQueries({ queryKey: ["model-inventory"] })} />}
    </ModelsShell>
  );
}

/** The lender's own off switch for the AI helper. It starts off. */
function AiSwitch({ ai, admin, onSaved }: { ai: AiState; admin: boolean; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mi-card" aria-labelledby="mi-ai-h" style={{ maxWidth: 820 }}>
      <div className="mi-row"><h2 id="mi-ai-h" className="mi-h2">Halvor&rsquo;s AI helper: {ai.on ? "on" : "off"}</h2>{ai.available && admin && !open && <button type="button" className="sp-btn" onClick={() => setOpen(true)}>{ai.on ? "Turn it off" : "Turn it on"}</button>}</div>
      <p className="mi-text" style={{ marginTop: 10 }}>{ai.available ? `${ai.model}, running on your own computers, can draft sections of validation reports and read model documents to suggest values for the record. A person accepts or turns down everything. It is on your model list too, under HALVOR-AI.` : "Not set up on this server. It needs an open model running on your own computers. Your administrator can add its address."}</p>
      {ai.last && <p className="mi-soft" style={{ marginTop: 6 }}>Turned {ai.last.is_on ? "on" : "off"} by {ai.last.decided_by} on {stamp(ai.last.created_at)}. Why: {ai.last.reason}</p>}
      {open && <QuickForm submit={ai.on ? "Turn it off" : "Turn it on"} onCancel={() => setOpen(false)} fields={[{ key: "decided_by", label: "Who is deciding", required: true }, { key: "reason", label: "Why", type: "long", required: true }]}
        onSubmit={async (b) => { await modelsApi.switchAi({ on: !ai.on, decided_by: b.decided_by, reason: b.reason }); setOpen(false); onSaved(); }} />}
    </section>
  );
}

function YesNo({ label, v, set }: { label: string; v: boolean; set: (b: boolean) => void }) {
  return <select aria-label={label} value={v ? "Yes" : "No"} onChange={(e) => set(e.target.value === "Yes")}><option>Yes</option><option>No</option></select>;
}
