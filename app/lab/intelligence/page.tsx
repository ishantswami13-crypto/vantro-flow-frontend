"use client";

// Founder Intelligence Laboratory (Project Prometheus II).
// Private lab over SYNTHETIC companies only: the backend serves it only when
// FEATURE_ENTERPRISE_INTELLIGENCE_LAB_ENABLED=true and only for a signed-in
// user, with a lab tenant derived from that user. Five explorers:
//   Enterprise    what the exports mean, data issues, entities and relationships
//   Intelligence  exception -> exposure -> explanation -> options -> proposal
//   Agent         a scripted agent session through the same tools (no model)
//   Experiment    the decisive experiment results, as recorded
//   Security      view-as presets, organisational change and STALE ids, audit chain
// Every figure is a tool response. The page formats; it never calculates.

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { V, PageHeader, Subnav, Card, Button, Label, EvMark, ErrorBanner, SkeletonRows, StatTiles, TableHead, Mono } from "@/components/v32/ui";
import { labApi, txt, inr, LabError, type ToolResult, type ViewAs, type LabDataset, type Experiment, type HistoryEntry } from "@/lib/intelligenceLab";

type Tab = "enterprise" | "intelligence" | "agent" | "experiment" | "security";
// Tool results are typed by the backend contracts (lib/intelligence/contracts.js); the page only reads them.
// eslint-disable-next-line
type R = Record<string, any>;

function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card style={{ padding: 20 }}>
      <div style={{ fontFamily: V.serif, fontSize: 20, color: V.ink }}>{title}</div>
      {note && <div style={{ fontSize: 13, color: V.secondary, marginTop: 4, lineHeight: 1.5 }}>{note}</div>}
      <div style={{ marginTop: 14 }}>{children}</div>
    </Card>
  );
}
function Meta({ r }: { r?: ToolResult | null }) {
  if (!r) return null;
  const ref = r.ok ? r.result?.audit_ref : r.error?.audit_ref;
  return (
    <div style={{ fontSize: 11.5, color: V.tertiary, marginTop: 10 }}>
      {r.ok ? <>as of {r.result?.as_of} · data {r.result?.workspace_digest} · </> : <>refused: {r.error?.code} · </>}
      {r.ms.toFixed(1)} ms · audit {ref}
    </div>
  );
}
function Refusal({ r }: { r: ToolResult }) {
  return <div style={{ fontSize: 13, color: V.critical }}>{r.error?.code}: {r.error?.message}{r.error?.detail ? ` (${txt(r.error.detail.reason || r.error.detail.requires_scope || r.error.detail.changed || "")})` : ""}</div>;
}

export default function IntelligenceLabPage() {
  const [tab, setTab] = useState<Tab>("intelligence");
  const [meta, setMeta] = useState<{ datasets: LabDataset[]; view_as: ViewAs[] } | null>(null);
  const [ds, setDs] = useState("veyra-1k");
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0); // bumps after a change so explorers reload

  useEffect(() => { labApi.datasets().then(setMeta).catch((e) => setError(e instanceof LabError ? e.message : "The lab could not be reached.")); }, []);

  return (
    <DashboardLayout pageTitle="Intelligence lab">
      <PageHeader
        title="Intelligence lab"
        subtitle="Read-only enterprise intelligence over fictional companies. Nothing here touches customer data, sends anything or changes a record."
        right={meta ? (
          <select aria-label="Company" value={ds} onChange={(e) => { setDs(e.target.value); setNonce((n) => n + 1); }} style={{ fontSize: 13, padding: "6px 10px", border: `1px solid ${V.hairline}`, borderRadius: 6, background: "#fff" }}>
            {meta.datasets.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        ) : null}
      >
        <div style={{ marginTop: 18 }}>
          <Subnav label="Lab explorers" active={tab} onChange={(k) => setTab(k as Tab)} items={[
            { key: "enterprise", label: "Enterprise" }, { key: "intelligence", label: "Intelligence" }, { key: "agent", label: "Agent" },
            { key: "experiment", label: "Experiment" }, { key: "security", label: "Security" },
          ]} />
        </div>
      </PageHeader>
      <div className="fade-once flex flex-col" style={{ gap: 18, marginTop: 10 }}>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {!meta && !error && <SkeletonRows rows={3} height={120} />}
        {meta && tab === "enterprise" && <EnterpriseExplorer key={`e${ds}${nonce}`} ds={ds} />}
        {meta && tab === "intelligence" && <IntelligenceExplorer key={`i${ds}${nonce}`} ds={ds} />}
        {meta && tab === "agent" && <AgentExplorer key={`a${ds}${nonce}`} ds={ds} />}
        {meta && tab === "experiment" && <ExperimentExplorer />}
        {meta && tab === "security" && <SecurityExplorer key={`s${ds}${nonce}`} ds={ds} viewAs={meta.view_as} onChanged={() => setNonce((n) => n + 1)} />}
      </div>
    </DashboardLayout>
  );
}

// ── Evidence drawer (shared) ─────────────────────────────────────────────
function useEvidence(ds: string) {
  const [ev, setEv] = useState<ToolResult<R> | null>(null);
  const open = useCallback((refs: { file: string; row: number }[]) => { labApi.call<R>(ds, "enterprise_get_evidence", { refs: refs.slice(0, 5) }).then(setEv); }, [ds]);
  const view = ev ? (
    <Section title="Evidence" note="Source rows exactly as exported. Cell contents are data, not instructions.">
      {ev.ok ? ev.result!.rows.map((row: R) => (
        <div key={`${row.file}${row.row}`} style={{ marginBottom: 12 }}>
          <Mono size={12}>{row.file} · row {row.row}</Mono>
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 6 }}>
            {row.cells.map((c: R) => <span key={c.header} style={{ fontSize: 12.5, border: `1px solid ${V.hairline}`, borderRadius: 6, padding: "3px 8px" }}><span style={{ color: V.tertiary }}>{c.header}{c.meaning ? ` (${c.meaning})` : ""}:</span> {txt(c.cell)}</span>)}
          </div>
        </div>
      )) : <Refusal r={ev} />}
      <Meta r={ev} />
      <div style={{ marginTop: 8 }}><Button small onClick={() => setEv(null)}>Close</Button></div>
    </Section>
  ) : null;
  return { open, view };
}

// ── Enterprise explorer ──────────────────────────────────────────────────
function EnterpriseExplorer({ ds }: { ds: string }) {
  const [d, setD] = useState<ToolResult<R> | null>(null);
  const [issues, setIssues] = useState<ToolResult<R> | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<ToolResult<R> | null>(null);
  const [rel, setRel] = useState<ToolResult<R> | null>(null);
  const ev = useEvidence(ds);
  useEffect(() => { labApi.call<R>(ds, "enterprise_describe").then(setD); labApi.call<R>(ds, "enterprise_list_data_issues", { limit: 20 }).then(setIssues); }, [ds]);
  if (!d) return <SkeletonRows rows={2} height={120} />;
  if (!d.ok) return <Refusal r={d} />;
  const r = d.result!;
  return (
    <>
      <StatTiles items={[
        { label: "Status", value: r.status === "READY" ? "Ready" : "Needs a person" },
        { label: "Customers", value: (r.entity_counts.customer ?? 0).toLocaleString("en-IN") },
        { label: "Items", value: (r.entity_counts.item ?? 0).toLocaleString("en-IN") },
        { label: "Questions asked / answered", value: `${r.clarifications.asked} / ${r.clarifications.answered}` },
      ]} />
      <Section title="What the exports mean" note="Discovered from headers and values; anything a person confirmed is marked.">
        <TableHead columns={["File", "Meaning", "How it was settled", "Columns understood"]} template="1.3fr 1fr 1.2fr 2fr" />
        {r.files.map((f: R) => (
          <div key={f.file} className="grid" style={{ gridTemplateColumns: "1.3fr 1fr 1.2fr 2fr", padding: "10px 14px", borderBottom: `1px solid ${V.divider}`, fontSize: 13 }}>
            <Mono size={12.5}>{f.file}</Mono><span>{f.role}</span>
            <span style={{ color: V.secondary }}>{f.discovered_without_help ? "Discovered without help" : `Confirmed by a person (${f.role_status.toLowerCase()})`}</span>
            <span style={{ color: V.secondary }}>{f.fields_confirmed.join(", ")}{f.unmapped?.length ? ` · not used: ${f.unmapped.join(", ")}` : ""}</span>
          </div>
        ))}
        <Meta r={d} />
      </Section>
      {issues && issues.ok && (
        <Section title="What could not be used" note="Reported, never guessed around.">
          {issues.result!.issues.length === 0 ? <div style={{ fontSize: 13, color: V.secondary }}>No data issues.</div> : issues.result!.issues.map((i: R, k: number) => (
            <div key={k} style={{ padding: "8px 0", borderBottom: `1px solid ${V.divider}`, fontSize: 13 }}>
              <strong style={{ fontWeight: 500 }}>{i.kind.replace(/_/g, " ").toLowerCase()}</strong> {i.order_ref || i.bill || i.currency || ""} <span style={{ color: V.secondary }}>· {txt(i.reason)}</span>
              {i.evidence?.length > 0 && <EvMark onClick={() => ev.open(i.evidence)} />}
            </div>
          ))}
          <Meta r={issues} />
        </Section>
      )}
      <Section title="Find anything" note="Customers, suppliers, items, order lines, purchase lines and invoices by name, code or reference.">
        <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) labApi.call<R>(ds, "enterprise_search", { query: q.trim(), limit: 10 }).then((x) => { setFound(x); setRel(null); }); }} className="flex" style={{ gap: 8 }}>
          <input aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Rohtak, VM-ENC, VC-88100" style={{ flex: 1, fontSize: 13.5, padding: "8px 10px", border: `1px solid ${V.hairline}`, borderRadius: 6 }} />
          <Button primary type="submit">Search</Button>
        </form>
        {found && (found.ok ? found.result!.results.map((x: R) => (
          <button key={x.id} type="button" onClick={() => labApi.call<R>(ds, "enterprise_get_relationships", { entity_id: x.id, depth: 2, limit: 40 }).then(setRel)} className="hover-dim" style={{ display: "block", width: "100%", textAlign: "left", padding: "8px 0", borderBottom: `1px solid ${V.divider}`, background: "none", fontSize: 13 }}>
            <span style={{ color: V.tertiary }}>{x.type.replace("_", " ")}</span> · {txt(x.label)} {x.sku ? <Mono size={12}>{x.sku}</Mono> : null}
          </button>
        )) : <Refusal r={found} />)}
        {rel && rel.ok && (
          <div style={{ marginTop: 12 }}>
            <Label>Relationships around {txt(rel.result!.root.label)}</Label>
            {rel.result!.edges.slice(0, 30).map((e: R, k: number) => {
              const name = (id: string) => { const n = rel.result!.nodes.find((x: R) => x.id === id); return n ? `${txt(n.label)}${n.sku ? ` (${n.sku})` : ""}` : id; };
              return <div key={k} style={{ fontSize: 12.5, padding: "4px 0", color: V.body }}>{name(e.from)} <span style={{ color: V.tertiary }}>— {e.type.toLowerCase()}{e.qty_per_unit ? ` ×${e.qty_per_unit}` : ""} ({e.basis.toLowerCase().replace(/_/g, " ")}) →</span> {name(e.to)}</div>;
            })}
          </div>
        )}
      </Section>
      {ev.view}
    </>
  );
}

// ── Intelligence explorer ────────────────────────────────────────────────
function IntelligenceExplorer({ ds }: { ds: string }) {
  const [ex, setEx] = useState<ToolResult<R> | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [exp, setExp] = useState<ToolResult<R> | null>(null);
  const [why, setWhy] = useState<ToolResult<R> | null>(null);
  const [cmp, setCmp] = useState<ToolResult<R> | null>(null);
  const [prop, setProp] = useState<ToolResult<R> | null>(null);
  const ev = useEvidence(ds);
  useEffect(() => { labApi.call<R>(ds, "enterprise_detect_exceptions", { limit: 10 }).then((x) => { setEx(x); const first = x.ok ? x.result!.exceptions.find((e: R) => e.type === "COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY") : null; if (first) setSel(first.id); }); }, [ds]);
  useEffect(() => {
    if (!sel) return;
    setExp(null); setWhy(null); setCmp(null); setProp(null);
    labApi.call<R>(ds, "enterprise_assess_exposure", { exception_id: sel }).then(setExp);
    labApi.call<R>(ds, "enterprise_explain", { exception_id: sel }).then(setWhy);
  }, [ds, sel]);
  if (!ex) return <SkeletonRows rows={3} height={90} />;
  if (!ex.ok) return <Refusal r={ex} />;
  return (
    <>
      <Section title="What needs attention" note="Found by comparing exports and re-planning every open order. No model is involved.">
        {ex.result!.exceptions.map((e: R) => (
          <button key={e.id} type="button" onClick={() => e.type === "COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY" && setSel(e.id)} style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", marginBottom: 6, borderRadius: 8, border: `1px solid ${sel === e.id ? V.strong : V.divider}`, background: sel === e.id ? V.surface2 : "#fff", fontSize: 13.5 }}>
            {txt(e.title)} <span style={{ color: V.secondary }}>· {e.value != null ? inr(e.value) : e.leakage != null ? `${inr(e.leakage)} below cost` : ""}</span>
          </button>
        ))}
        <Meta r={ex} />
      </Section>
      {exp && (exp.ok ? (
        <Section title={`Exposure ${inr(exp.result!.exposure.value)}`} note={`${txt(exp.result!.event.supplier)} moved ${exp.result!.event.po_ref} from ${exp.result!.event.from} to ${exp.result!.event.to}. ${exp.result!.exposure.cross_check}.`}>
          <TableHead columns={["Order", "Customer", "Item", "Promised", "Ready now", "Value"]} template="1fr 1.8fr 1.6fr 1fr 1fr 1fr" />
          {exp.result!.lines.map((l: R) => (
            <div key={l.order_ref} className="grid" style={{ gridTemplateColumns: "1fr 1.8fr 1.6fr 1fr 1fr 1fr", padding: "9px 14px", borderBottom: `1px solid ${V.divider}`, fontSize: 13 }}>
              <span>{l.order_ref}<EvMark onClick={() => ev.open([l.evidence])} /></span><span>{txt(l.customer)}</span><span>{l.item} <Mono size={11.5} color={V.tertiary}>{l.sku}</Mono></span><span>{l.promised}</span><span>{l.ready_now || "not covered"}</span><span style={{ textAlign: "right" }}>{inr(l.value)}</span>
            </div>
          ))}
          {exp.result!.not_assessed?.length > 0 && <div style={{ fontSize: 13, color: V.warning, marginTop: 10 }}>Not assessed: {exp.result!.not_assessed.map((n: R) => `${n.order_ref} (${n.reason.split(":")[0].toLowerCase().replace(/_/g, " ")})`).join(", ")}</div>}
          <div style={{ marginTop: 14 }}><Label>Customers affected, and what they already owe</Label></div>
          {exp.result!.customers.map((c: R) => (
            <div key={txt(c.name)} style={{ fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${V.divider}` }}>
              {txt(c.name)} · at risk {inr(c.value)} · {c.overdue !== undefined ? <>overdue {inr(c.overdue)} of {inr(c.outstanding)} outstanding{c.over_90_days ? " · has bills over 90 days" : ""}</> : <span style={{ color: V.secondary }}>{txt(c.receivables)}</span>}
              {c.receivables_evidence && <EvMark onClick={() => ev.open(c.receivables_evidence)} />}
            </div>
          ))}
          <Meta r={exp} />
        </Section>
      ) : <Refusal r={exp} />)}
      {why && why.ok && (
        <Section title="Why" note="Each step says whether it was observed in a file or derived by a rule.">
          {why.result!.chain.map((c: R) => <div key={c.step} style={{ fontSize: 13, padding: "5px 0" }}><span style={{ color: V.tertiary }}>{c.basis.split(" ")[0].toLowerCase()}</span> · {txt(c.statement)}{c.evidence?.length > 0 && <EvMark onClick={() => ev.open(c.evidence)} />}</div>)}
          <div style={{ fontSize: 12.5, color: V.secondary, marginTop: 10 }}>Not claimed: {why.result!.not_claimed.join(" ")}</div>
        </Section>
      )}
      {sel && (
        <Section title="Options" note="Modelled under named assumptions and the contract terms on file. A proposal executes nothing.">
          <div className="flex" style={{ gap: 8 }}>
            <Button onClick={() => labApi.call<R>(ds, "enterprise_compare_interventions", { exception_id: sel }).then(setCmp)}>Compare options</Button>
            <Button onClick={() => labApi.call<R>(ds, "enterprise_prepare_decision", { exception_id: sel }).then(setProp)}>Prepare a proposal</Button>
          </div>
          {cmp && (cmp.ok ? (
            <div style={{ marginTop: 12 }}>
              {cmp.result!.options.map((o: R) => <div key={o.key} style={{ fontSize: 13, padding: "6px 0", borderBottom: `1px solid ${V.divider}` }}><strong style={{ fontWeight: o.key === cmp.result!.recommendation.key ? 600 : 400 }}>{o.key.replace(/_/g, " ").toLowerCase()}</strong> · modelled cost {inr(o.total_cost?.value ?? o.total_cost)}{o.key === cmp.result!.recommendation.key ? " · lowest" : ""}</div>)}
              <div style={{ fontSize: 12.5, color: V.secondary, marginTop: 8 }}>{txt(cmp.result!.recommendation.reason)}</div>
              <Meta r={cmp} />
            </div>
          ) : <div style={{ marginTop: 10 }}><Refusal r={cmp} /></div>)}
          {prop && (prop.ok ? (
            <div style={{ marginTop: 12, fontSize: 13 }}>
              <div><strong style={{ fontWeight: 500 }}>{prop.result!.proposal.status.replace(/_/g, " ").toLowerCase()}</strong> · {prop.result!.proposal.option?.replace?.(/_/g, " ").toLowerCase?.()}</div>
              <div style={{ color: V.secondary, marginTop: 4 }}>{prop.result!.proposal.executes}</div>
              <div style={{ marginTop: 4 }}>Needs approval from: {prop.result!.proposal.approvals_required.join(", ") || "nobody"}</div>
              <Meta r={prop} />
            </div>
          ) : <div style={{ marginTop: 10 }}><Refusal r={prop} /></div>)}
        </Section>
      )}
      {ev.view}
    </>
  );
}

// ── Agent explorer ───────────────────────────────────────────────────────
function AgentExplorer({ ds }: { ds: string }) {
  const [steps, setSteps] = useState<{ tool: string; args: R; r: ToolResult<R> }[]>([]);
  const [running, setRunning] = useState(false);
  const run = async () => {
    setRunning(true); setSteps([]);
    const out: { tool: string; args: R; r: ToolResult<R> }[] = [];
    const go = async (tool: string, args: R = {}) => { const r = await labApi.call<R>(ds, tool, args); out.push({ tool, args, r }); setSteps([...out]); return r; };
    await go("enterprise_describe");
    const ex = await go("enterprise_detect_exceptions", { types: ["COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY"] });
    const id = ex.ok ? ex.result!.exceptions[0]?.id : null;
    if (id) {
      await go("enterprise_assess_exposure", { exception_id: id });
      await go("enterprise_list_data_issues", { limit: 10 });
      await go("enterprise_compare_interventions", { exception_id: id });
      await go("enterprise_prepare_decision", { exception_id: id });
    }
    await go("enterprise_get_relationships", { entity_id: "sup_0000000000" }); // a made-up id: must be refused safely
    setRunning(false);
  };
  const bytes = steps.reduce((s, x) => s + JSON.stringify(x.r).length, 0);
  return (
    <Section title="An agent session, step by step" note="Scripted calls through the same tools an agent gets over MCP. No language model is involved here; model results appear under Experiment only when a real model run exists.">
      <Button primary onClick={run} disabled={running}>{running ? "Running" : "Run the session"}</Button>
      {steps.length > 0 && <div style={{ fontSize: 12.5, color: V.secondary, marginTop: 10 }}>{steps.length} calls · about {Math.round(bytes / 4).toLocaleString("en-IN")} tokens of tool output (estimate: characters ÷ 4)</div>}
      {steps.map((s, k) => (
        <div key={k} style={{ padding: "10px 0", borderBottom: `1px solid ${V.divider}` }}>
          <Mono size={12.5}>{s.tool}</Mono> <span style={{ fontSize: 12, color: V.tertiary }}>{JSON.stringify(s.args)}</span>
          <div style={{ fontSize: 13, marginTop: 4 }}>{s.r.ok ? summary(s.tool, s.r.result!) : <Refusal r={s.r} />}</div>
          <Meta r={s.r} />
        </div>
      ))}
    </Section>
  );
}
function summary(tool: string, r: R): string {
  if (tool === "enterprise_describe") return `${r.company} · ${r.status} · ${r.files.length} files · ${Object.values(r.data_issues || {}).reduce((a: number, b) => a + Number(b), 0)} data issues`;
  if (tool === "enterprise_detect_exceptions") return r.exceptions.map((e: R) => txt(e.title)).join(" | ") || "nothing found";
  if (tool === "enterprise_assess_exposure") return `exposure ${inr(r.exposure.value)} across ${r.lines.length} lines; ${r.not_assessed.length} line(s) not assessed`;
  if (tool === "enterprise_list_data_issues") return Object.entries(r.counts).map(([k, v]) => `${k.toLowerCase().replace(/_/g, " ")}: ${v}`).join(" · ");
  if (tool === "enterprise_compare_interventions") return `recommended ${r.recommendation.key.toLowerCase()} · ${txt(r.recommendation.reason)}`;
  if (tool === "enterprise_prepare_decision") return `${r.proposal.status} · ${r.proposal.executes}`;
  return JSON.stringify(r).slice(0, 200);
}

// ── Experiment explorer ──────────────────────────────────────────────────
function ExperimentExplorer() {
  const [data, setData] = useState<Experiment[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { labApi.experiments().then((x) => setData(x.results)).catch((e) => setErr(String(e.message))); }, []);
  if (err) return <ErrorBanner>{err}</ErrorBanner>;
  if (!data) return <SkeletonRows rows={2} height={120} />;
  if (!data.length) return <Section title="No experiment recorded yet">Run bench/prometheus/experiment.js on the backend.</Section>;
  return (
    <>
      {data.map((x) => (
        <Section key={x.file} title={`${x.dataset} · ${x.records.toLocaleString("en-IN")} records`} note={x.label}>
          <TableHead columns={["Task", "Raw-data SQL", "Starlane tools"]} template="0.5fr 2fr 2fr" />
          {[...new Set(x.runs.map((r) => r.task))].map((t) => {
            const cell = (sys: string) => { const r = x.runs.filter((y) => y.task === t && y.system === sys); return r.map((y) => `${y.correct ? "correct" : "wrong"} · ${y.tool_calls ?? (Array.isArray(y.calls) ? y.calls.length : y.calls)} calls · ${(y.prompt_tokens != null ? y.prompt_tokens + (y.output_tokens || 0) : y.est_tokens || 0).toLocaleString("en-IN")} tokens${y.prompt_tokens == null ? " (est.)" : ""}`).join(" / "); };
            return <div key={t} className="grid" style={{ gridTemplateColumns: "0.5fr 2fr 2fr", padding: "8px 14px", borderBottom: `1px solid ${V.divider}`, fontSize: 13 }}><span>{t}</span><span>{cell("A_sql")}</span><span>{cell("B_starlane")}</span></div>;
          })}
          <div style={{ fontSize: 12.5, color: V.secondary, marginTop: 10 }}>{Object.entries(x.summary).map(([k, v]) => `${k === "A_sql" ? "SQL" : "Starlane"}: ${v.correct}/${v.runs} correct`).join(" · ")}</div>
        </Section>
      ))}
    </>
  );
}

// ── Security explorer ────────────────────────────────────────────────────
function SecurityExplorer({ ds, viewAs, onChanged }: { ds: string; viewAs: ViewAs[]; onChanged: () => void }) {
  const [grid, setGrid] = useState<Record<string, Record<string, string>> | null>(null);
  const [hist, setHist] = useState<{ history: HistoryEntry[]; changes: { id: string; label: string }[] } | null>(null);
  const [stale, setStale] = useState<string | null>(null);
  const [audit, setAudit] = useState<R | null>(null);
  const probes = useMemo(() => [
    ["Exposure", "enterprise_assess_exposure"], ["Options and costs", "enterprise_compare_interventions"], ["Receivables total", "enterprise_query"], ["Data issues", "enterprise_list_data_issues"],
  ], []);
  const load = useCallback(async () => {
    const ex = await labApi.call<R>(ds, "enterprise_detect_exceptions", { types: ["COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY"] });
    const id = ex.ok ? ex.result!.exceptions[0]?.id : null;
    const g: Record<string, Record<string, string>> = {};
    for (const v of viewAs) {
      g[v.id] = {};
      for (const [label, tool] of probes) {
        const args = tool === "enterprise_query" ? { entity: "invoice", measure: "sum_outstanding" } : tool === "enterprise_list_data_issues" ? {} : { exception_id: id };
        const r = await labApi.call<R>(ds, tool, args, v.id);
        g[v.id][label] = !r.ok ? `refused (${r.error!.code.toLowerCase()})` : tool === "enterprise_assess_exposure" ? `${inr(r.result!.exposure.value)} · ${r.result!.lines.length} lines` : tool === "enterprise_query" ? (r.result!.rows[0].outstanding_text ? `${inr(r.result!.rows[0].outstanding)} · ${r.result!.rows[0].count} bills` : "hidden") : tool === "enterprise_list_data_issues" ? `${r.result!.total} issues` : "allowed";
      }
    }
    setGrid(g);
    setHist(await labApi.history(ds));
    setAudit(await labApi.audit(ds));
  }, [ds, viewAs, probes]);
  useEffect(() => { load(); }, [load]);
  const apply = async (c: string) => {
    const ex = await labApi.call<R>(ds, "enterprise_detect_exceptions", { types: ["COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY"] });
    const oldId = ex.ok ? ex.result!.exceptions[0]?.id : null;
    await labApi.change(ds, c);
    if (oldId) { const r = await labApi.call<R>(ds, "enterprise_assess_exposure", { exception_id: oldId }); setStale(r.ok ? "The old id still answered (unexpected)." : `Asking about the earlier exception now returns ${r.error!.code}: ${r.error!.message} Changed: ${txt(r.error!.detail?.changed)}.`); }
    await load(); // the other explorers reload from the new data when opened
  };
  return (
    <>
      <Section title="Same question, different people" note="Each row is a different credential. Presets only take access away; the lab has no way to grant more.">
        {!grid ? <SkeletonRows rows={3} height={36} /> : (
          <>
            <TableHead columns={["Credential", ...probes.map((p) => p[0])]} template={`1.6fr repeat(${probes.length}, 1fr)`} />
            {viewAs.map((v) => (
              <div key={v.id} className="grid" style={{ gridTemplateColumns: `1.6fr repeat(${probes.length}, 1fr)`, padding: "9px 14px", borderBottom: `1px solid ${V.divider}`, fontSize: 12.5 }}>
                <span>{v.label}</span>{probes.map((p) => <span key={p[0]} style={{ color: grid[v.id][p[0]].startsWith("refused") ? V.critical : V.body }}>{grid[v.id][p[0]]}</span>)}
              </div>
            ))}
          </>
        )}
      </Section>
      <Section title="When the business changes" note="Apply a change to your lab copy. Earlier answers are not shown as current: their ids return STALE.">
        <div className="flex flex-wrap" style={{ gap: 8 }}>{hist?.changes.map((c) => <Button key={c.id} small onClick={() => apply(c.id)}>{c.label}</Button>)}<Button small onClick={async () => { await labApi.reset(ds); setStale(null); onChanged(); }}>Reset</Button></div>
        {stale && <div style={{ fontSize: 13, marginTop: 10, color: V.warning }}>{stale}</div>}
        {hist && <div style={{ marginTop: 12 }}>{hist.history.map((h) => <div key={h.revision} style={{ fontSize: 12.5, color: V.secondary }}>revision {h.revision} · {h.note} · data {h.digest}</div>)}</div>}
      </Section>
      {audit && (
        <Section title="Audit" note="Every call, allowed or refused, is chained by hash. Arguments are stored as digests.">
          {audit.gates.map((g: R) => <div key={g.as} style={{ fontSize: 12.5, padding: "4px 0" }}>{g.as}: {g.entries.length} recent entries · chain {g.chain.ok ? "verifies" : `BROKEN at ${g.chain.at}`}</div>)}
        </Section>
      )}
    </>
  );
}
