"use client";

// Type in your models and AI agents, and see which points of the RBI guidance
// each one's record does not answer yet. What one field answers is filled in
// here. The rest is a link to where it is done. The server works out the points.

import { useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, FieldInput, LoadProblem, ModelsShell } from "@/components/models/ui";
import { BehindPoint } from "@/components/models/proof";
import { can, count, modelsApi, useOverview, type FieldKey, type Point, type PointModel, type PointsView } from "@/lib/modelInventory";

const KEY = ["model-inventory-points"];

export default function PointsPage() {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.points, retry: 1 });
  const access = useOverview().data?.access;
  const [open, setOpen] = useState<string | null>(null);
  const d = q.data, editor = !access || can(access, "Editor");
  const points = d?.models.reduce((n, m) => n + m.points.length, 0) || 0, missing = d?.models.reduce((n, m) => n + m.missing, 0) || 0;
  return (
    <ModelsShell title="RBI check" note="Which points of the RBI's model risk guidance each model still has nothing on record for. Open a model, then click a point to see its proof.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          {editor && <AddModel types={d.types} onAdded={setOpen} />}
          {d.models.length > 0 && (
            <div className="mi-row" style={{ marginBottom: -8 }}>
              <span className="mi-soft" role="status">{count(d.models.length, "model")}, {missing} of {count(points, "point")} missing</span>
              <Link href="/models/gaps" className="sp-link">Points about the whole company</Link>
            </div>
          )}
          <div className="mi-table">
            {d.models.map((m) => <Row key={m.id} m={m} d={d} editor={editor} open={open === m.id} onToggle={() => setOpen(open === m.id ? null : m.id)} />)}
            {!d.models.length && <div className="mi-empty">Nothing on the list yet. Start with the model that decides who gets a loan.</div>}
          </div>
          <p className="mi-soft">Missing means that nothing is on record here. It does not mean that a rule was broken. The points are our summary of the <a href="https://www.rbi.org.in/scripts/bs_viewcontent.aspx?Id=5240" target="_blank" rel="noreferrer" className="sp-link">RBI guidance of 3 December 2026</a>.</p>
        </>
      )}
    </ModelsShell>
  );
}

function AddModel({ types, onAdded }: { types: string[]; onAdded: (id: string) => void }) {
  const qc = useQueryClient();
  const name = useRef<HTMLInputElement>(null);
  const [v, setV] = useState({ name: "", model_type: "", live: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const { id, ...view } = await modelsApi.addPointModel(v);
      qc.setQueryData<PointsView>(KEY, view);
      qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true });
      onAdded(id); setV({ ...v, name: "", model_type: "" }); name.current?.focus();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="mi-card" onSubmit={add}>
      <div className="mi-quick">
        <div className="mi-field"><label htmlFor="mi-p-name">Model or AI agent</label><input id="mi-p-name" ref={name} value={v.name} maxLength={200} placeholder="Repayment reminder agent" onChange={(e) => setV({ ...v, name: e.target.value })} /></div>
        <div className="mi-field"><label htmlFor="mi-p-type">Type</label><select id="mi-p-type" value={v.model_type} onChange={(e) => setV({ ...v, model_type: e.target.value })}><option value="">Not sure</option>{types.map((t) => <option key={t} value={t}>{t === "Agentic AI" ? "AI agent" : t}</option>)}</select></div>
        <div className="mi-field"><label htmlFor="mi-p-live">In use?</label><select id="mi-p-live" value={v.live ? "yes" : "no"} onChange={(e) => setV({ ...v, live: e.target.value === "yes" })}><option value="yes">Yes, it is live</option><option value="no">Not yet</option></select></div>
        <button type="submit" className="sp-go" disabled={busy || !v.name.trim()}>{busy ? "Adding…" : "Add it"}</button>
      </div>
      <ErrorLine>{err}</ErrorLine>
    </form>
  );
}

function Row({ m, d, editor, open, onToggle }: { m: PointModel; d: PointsView; editor: boolean; open: boolean; onToggle: () => void }) {
  const gone = m.points.filter((p) => p.missing.length), met = m.points.filter((p) => !p.missing.length);
  const papers = [...new Set(gone.map((p) => p.paragraph))];
  return (
    <div className="mi-gap">
      <button type="button" className="mi-point-row" aria-expanded={open} onClick={onToggle}>
        <span className="min-w-0"><span className="mi-name">{m.name}</span><span className="mi-sub">{[m.model_ref, m.kind === "Rule" ? "Fixed rule" : m.model_type === "Agentic AI" ? "AI agent" : m.model_type || "Type not set", m.status].join(" · ")}</span></span>
        <span className="mi-para mi-c-paras">{papers.length > 0 && `Paragraphs ${papers.join("; ")}`}</span>
        <span className={`mi-check ${gone.length ? "is-bad" : "is-good"}`}>{gone.length ? `${gone.length} of ${m.points.length} missing` : "Nothing missing"}</span>
      </button>
      {open && (
        <div className="mi-point-open">
          {gone.length > 0 && (
            <ul className="mi-points">
              {gone.map((p) => <PointLine key={p.key} m={m} p={p} />)}
            </ul>
          )}
          {editor && Object.keys(m.values).length > 0 && <Fill key={Object.keys(m.values).join()} m={m} d={d} />}
          {!m.model_type && m.kind !== "Rule" && <p className="mi-soft" style={{ marginTop: 14 }}>Set its type first. More points apply if it is AI.</p>}
          {m.model_type === "Agentic AI" && <p className="mi-soft" style={{ marginTop: 14 }}>Paragraph 54(ii) also asks for a trace of each action. Halvor keeps the limits that you write down, but it does not see what the agent does.</p>}
{m.other.length > 0 && <>
            <h3 className="mi-h3" style={{ margin: "20px 0 8px" }}>Other RBI rules to read</h3>
            <ul className="mi-plain-list">{m.other.map((o) => <li key={o.about}>The rules on {o.about}. {o.why}</li>)}</ul>
            <p className="mi-soft" style={{ marginTop: 8 }}>Halvor does not check these. Ask your compliance team which ones apply.</p>
          </>}
          {met.length > 0 && <>
            <h3 className="mi-h3" style={{ margin: "20px 0 8px" }}>On record</h3>
            <ul className="mi-points">{met.map((p) => <PointLine key={p.key} m={m} p={p} />)}</ul>
          </>}
          <Link href={`/models/${m.id}`} className="sp-link">Open the full record</Link>
        </div>
      )}
    </div>
  );
}

/** One point of the guidance. A click shows what is on record behind it. */
function PointLine({ m, p }: { m: PointModel; p: Point }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <span className="mi-para">{p.paragraph}</span>
      <div>
        <button type="button" className="mi-ask-b" aria-expanded={open} onClick={() => setOpen(!open)}>{p.ask}</button>
        {p.missing.length > 0 && <p className="mi-soft">Missing: {p.missing.map((x, i) => { const text = x.text.charAt(0).toLowerCase() + x.text.slice(1); return <span key={x.text}>{i > 0 && "; "}{x.at ? <Link className="sp-link" href={x.at === "drill" ? `/models/drills?model=${m.id}` : `/models/${m.id}${x.at === "overview" ? "" : `?tab=${x.at}`}`}>{text}</Link> : text}</span>; })}</p>}
        {open && <BehindPoint modelId={m.id} pointKey={p.key} />}
      </div>
    </li>
  );
}

/** Every missing point that one field answers, in one form. */
function Fill({ m, d }: { m: PointModel; d: PointsView }) {
  const qc = useQueryClient();
  const fields = d.fields.filter((f) => f.key in m.values);
  const start = Object.fromEntries(fields.map((f) => [f.key, m.values[f.key] || ""])) as Record<FieldKey, string>;
  const [v, setV] = useState(start);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const changed = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== start[k as FieldKey]));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await modelsApi.update(m.id, changed);
      qc.invalidateQueries({ queryKey: ["model-inventory"] });
      await qc.invalidateQueries({ queryKey: KEY });
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="mi-decide" onSubmit={save}>
      <h3 className="mi-h3">Fill in what you know</h3>
      <div className="mi-form">{fields.map((f) => <FieldInput key={f.key} field={f} idPrefix={`mi-p-${m.id}-`} value={v[f.key]} onChange={(x) => setV({ ...v, [f.key]: x })} />)}</div>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !Object.keys(changed).length}>{busy ? "Saving…" : "Save"}</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}
