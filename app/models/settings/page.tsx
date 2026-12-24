"use client";

// The lender's own numbers: weights, cut-offs, months and limits. The RBI
// guidance gives none of these, and the page says so.

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorLine, LoadProblem, ModelsShell } from "@/components/models/ui";
import { modelsApi, useOverview, type Settings, type Tier } from "@/lib/modelInventory";

const TIERS: Tier[] = ["High", "Medium", "Low"];
// Shares are typed as whole or decimal percents and stored as fractions.
const toPct = (v: number) => Math.round(v * 1000) / 10;
const fromPct = (v: number) => Math.round(v * 10) / 1000;

export default function ModelSettingsPage() {
  const q = useOverview();
  const qc = useQueryClient();
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (q.data && !s) setS(structuredClone(q.data.settings)); }, [q.data, s]);
  const edit = (f: (x: Settings) => void) => { const x = structuredClone(s!); f(x); setS(x); setMsg(null); };
  const sum = s ? Math.round((s.weights.Materiality + s.weights.Complexity + s.weights.Other) * 1000) / 10 : 100;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setMsg(null);
    try {
      await modelsApi.saveSettings(s!);
      await Promise.all([qc.invalidateQueries({ queryKey: ["model-inventory"] }), qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] })]);
      setMsg("Saved. Every tier and due date now follows these.");
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const num = (label: string, value: number, put: (n: number) => void, max = 100, step = 1) => (
    <input type="number" min={0} max={max} step={step} aria-label={label} value={Number.isNaN(value) ? "" : value} onChange={(e) => put(e.target.value === "" ? NaN : Number(e.target.value))} required />
  );

  return (
    <ModelsShell title="Settings" note="Take these numbers from your Board-approved model risk policy. The RBI guidance does not give any. The ones you see first are Fortheon's starting points.">
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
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
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>How often to check, in months</h2>
            <div className="mi-set">
              <span className="mi-soft">Risk tier</span><span className="mi-soft">Validate again</span><span className="mi-soft">Test switch-off</span>
              {TIERS.map((t) => [<span key={t}>{t}</span>, <span key={`${t}v`}>{num(`${t}: validate again after months`, s.months[t].validate, (n) => edit((x) => { x.months[t].validate = n; }), 120)}</span>, <span key={`${t}s`}>{num(`${t}: test switch-off after months`, s.months[t].switchOff, (n) => edit((x) => { x.months[t].switchOff = n; }), 120)}</span>])}
            </div>
            <p className="mi-soft" style={{ marginTop: 12 }}>The tier itself is reviewed every 12 months. Paragraph 17 asks for at least once a year.</p>
          </section>
          <section className="mi-card">
            <h2 className="mi-h2" style={{ marginBottom: 14 }}>Limits for the whole company, as a share of live models</h2>
            <div className="mi-set is-one">
              <span>With an overdue validation, %</span>{num("Overdue validation limit, percent", toPct(s.limits.overdueValidation), (n) => edit((x) => { x.limits.overdueValidation = fromPct(n); }), 100, 0.1)}
              <span>Running with an exception, %</span>{num("Exceptions limit, percent", toPct(s.limits.exceptions), (n) => edit((x) => { x.limits.exceptions = fromPct(n); }), 100, 0.1)}
              <span>Relying on one vendor, %</span>{num("One vendor limit, percent", toPct(s.limits.oneVendor), (n) => edit((x) => { x.limits.oneVendor = fromPct(n); }), 100, 0.1)}
            </div>
          </section>
          <div className="mi-buttons" style={{ marginTop: 0 }}>
            <button type="submit" className="sp-go" disabled={busy || sum !== 100}>{busy ? "Saving…" : "Save settings"}</button>
            <button type="button" className="sp-btn" onClick={() => { setS(structuredClone(q.data!.defaults)); setMsg("Starting points filled in. Save to use them."); }}>Use the starting points</button>
            <span role="status" className="mi-soft">{msg}</span><ErrorLine>{err}</ErrorLine>
          </div>
          <p className="mi-soft">A change here can move a model to another tier. Any tier that moves needs approving again.</p>
        </form>
      )}
    </ModelsShell>
  );
}

function YesNo({ label, v, set }: { label: string; v: boolean; set: (b: boolean) => void }) {
  return <select aria-label={label} value={v ? "Yes" : "No"} onChange={(e) => set(e.target.value === "Yes")}><option>Yes</option><option>No</option></select>;
}
