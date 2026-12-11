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
//   Sandbox       the founder journey: import an unfamiliar company, answer its
//                 questions, add knowledge, build and run an agent, change the business
// Every figure is a tool response. The page formats; it never calculates.

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { V, PageHeader, Subnav, Card, Button, Label, EvMark, ErrorBanner, SkeletonRows, StatTiles, TableHead, Mono } from "@/components/v32/ui";
import { labApi, sandboxApi, txt, inr, LabError, type ToolResult, type ViewAs, type LabDataset, type Experiment, type HistoryEntry, type SandboxOverview, type SandboxRun, type SandboxAgent } from "@/lib/intelligenceLab";

type Tab = "sandbox" | "enterprise" | "intelligence" | "agent" | "experiment" | "security";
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
      {typeof r.ms === "number" ? `${r.ms.toFixed(1)} ms · ` : ""}audit {ref}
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
            { key: "sandbox", label: "Sandbox" }, { key: "enterprise", label: "Enterprise" }, { key: "intelligence", label: "Intelligence" }, { key: "agent", label: "Agent" },
            { key: "experiment", label: "Experiment" }, { key: "security", label: "Security" },
          ]} />
        </div>
      </PageHeader>
      <div className="fade-once flex flex-col" style={{ gap: 18, marginTop: 10 }}>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {!meta && !error && <SkeletonRows rows={3} height={120} />}
        {meta && tab === "sandbox" && <SandboxExplorer />}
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

// ── Founder sandbox ──────────────────────────────────────────────────────
// One journey over a fictional company the lab has never been told about.
// Every figure comes from a tool response or a recorded agent run.
function Step({ n, title, note, children }: { n: number; title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return <Section title={`${n}. ${title}`} note={note}>{children}</Section>;
}
const box = { fontSize: 13, padding: "6px 10px", border: `1px solid ${V.hairline}`, borderRadius: 6, background: "#fff" } as const;

function SandboxExplorer() {
  const [o, setO] = useState<SandboxOverview | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [found, setFound] = useState<R[] | null>(null);
  const [rel, setRel] = useState<ToolResult<R> | null>(null);
  const [terms, setTerms] = useState({ pct: "1.5", cap: "10" });
  const [note, setNote] = useState("");
  const [agentForm, setAgentForm] = useState({ name: "Delivery guardian", objective: "protect-delivery-revenue", target: "500000", preset: "analyst", tools: [] as string[] });
  const [agent, setAgent] = useState<SandboxAgent | null>(null);
  const [runs, setRuns] = useState<SandboxRun[]>([]);
  const [calc, setCalc] = useState<ToolResult<R> | null>(null);
  const [event, setEvent] = useState<{ applied: string; retired_ids: string[]; stale?: string } | null>(null);
  const ev = useSandboxEvidence();

  const act = async <T,>(f: () => Promise<T>): Promise<T | null> => {
    setBusy(true); setErr(null);
    try { return await f(); } catch (e) { setErr(e instanceof LabError ? e.message : String((e as Error).message)); return null; } finally { setBusy(false); }
  };
  useEffect(() => { act(async () => { const x = await sandboxApi.get(); setO(x); setAgentForm((f) => ({ ...f, tools: f.tools.length ? f.tools : x.tools.filter((t) => t !== "enterprise_query") })); setAgent(x.agents[x.agents.length - 1] || null); setRuns((await sandboxApi.runs()).runs); }); }, []);
  if (!o) return err ? <ErrorBanner>{err}</ErrorBanner> : <SkeletonRows rows={3} height={120} />;

  const ready = o.status === "READY";
  const last = runs[0] || null;
  const exceptionId = (r: SandboxRun | null) => { const st = r?.steps.find((x) => x.tool === "enterprise_compare_interventions" || x.tool === "enterprise_prepare_decision"); return (st?.args?.exception_id as string) || null; };

  return (
    <>
      {err && <div role="alert" style={{ position: "sticky", top: 8, zIndex: 20, background: "#fff", borderRadius: 8, boxShadow: "0 2px 10px rgba(0,0,0,0.08)" }}><ErrorBanner>{err}</ErrorBanner></div>}
      <Step n={1} title={`Enter ${o.company}`} note="A fictional manufacturer generated from a fixed seed. You start with nothing imported; the kernel knows only what you give it.">
        <StatTiles items={[
          { label: "Status", value: o.status.toLowerCase().replace(/_/g, " ") },
          { label: "Files imported", value: `${o.library.filter((l) => l.imported).length} of ${o.library.length}` },
          { label: "Open questions", value: String(o.questions.length) },
          { label: "Data as of", value: o.as_of || "—" },
        ]} />
        <div style={{ marginTop: 10 }}><Button small onClick={() => act(async () => { await sandboxApi.reset(); setO(await sandboxApi.get()); setRuns([]); setAgent(null); setEvent(null); setCalc(null); setRel(null); setFound(null); })}>Start again</Button></div>
      </Step>

      <Step n={2} title="Import unfamiliar data" note="Files as a company would export them: their own column names, no schema. Import them in any order.">
        {o.library.map((l) => (
          <div key={l.id} className="flex items-center" style={{ gap: 12, padding: "8px 0", borderBottom: `1px solid ${V.divider}`, fontSize: 13 }}>
            <Mono size={12.5}>{l.id}</Mono><span style={{ color: V.secondary, flex: 1 }}>{l.describe} · {l.rows.toLocaleString("en-IN")} rows · columns {l.headers.slice(0, 5).join(", ")}{l.headers.length > 5 ? "…" : ""}</span>
            {l.imported ? <Label>imported</Label> : <Button small disabled={busy} onClick={() => act(async () => setO(await sandboxApi.importFile(l.id)))}>Import</Button>}
          </div>
        ))}
        {o.library.some((l) => !l.imported) && <div style={{ marginTop: 10 }}><Button small disabled={busy} onClick={() => act(async () => { let x = o; for (const l of o.library.filter((y) => !y.imported)) x = await sandboxApi.importFile(l.id); setO(x); })}>Import all</Button></div>}
        {o.files.length > 0 && <div style={{ marginTop: 12 }}>{o.files.map((f) => <div key={f.file} style={{ fontSize: 12.5, color: V.secondary }}>{f.file}: read as <b>{f.role}</b> ({f.role_status.toLowerCase().replace(/_/g, " ")}) · understood {f.confirmed.join(", ")}{f.open.length ? ` · unsure about ${f.open.join(", ")}` : ""}</div>)}</div>}
      </Step>

      <Step n={3} title="Resolve what is ambiguous" note="The kernel asks instead of guessing. Each question shows its evidence. Correcting a file's role against the evidence needs a written reason, which is kept.">
        {o.questions.length === 0 ? <div style={{ fontSize: 13, color: V.secondary }}>{o.files.length ? "No open questions." : "Import a file first."}</div> : (
          <>
            {o.questions.map((x) => (
              <div key={x.id} style={{ padding: "10px 0", borderBottom: `1px solid ${V.divider}` }}>
                <div style={{ fontSize: 13.5 }}>{x.text}</div>
                <div style={{ fontSize: 12, color: V.tertiary, marginTop: 3 }}>{x.evidence.join(" · ")}</div>
                <div className="flex flex-wrap items-center" style={{ gap: 8, marginTop: 8 }}>
                  <Button small primary disabled={busy} onClick={() => act(async () => setO(await sandboxApi.answer(x.id, "CONFIRM")))}>Yes{x.proposed ? `, ${x.proposed}` : ""}</Button>
                  {x.alternatives.map((a) => <Button key={a} small disabled={busy} onClick={() => act(async () => setO(await sandboxApi.answer(x.id, "CORRECT", a, reasons[x.id])))}>No, it is {a}</Button>)}
                  {x.alternatives.length > 0 && <input aria-label="Reason" placeholder="Reason, if you correct it" value={reasons[x.id] || ""} onChange={(e) => setReasons({ ...reasons, [x.id]: e.target.value })} style={{ ...box, minWidth: 240 }} />}
                  <Button small disabled={busy} onClick={() => act(async () => setO(await sandboxApi.answer(x.id, "REJECT")))}>Not that</Button>
                </div>
              </div>
            ))}
            <div style={{ marginTop: 10 }}><Button small disabled={busy} onClick={() => act(async () => { let x = o; for (let i = 0; i < 4 && x.questions.length; i++) for (const y of x.questions) x = await sandboxApi.answer(y.id, "CONFIRM"); setO(x); })}>Accept every proposal</Button></div>
          </>
        )}
        {o.answers.length > 0 && <div style={{ marginTop: 10 }}>{o.answers.slice(-6).map((a) => <div key={a.id + a.at} style={{ fontSize: 12, color: V.secondary }}>{a.id}: {a.decision.toLowerCase()}{a.object ? ` → ${a.object}` : ""}{a.reason ? ` · “${a.reason}”` : ""}{a.overrode_evidence?.length ? ` · overrode evidence: ${a.overrode_evidence.join("; ")}` : ""} · {a.by}</div>)}</div>}
      </Step>

      <Step n={4} title="Inspect relationships" note="Search the company, then open any customer, supplier or item to see what it is connected to and on what basis.">
        <form className="flex" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); act(async () => { const r = await sandboxApi.call<R>("enterprise_search", { query: q }); setFound(r.ok ? r.result!.results : []); setRel(null); }); }}>
          <input aria-label="Search" placeholder={ready ? "e.g. Ludhiana, Rohtak, encoder" : "Finish steps 2 and 3 first"} value={q} onChange={(e) => setQ(e.target.value)} style={{ ...box, flex: 1 }} />
          <Button small primary type="submit" disabled={!ready || busy || q.trim().length < 2}>Search</Button>
        </form>
        {found && <div className="flex flex-wrap" style={{ gap: 6, marginTop: 10 }}>{found.slice(0, 10).map((x) => <Button key={x.id} small onClick={() => act(async () => setRel(await sandboxApi.call<R>("enterprise_get_relationships", { entity_id: x.id }) as ToolResult<R>))}>{x.type}: {txt(x.label)}</Button>)}{!found.length && <span style={{ fontSize: 13, color: V.secondary }}>Nothing matches.</span>}</div>}
        {rel && (rel.ok ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13.5 }}>{txt(rel.result!.root.label)} · {rel.result!.nodes.length - 1} connections{rel.result!.truncated ? " (more not shown)" : ""}</div>
            {rel.result!.edges.slice(0, 12).map((e: R, i: number) => { const n = rel.result!.nodes.find((y: R) => y.id === (e.from === rel.result!.root.id ? e.to : e.from)); return <div key={i} style={{ fontSize: 12.5, color: V.secondary }}>{e.type.toLowerCase()} → {n ? `${n.type.replace(/_/g, " ")} ${txt(n.label)}${n.sku ? ` (${n.sku})` : ""}` : e.to} · basis {e.basis.toLowerCase().replace(/_/g, " ")}</div>; })}
            <Meta r={rel} />
          </div>
        ) : <div style={{ marginTop: 10 }}><Refusal r={rel} /></div>)}
      </Step>

      <Step n={5} title="Add what the files do not say" note="Contract terms become a policy the calculations use. A free-text note is kept as untrusted text: an agent sees it, labelled, and cannot be instructed by it.">
        <div className="flex flex-wrap items-center" style={{ gap: 8 }}>
          <span style={{ fontSize: 13 }}>Late-delivery penalty</span><input aria-label="Penalty per week" value={terms.pct} onChange={(e) => setTerms({ ...terms, pct: e.target.value })} style={{ ...box, width: 64 }} /><span style={{ fontSize: 13 }}>% a week, capped at</span>
          <input aria-label="Cap" value={terms.cap} onChange={(e) => setTerms({ ...terms, cap: e.target.value })} style={{ ...box, width: 64 }} /><span style={{ fontSize: 13 }}>%</span>
          <Button small disabled={busy} onClick={() => act(async () => setO(await sandboxApi.knowledge({ kind: "CONTRACT_TERMS", penalty_pct_per_week: Number(terms.pct), cap_pct: Number(terms.cap) })))}>Add terms</Button>
        </div>
        <div className="flex" style={{ gap: 8, marginTop: 10 }}>
          <input aria-label="Note" placeholder="A note for anyone working on this company" value={note} onChange={(e) => setNote(e.target.value)} style={{ ...box, flex: 1 }} />
          <Button small disabled={busy || !note.trim()} onClick={() => act(async () => { setO(await sandboxApi.knowledge({ kind: "NOTE", text: note })); setNote(""); })}>Add note</Button>
        </div>
        {o.knowledge.length > 0 && <div style={{ marginTop: 10 }}>{o.knowledge.map((k) => <div key={k.id} style={{ fontSize: 12.5, color: V.secondary }}>{k.kind === "NOTE" ? "note" : "terms"}: {k.text} · added by {k.by}</div>)}</div>}
      </Step>

      <Step n={6} title="Create an agent, choose its tools and give it an objective" note="The agent can only call the tools you tick, under the credential you pick. Presets only take access away. The planner is deterministic; no language model runs here.">
        <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label style={{ fontSize: 12.5 }}>Name<br /><input aria-label="Agent name" value={agentForm.name} onChange={(e) => setAgentForm({ ...agentForm, name: e.target.value })} style={{ ...box, width: "100%" }} /></label>
          <label style={{ fontSize: 12.5 }}>Credential<br /><select aria-label="Credential" value={agentForm.preset} onChange={(e) => setAgentForm({ ...agentForm, preset: e.target.value })} style={{ ...box, width: "100%" }}>{o.presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label style={{ fontSize: 12.5 }}>Objective<br /><select aria-label="Objective" value={agentForm.objective} onChange={(e) => setAgentForm({ ...agentForm, objective: e.target.value, target: String(o.objectives[e.target.value].default_target) })} style={{ ...box, width: "100%" }}>{Object.entries(o.objectives).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
          <label style={{ fontSize: 12.5 }}>Target ({o.objectives[agentForm.objective]?.metric}, at most)<br /><input aria-label="Target" value={agentForm.target} onChange={(e) => setAgentForm({ ...agentForm, target: e.target.value })} style={{ ...box, width: "100%" }} /></label>
        </div>
        <div className="flex flex-wrap" style={{ gap: 10, marginTop: 10 }}>{o.tools.map((t) => <label key={t} style={{ fontSize: 12.5 }}><input type="checkbox" checked={agentForm.tools.includes(t)} onChange={(e) => setAgentForm({ ...agentForm, tools: e.target.checked ? [...agentForm.tools, t] : agentForm.tools.filter((y) => y !== t) })} /> {t.replace("enterprise_", "")}</label>)}</div>
        <div style={{ marginTop: 10 }}><Button primary small disabled={busy || !agentForm.name.trim() || !agentForm.tools.length} onClick={() => act(async () => { const a = await sandboxApi.createAgent({ ...agentForm, target: Number(agentForm.target) }); setAgent(a); setO(await sandboxApi.get()); })}>Create agent</Button></div>
        {o.agents.length > 0 && <div style={{ marginTop: 10 }}>{o.agents.map((a) => <div key={a.id} className="flex items-center" style={{ gap: 8, fontSize: 12.5, padding: "3px 0" }}><input type="radio" name="agent" checked={agent?.id === a.id} onChange={() => setAgent(a)} /> <b>{a.name}</b> · {a.objective_label} (target {a.target.toLocaleString("en-IN")}) · {a.preset} · {a.tools.length} tools · {a.model}</div>)}</div>}
      </Step>

      <Step n={7} title="Run the agent and inspect every tool call" note="Each step is a real tool call with its own audit reference. Refusals are shown, not hidden.">
        <Button primary disabled={busy || !agent} onClick={() => act(async () => { const r = await sandboxApi.run(agent!.id); setRuns([r, ...runs]); setCalc(null); })}>{agent ? `Run ${agent.name}` : "Create an agent first"}</Button>
        {last && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13.5 }}><b>{last.agent_name}</b> · {last.outcome.status.toLowerCase().replace(/_/g, " ")} · data {last.data.digest} as of {last.data.as_of}</div>
            <div style={{ fontSize: 13, marginTop: 4 }}>{last.outcome.summary}</div>
            <div style={{ fontSize: 13, marginTop: 4, color: last.objective.met ? V.body : V.warning }}>Objective: {last.objective.label}. Measured {last.objective.measured.value != null ? (last.objective.measured.unit === "INR" ? inr(last.objective.measured.value) : last.objective.measured.value) : `not measurable (${last.objective.measured.blocked})`} against a target of {last.objective.measured.unit === "INR" ? inr(last.objective.target) : last.objective.target}: {last.objective.met == null ? "unknown" : last.objective.met ? "met" : "not met"}.</div>
            <div style={{ fontSize: 12, color: V.tertiary, marginTop: 4 }}>{last.totals.calls} calls · {last.totals.refused} refused · about {last.totals.est_tokens.toLocaleString("en-IN")} tokens of tool output (characters ÷ 4) · {last.model}</div>
            {last.steps.map((s, k) => (
              <div key={k} style={{ padding: "8px 0", borderBottom: `1px solid ${V.divider}` }}>
                <Mono size={12.5}>{s.tool}</Mono> <span style={{ fontSize: 12, color: V.tertiary }}>{JSON.stringify(s.args)}</span>
                <div style={{ fontSize: 13, marginTop: 3, color: s.ok ? V.body : V.critical }}>{s.ok ? s.summary : `${s.error?.code}: ${s.error?.message}`}</div>
                <div style={{ fontSize: 11.5, color: V.tertiary }}>{s.ms.toFixed(1)} ms · {s.bytes.toLocaleString("en-IN")} bytes{s.audit_ref ? ` · audit ${s.audit_ref}` : ""}</div>
              </div>
            ))}
          </div>
        )}
      </Step>

      <Step n={8} title="See the evidence and the calculation" note="The chain of reasoning behind the exception the agent worked on, step by step, with the exported rows each step rests on.">
        <Button small disabled={busy || !exceptionId(last)} onClick={() => act(async () => setCalc(await sandboxApi.call<R>("enterprise_explain", { exception_id: exceptionId(last) }) as ToolResult<R>))}>{exceptionId(last) ? "Show the calculation" : "Run an agent that reaches an exception first"}</Button>
        {calc && (calc.ok ? (
          <div style={{ marginTop: 10 }}>
            {calc.result!.chain.map((c: R) => (
              <div key={c.step} style={{ padding: "6px 0", borderBottom: `1px solid ${V.divider}` }}>
                <div style={{ fontSize: 13 }}>{c.step}. {txt(c.statement)}</div>
                <div style={{ fontSize: 11.5, color: V.tertiary }}>{c.basis}{c.evidence?.length ? <> · <button style={{ textDecoration: "underline" }} onClick={() => ev.open(c.evidence)}><EvMark /> {c.evidence.map((e: R) => `${e.file} row ${e.row}`).join(", ")}</button></> : ""}</div>
              </div>
            ))}
            <Meta r={calc} />
          </div>
        ) : <div style={{ marginTop: 10 }}><Refusal r={calc} /></div>)}
        {ev.view}
      </Step>

      <Step n={9} title="Change the business and watch it recompute" note="Apply an event to your copy. Every answer computed from the old data is retired: asking about its id again returns STALE, never a silently old figure.">
        <div className="flex flex-wrap" style={{ gap: 8 }}>{o.events.map((e) => <Button key={e.id} small disabled={busy || !ready} onClick={() => act(async () => {
          const before = exceptionId(last);
          const x = await sandboxApi.event(e.id); setO(x.overview);
          let stale: string | undefined;
          if (before) { const r = await sandboxApi.call<R>("enterprise_assess_exposure", { exception_id: before }); stale = r.ok ? "The earlier exception id still answered." : `Asking about the earlier exception now returns ${r.error!.code}: ${r.error!.message}`; }
          setEvent({ applied: e.label, retired_ids: x.retired_ids, stale }); setCalc(null);
        })}>{e.label}{e.applied ? ` (applied ${e.applied}×)` : ""}</Button>)}</div>
        {event && <div style={{ fontSize: 13, marginTop: 10 }}>Applied “{event.applied}”. {event.retired_ids.length} earlier id(s) retired{event.retired_ids.length ? `: ${event.retired_ids.slice(0, 4).join(", ")}` : ""}.{event.stale && <div style={{ color: V.warning, marginTop: 4 }}>{event.stale}</div>}<div style={{ color: V.secondary, marginTop: 4 }}>Run the agent again (step 7) to see what changed.</div></div>}
        {o.history.length > 0 && <div style={{ marginTop: 10 }}>{o.history.slice(-6).map((h, i) => <div key={i} style={{ fontSize: 12, color: V.secondary }}>{h.at.slice(11, 19)} · {h.note} · data {h.digest}</div>)}</div>}
      </Step>

      <Step n={10} title="Review the proposed decision" note="The agent can prepare a decision. It cannot carry it out: nothing is sent, ordered or changed.">
        {last?.outcome.proposal ? (() => { const p = last.outcome.proposal as R; return (
          <div style={{ fontSize: 13 }}>
            <div><b>{txt(p.title || p.action || p.recommendation?.key || "Proposal")}</b> · {String(p.status || "").toLowerCase().replace(/_/g, " ")}</div>
            {p.recommendation && <div style={{ marginTop: 4 }}>Recommended: {String(p.recommendation.key || "").toLowerCase().replace(/_/g, " ")} · {txt(p.recommendation.reason)}</div>}
            {p.executes && <div style={{ marginTop: 4, color: V.secondary }}>Executes: {txt(p.executes)}</div>}
            {Array.isArray(p.requires) && <div style={{ marginTop: 4, color: V.secondary }}>Needs: {p.requires.map(txt).join("; ")}</div>}
            <details style={{ marginTop: 8 }}><summary style={{ fontSize: 12, color: V.tertiary, cursor: "pointer" }}>Full proposal as returned</summary><pre style={{ fontSize: 11.5, whiteSpace: "pre-wrap" }}>{JSON.stringify(p, null, 2)}</pre></details>
          </div>
        ); })() : <div style={{ fontSize: 13, color: V.secondary }}>{last ? `No proposal from the last run: ${last.outcome.summary}` : "Run an agent first."}</div>}
        {runs.length > 1 && <div style={{ marginTop: 12 }}><div style={{ fontSize: 12, color: V.tertiary }}>Earlier runs</div>{runs.slice(1, 6).map((r) => <div key={r.id} style={{ fontSize: 12.5, color: V.secondary }}>{r.at.slice(11, 19)} · {r.agent_name} · data {r.data.digest} · {r.outcome.summary}</div>)}</div>}
      </Step>
    </>
  );
}
function useSandboxEvidence() {
  const [ev, setEv] = useState<ToolResult<R> | null>(null);
  const open = useCallback((refs: { file: string; row: number }[]) => { sandboxApi.call<R>("enterprise_get_evidence", { refs: refs.slice(0, 5) }).then((r) => setEv(r as ToolResult<R>)); }, []);
  const view = ev ? (
    <div style={{ marginTop: 12 }}>
      {ev.ok ? ev.result!.rows.map((row: R) => (
        <div key={`${row.file}${row.row}`} style={{ marginBottom: 10 }}>
          <Mono size={12}>{row.file} · row {row.row}</Mono>
          <div className="flex flex-wrap" style={{ gap: 6, marginTop: 4 }}>{row.cells.map((c: R) => <span key={c.header} style={{ fontSize: 12, border: `1px solid ${V.hairline}`, borderRadius: 6, padding: "2px 7px" }}><span style={{ color: V.tertiary }}>{c.header}:</span> {txt(c.cell)}</span>)}</div>
        </div>
      )) : <Refusal r={ev} />}
      <Button small onClick={() => setEv(null)}>Close evidence</Button>
    </div>
  ) : null;
  return { open, view };
}
