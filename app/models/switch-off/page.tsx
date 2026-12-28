"use client";

// The switch-off plan: every live model with who may stop it, the steps, what
// takes over and whether anyone has tried. The lender's own team turns a model
// off. Halvor keeps the plan and the proof.

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DownloadButton, ErrorLine, LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { can, day, modelsApi, stamp, useOverview, type SwitchPlanRow } from "@/lib/modelInventory";

const WORD: Record<string, string> = { Pass: "Passed", Partly: "Partly passed", Fail: "Not passed" };

export default function SwitchPlanPage() {
  const q = useQuery({ queryKey: ["model-inventory", "switch-plan"], queryFn: modelsApi.switchPlan, retry: 1 });
  const access = useOverview().data?.access;
  const [open, setOpen] = useState<Set<string>>(new Set()), [err, setErr] = useState<string | null>(null);
  const d = q.data, all = !!d && open.size === d.rows.length;
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const stat = (n: number, label: string) => <div className="mi-stat"><b>{n}<small> of {d!.counts.live}</small></b><span>{label}</span></div>;
  return (
    <ModelsShell title="Switch-off plan" actions={d && d.rows.length > 0 && <DownloadButton what="plan" onError={setErr}>Download the plan (PDF)</DownloadButton>} note="For every live model: who may stop it, the steps, what takes over, and whether anyone has tried. Your team turns the model off. Halvor keeps the plan and the proof.">
      <ErrorLine>{err}</ErrorLine>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && !d.rows.length && <p className="mi-text">No model is live yet. The plan fills in from <Link href="/models" className="sp-link">the inventory</Link>.</p>}
      {d && d.rows.length > 0 && (
        <>
          <div className="mi-stats">
            {stat(d.counts.named, "Name who may switch it off")}
            {stat(d.counts.takes_over, "Say what takes over")}
            {stat(d.counts.steps, "Have the steps written down")}
            {stat(d.counts.passed, "Passed a test that is in date")}
          </div>
          <div className="mi-row" style={{ marginBottom: -8 }}>
            <span className="mi-soft">The highest risk comes first.</span>
            <button type="button" className="sp-link" onClick={() => setOpen(all ? new Set() : new Set(d.rows.map((r) => r.id)))}>{all ? "Hide all steps" : "Show all steps"}</button>
          </div>
          <div className="mi-table">
            <div className="mi-tr mi-swp mi-th" aria-hidden="true"><span>Model</span><span>Who may stop it</span><span>What takes over</span><span>Target</span><span>Last test</span><span /></div>
            {d.rows.map((r) => <Row key={r.id} r={r} open={open.has(r.id)} editor={!!access && can(access, "Editor")} onToggle={() => toggle(r.id)} />)}
          </div>
          <p className="mi-soft">Paragraphs 41, 50(ii) and 56(ii) of the RBI guidance ask what takes over, whether switching off was tested, and for a way to stop each AI model. They give no number of minutes or months, so the targets are yours.</p>
        </>
      )}
    </ModelsShell>
  );
}

function Row({ r, open, editor, onToggle }: { r: SwitchPlanRow; open: boolean; editor: boolean; onToggle: () => void }) {
  const t = r.test, none = (text: string) => <span className="mi-bad">{text}</span>;
  return (
    <article aria-label={r.name} className="mi-swp-item">
      <div className="mi-tr mi-swp">
        <span className="min-w-0"><Link href={`/models/${r.id}?tab=switch`} className="mi-name">{r.name}</Link><span className="mi-soft flex items-center gap-2" style={{ marginTop: 5 }}>{r.model_ref} <TierTag tier={r.tier} /></span>{r.off && <span className="mi-bad" style={{ display: "block" }}>Switched off</span>}</span>
        <span data-k="Who may stop it">{r.who || none("Nobody named")}{r.stand_in ? <span className="mi-soft" style={{ display: "block" }}>or {r.stand_in}</span> : r.who && <span className="mi-bad" style={{ display: "block" }}>No stand-in named</span>}</span>
        <span data-k="What takes over">{r.takes_over || none("Not written down")}{r.run_by && <span className="mi-soft" style={{ display: "block" }}>Run by {r.run_by}</span>}</span>
        <span data-k="Target">{r.target_minutes ? `${r.target_minutes} min` : <span className="mi-soft">None</span>}</span>
        <span data-k="Last test">{t ? <><span className={`mi-check ${t.result === "Pass" ? "is-good" : "is-bad"}`}>{WORD[t.result]}</span><span className="mi-soft" style={{ display: "block" }}>{day(t.on)}{t.minutes !== null && `, ${t.minutes} min`}</span>{r.late && none("The next one is overdue")}</> : none("Never tried")}</span>
        <button type="button" className="sp-link" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} the steps for ${r.name}`} onClick={onToggle}>{open ? "Hide" : "Steps"}</button>
      </div>
      {open && (
        <div className="mi-swp-steps">
          {r.steps.length ? (
            <>
              <ol>{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              {r.reach && <p className="mi-soft">To reach them: {r.reach}</p>}
              {r.back_on && <p className="mi-soft">To start it again: {r.back_on}</p>}
              {r.written && <p className="mi-soft">Written down by {r.written.by} on {stamp(r.written.at)}</p>}
            </>
          ) : <p className="mi-text">The steps are not written down. {editor && <Link href={`/models/${r.id}?tab=switch`} className="sp-link">Write them down</Link>}</p>}
        </div>
      )}
    </article>
  );
}
