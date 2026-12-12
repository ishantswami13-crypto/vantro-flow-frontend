"use client";

// Supplier Commitment Intelligence: Starlane's flagship workflow.
// Five questions, each answered by a deterministic intelligence tool called
// with the signed-in person's own access:
//   1. Which supplier changes threaten customer commitments?   detect_exceptions
//   2. Which orders and customers are affected?                assess_exposure
//   3. How much revenue is exposed (gross order value)?        assess_exposure
//   4. Which affected customers already owe money?             assess_exposure
//   5. Which response has the lowest modelled cost?            compare_interventions
// Then a proposal (prepare_decision) that executes nothing. Every figure is
// copied from a response; this page formats and never calculates. Every
// result shows its version, digest, calculation time and freshness, and goes
// to its source rows (get_evidence, bound to the digest it was computed on).

import { useCallback, useEffect, useRef, useState } from "react";
import { V, Card, Button, Mono, StatTiles, TableHead, SkeletonRows, EmptyLine } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { FreshnessStrip, stampOf, useFreshness } from "@/components/intelligence/Freshness";
import { ciApi, CiError, inr, txt, type CallOut, type Workspace, type R } from "@/lib/companyIntelligence";

type Ref = { file: string; row: number };
const refsText = (refs?: Ref[]) => (refs || []).map((r) => `${r.file} row ${r.row}`).join(" · ");

function Q({ n, title, children, note }: { n: number; title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card style={{ padding: 18, marginBottom: 12 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
        <Mono color={V.tertiary}>{n}</Mono>
        <div style={{ fontFamily: V.serif, fontSize: 18, color: V.ink }}>{title}</div>
      </div>
      {note && <div style={{ fontSize: 12.5, color: V.secondary, marginTop: 4, lineHeight: 1.5 }}>{note}</div>}
      <div style={{ marginTop: 12 }}>{children}</div>
    </Card>
  );
}

function Grid({ cols, rows, template }: { cols: string[]; rows: React.ReactNode[][]; template?: string }) {
  const t = template || `repeat(${cols.length}, minmax(0, 1fr))`;
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ minWidth: Math.max(520, cols.length * 96) }}>
        <TableHead columns={cols} template={t} />
        {rows.map((r, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: t, fontSize: 12.5, padding: "6px 0", borderTop: `1px solid ${V.divider}` }}>
            {r.map((c, j) => <div key={j} style={{ paddingRight: 8, overflowWrap: "anywhere" }}>{c}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Withheld({ out }: { out: CallOut | null }) {
  if (!out || out.ok) return null;
  return <div style={{ fontSize: 12.5, color: V.tertiary }}>{out.error?.code === "FORBIDDEN" ? "Not visible with your access." : `${out.error?.code}: ${out.error?.message}`}{out.error?.audit_ref ? ` (audit ${out.error.audit_ref})` : ""}</div>;
}

export default function SupplierCommitmentsPage() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [det, setDet] = useState<CallOut | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [exp, setExp] = useState<CallOut | null>(null);
  const [cmp, setCmp] = useState<CallOut | null>(null);
  const [why, setWhy] = useState<CallOut | null>(null);
  const [dec, setDec] = useState<CallOut | null>(null);
  const [decCheck, setDecCheck] = useState<CallOut | null>(null);
  const [ev, setEv] = useState<{ title: string; out: CallOut } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async <T,>(label: string, f: () => Promise<T>): Promise<T | null> => {
    setBusy(label); setErr(null);
    try { return await f(); } catch (e) { setErr(e instanceof CiError ? e.message : String((e as Error).message)); return null; } finally { setBusy(null); }
  };

  const open = useCallback(async (id: string) => {
    setSel(id); setDec(null); setDecCheck(null); setEv(null);
    const [a, b, c] = await Promise.all([
      ciApi.call("enterprise_assess_exposure", { exception_id: id }),
      ciApi.call("enterprise_compare_interventions", { exception_id: id }),
      ciApi.call("enterprise_explain", { exception_id: id }),
    ]);
    setExp(a); setCmp(b); setWhy(c);
  }, []);

  const load = useCallback(async () => {
    const w = (await ciApi.workspace()).workspace;
    setWs(w);
    if (w.status !== "READY") return;
    const d = await ciApi.call("enterprise_detect_exceptions", { types: ["COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY"], limit: 20 });
    setDet(d);
    const first = d.ok ? (d.result?.exceptions || [])[0] : null;
    if (first) await open(first.id); else { setSel(null); setExp(null); setCmp(null); setWhy(null); }
  }, [open]);
  useEffect(() => { act("load", load); }, [load]);

  const fresh = useFreshness([stampOf(det)?.digest, stampOf(exp)?.digest, stampOf(cmp)?.digest, stampOf(dec)?.digest]);
  const statusOf = (o: CallOut | null) => { const d = stampOf(o)?.digest; return d ? fresh.map[d] : undefined; };
  const recalc = () => act("recalculate", load);

  const evRef = useRef<HTMLDivElement | null>(null);
  // The evidence panel renders below the five questions; bring it into view when opened.
  useEffect(() => { if (ev) evRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [ev]);
  const showEvidence = (title: string, refs: Ref[], from: CallOut | null) => act("evidence", async () => {
    const digest = stampOf(from)?.digest;
    const out = await ciApi.call("enterprise_get_evidence", { refs: refs.slice(0, 20), ...(digest ? { workspace_digest: digest } : {}) });
    setEv({ title, out });
  });

  const download = () => act("report", async () => {
    const md = await ciApi.reportMarkdown();
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `starlane-supplier-commitments-v${ws?.version}-${ws?.digest}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  if (!ws) return <IntelShell title="Supplier commitments" subtitle="Loading" err={err}><SkeletonRows rows={3} height={120} /></IntelShell>;
  if (ws.status !== "READY") {
    return (
      <IntelShell title="Supplier commitments" subtitle={ws.exists ? `${ws.company} · version ${ws.version}` : "Not set up yet"} err={err}>
        <EmptyLine title="Finish setting up first" body={ws.exists ? "Starlane still has questions about what your exports mean. Until a person answers them, figures are withheld rather than guessed." : "Create the company workspace and import its exports."} action={<Button primary href="/company-intelligence">Open Bridge</Button>} />
      </IntelShell>
    );
  }

  const exceptions: R[] = det?.ok ? det.result?.exceptions || [] : [];
  const ex = exceptions.find((x) => x.id === sel) || null;
  const x: R = exp?.ok ? exp.result || {} : {};
  const c: R = cmp?.ok ? cmp.result || {} : {};
  const p: R | null = dec?.ok ? dec.result?.proposal || null : null;

  return (
    <IntelShell title="Supplier commitments" subtitle={`${ws.company} · version ${ws.version}`} err={err}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <Button small disabled={!!busy} onClick={recalc}>Refresh from the current version</Button>
        <Button small disabled={!!busy} onClick={download}>Export findings report (.md)</Button>
        {busy && <span style={{ fontSize: 12, color: V.tertiary }}>{busy}…</span>}
      </div>

      <Q n={1} title="Which supplier changes threaten customer commitments?" note="A change between two supplier exports that makes on-time customer order lines late.">
        {det && !det.ok && <Withheld out={det} />}
        {det?.ok && !exceptions.length && <div style={{ fontSize: 13 }}>None in the current data.</div>}
        {exceptions.map((e) => (
          <div key={e.id} data-testid="exception" style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${V.divider}` }}>
            <div style={{ flex: 1, fontSize: 13.5 }}>
              <b>{txt(e.title)}</b>
              <div style={{ fontSize: 12, color: V.tertiary }}>{e.orders_affected} order line(s) · gross order value {e.value == null ? "not visible" : inr(e.value)} · {e.basis}</div>
            </div>
            <Button small disabled={!!busy} onClick={() => showEvidence(txt(e.title), e.evidence_refs, det)}>Evidence</Button>
            <Button small primary={e.id === sel} disabled={!!busy} onClick={() => act("open", () => open(e.id))}>{e.id === sel ? "Selected" : "Investigate"}</Button>
          </div>
        ))}
        <FreshnessStrip stamp={stampOf(det)} status={statusOf(det)} checkedAt={fresh.checkedAt} evidence={exceptions.reduce((n, e) => n + (e.evidence_refs || []).length, 0)} onRecalculate={recalc} busy={!!busy} testId="freshness-detect" />
      </Q>

      {ex && (
        <>
          <Q n={2} title="Which orders and customers are affected?" note="Each order line that was on time with the supplier's earlier date and is late with the new one.">
            <Withheld out={exp} />
            {exp?.ok && (
              <>
                {x.event && (
                  <div data-testid="supplier-change" style={{ fontSize: 13, marginBottom: 10 }}>
                    <b>{txt(x.event.supplier)}</b> moved <Mono size={12.5}>{txt(x.event.po_ref)}</Mono> from {x.event.from} to <b>{x.event.to}</b> ({x.event.basis}).{" "}
                    <a href="#" onClick={(e2) => { e2.preventDefault(); showEvidence("Supplier change", x.event.evidence, exp); }}>Source rows</a>
                  </div>
                )}
                {why?.ok && (
                  <details style={{ fontSize: 12.5, marginBottom: 10 }}>
                    <summary style={{ cursor: "pointer", color: V.secondary }}>Supplier dependency: how the change reaches these orders ({(why.result?.chain || []).length} steps, each labelled observed, derived or assumed)</summary>
                    <ol style={{ margin: "8px 0 0 18px", lineHeight: 1.6 }}>
                      {(why.result?.chain || []).map((s: R) => <li key={s.step}>{txt(s.statement)} <span style={{ color: V.tertiary }}>({s.basis})</span></li>)}
                    </ol>
                  </details>
                )}
                <Grid cols={["Order", "Customer", "Item", "Open qty", "Promised", "Ready before", "Ready now", "Slip (days)", "Line value", ""]}
                  rows={(x.lines || []).map((l: R) => [<Mono key="o" size={12}>{txt(l.order_ref)}</Mono>, txt(l.customer), txt(l.item || l.sku), String(l.open_quantity), l.promised, l.ready_before, <b key="r">{l.ready_now}</b>, String(l.slip_days), inr(l.value), <a key="e" href="#" onClick={(e2) => { e2.preventDefault(); showEvidence(`Order ${txt(l.order_ref)}`, [l.evidence], exp); }}>rows</a>])} />
                {(x.not_assessed || []).length > 0 && (
                  <div style={{ fontSize: 12, color: V.warning, marginTop: 8 }}>Not assessed: {(x.not_assessed as R[]).map((n) => `${txt(n.order_ref)} (${txt(n.customer)}): ${n.reason}`).join("; ")}</div>
                )}
              </>
            )}
          </Q>

          <Q n={3} title="How much revenue is exposed?" note="Gross order exposure: the value of the order lines now at risk of being late. It is not a loss. It becomes a cost only through penalties, cancellations or carrying cost, modelled in question 5.">
            <Withheld out={exp} />
            {exp?.ok && (
              <>
                <StatTiles items={[
                  { label: "Gross order exposure", value: x.exposure ? inr(x.exposure.value) : "not visible" },
                  { label: "Order lines at risk", value: String((x.lines || []).length) },
                  { label: "Customers affected", value: String((x.customers || []).length) },
                  { label: "Lines not assessed", value: String((x.not_assessed || []).length) },
                ]} />
                {x.exposure && <div style={{ fontSize: 12, color: V.tertiary, marginTop: 6 }}>{x.exposure.basis}. {x.exposure.cross_check}.</div>}
                {x.separation && <div style={{ fontSize: 12, color: V.secondary, marginTop: 6 }}>{typeof x.separation === "string" ? x.separation : <>Gross exposure: {txt(x.separation.gross_exposure)}. Modelled cost: {txt(x.separation.modelled_cost).replace(/^use enterprise_compare_interventions/, "see question 5")}. Realised: {txt(x.separation.realised)}.</>}</div>}
              </>
            )}
            <FreshnessStrip stamp={stampOf(exp)} status={statusOf(exp)} checkedAt={fresh.checkedAt} evidence={(x.lines || []).length} onRecalculate={recalc} busy={!!busy} testId="freshness-exposure" />
          </Q>

          <Q n={4} title="Which affected customers already owe money?" note="Receivables matched to the affected customers by exact normalised name. Needs the receivables access scope.">
            {exp?.ok && (x.customers || []).some((cu: R) => cu.outstanding !== undefined) ? (
              <Grid cols={["Customer", "Line value at risk", "Outstanding", "Overdue", "Over 90 days", "Match", ""]}
                rows={(x.customers as R[]).map((cu) => [txt(cu.name), inr(cu.value), inr(cu.outstanding), inr(cu.overdue), cu.over_90_days ? <b key="o" style={{ color: V.critical }}>yes</b> : "no", (cu.receivables_match_basis || []).join(", ").toLowerCase().replace(/_/g, " "), <a key="e" href="#" onClick={(e2) => { e2.preventDefault(); showEvidence(`Receivables: ${txt(cu.name)}`, cu.receivables_evidence || [], exp); }}>rows</a>])} />
            ) : <div style={{ fontSize: 12.5, color: V.tertiary }}>Receivables are not visible with your access, or not available.</div>}
          </Q>

          <Q n={5} title="Which response has the lowest modelled cost?" note="Deterministic comparison under stated assumptions. These are hypothetical costs, not savings that have happened.">
            <Withheld out={cmp} />
            {cmp?.ok && (
              <>
                <Grid cols={["Option", "Late lines", "Late value", "Direct cost", "Modelled total", "Range", "Unknowns"]} template="2fr 0.7fr 1fr 1fr 1fr 1.4fr 2fr"
                  rows={(c.options || []).map((o: R) => [<span key="l" style={{ fontWeight: c.recommendation?.key === o.key ? 700 : 400 }}>{o.label}{c.recommendation?.key === o.key ? " (lowest modelled cost)" : ""}</span>, String(o.late_lines), inr(o.late_value), inr(o.direct_cost), inr(o.total_cost), o.total_cost_range ? `${inr(o.total_cost_range.low)} to ${inr(o.total_cost_range.high)}` : "—", (o.unknowns || []).join(" ") || "—"])} />
                {c.recommendation && <div style={{ fontSize: 12.5, marginTop: 8 }}>{c.recommendation.reason} Robust across the penalty range: <b>{c.recommendation.robust_across_penalty_range ? "yes" : "no"}</b>.</div>}
                {c.assumptions && (
                  <details style={{ fontSize: 12.5, marginTop: 8 }}>
                    <summary style={{ cursor: "pointer", color: V.secondary }}>Assumptions ({Object.keys(c.assumptions).length})</summary>
                    <ul style={{ margin: "6px 0 0 18px", lineHeight: 1.6 }}>{Object.entries(c.assumptions as R).map(([k, a]) => <li key={k}><Mono size={12}>{k}</Mono>: base {String((a as R).base)}{(a as R).low != null ? `, range ${(a as R).low} to ${(a as R).high}` : ""} ({(a as R).source || (a as R).basis}){(a as R).note ? `. ${(a as R).note}` : ""}</li>)}</ul>
                  </details>
                )}
                <div style={{ marginTop: 12 }}>
                  <Button primary disabled={!!busy} onClick={() => act("prepare", async () => { setDec(await ciApi.call("enterprise_prepare_decision", { exception_id: ex.id })); setDecCheck(null); })}>Prepare a decision (executes nothing)</Button>
                </div>
              </>
            )}
            <FreshnessStrip stamp={stampOf(cmp)} status={statusOf(cmp)} checkedAt={fresh.checkedAt} assumptions={c.assumptions ? Object.keys(c.assumptions).length : undefined} onRecalculate={recalc} busy={!!busy} testId="freshness-compare" />
          </Q>

          {dec && (
            <Card style={{ padding: 18, marginBottom: 12 }}>
              <div data-testid="proposal" style={{ fontFamily: V.serif, fontSize: 18 }}>Proposed decision</div>
              <Withheld out={dec} />
              {p && (
                <div style={{ fontSize: 13, lineHeight: 1.6, marginTop: 8 }}>
                  <div><b>{p.label}</b> · status <Mono size={12.5}>{p.status}</Mono> · id <Mono size={12.5}>{p.id}</Mono></div>
                  <div>{p.rationale}</div>
                  <div>Gross exposure {inr(p.money?.gross_exposure?.value)} · modelled total cost {inr(p.money?.modelled_total_cost)} · realised: {p.money?.realised == null ? "nothing has happened yet" : inr(p.money.realised)}</div>
                  <div style={{ marginTop: 6 }}><b>Executes:</b> {p.executes}</div>
                  <div style={{ marginTop: 6 }}><b>Policies that apply</b></div>
                  <ul style={{ margin: "2px 0 0 18px" }}>{(p.policies_triggered || []).map((pol: R) => <li key={pol.id}><Mono size={12}>{pol.id}</Mono> {pol.text} Requires: {pol.requires}{pol.customers ? ` (${pol.customers.join(", ")})` : ""}</li>)}</ul>
                  <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                    <Button small disabled={!!busy} onClick={() => act("check", async () => setDecCheck(await ciApi.call("enterprise_get_decision", { proposal_id: p.id })))}>Is this proposal still valid?</Button>
                    <Button small disabled={!!busy} onClick={() => showEvidence("Proposal evidence", p.evidence_refs || [], dec)}>Evidence</Button>
                  </div>
                  {decCheck && <div data-testid="decision-check" style={{ marginTop: 6, color: decCheck.ok ? V.positive : V.critical }}>{decCheck.ok ? `Still holds on version ${decCheck.version}.` : `${decCheck.error?.code}: ${decCheck.error?.message}`}</div>}
                </div>
              )}
              <FreshnessStrip stamp={stampOf(dec)} status={statusOf(dec)} checkedAt={fresh.checkedAt} evidence={(p?.evidence_refs || []).length} assumptions={p?.assumptions ? Object.keys(p.assumptions).length : undefined} onRecalculate={recalc} busy={!!busy} testId="freshness-decision" />
            </Card>
          )}
        </>
      )}

      {ev && (
        <div ref={evRef}><Card style={{ padding: 18, marginBottom: 12 }}>
          <div data-testid="evidence" style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <div style={{ fontFamily: V.serif, fontSize: 18, flex: 1 }}>Source rows: {ev.title}</div>
            <Button small onClick={() => setEv(null)}>Close</Button>
          </div>
          <Withheld out={ev.out} />
          {ev.out.ok && ev.out.result?.historical && <div style={{ fontSize: 12.5, color: V.warning, marginTop: 6 }}>Shown as they were in the version this result was computed on ({ev.out.result.resolved_against}). {ev.out.result.changed ? "Some of these rows have changed since." : ""}</div>}
          {ev.out.ok && (ev.out.result?.rows || []).map((row: R) => (
            <div key={`${row.file}:${row.row}`} style={{ marginTop: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{row.file} row {row.row}{row.current_status ? <span style={{ fontWeight: 400, color: row.current_status === "UNCHANGED_SINCE" ? V.tertiary : V.warning }}> · {String(row.current_status).toLowerCase().replace(/_/g, " ")}</span> : null}</div>
              <Grid cols={["Column", "Confirmed meaning", "Value"]} rows={(row.cells || []).map((cl: R) => [cl.header, cl.meaning || "—", txt(cl.cell)])} />
            </div>
          ))}
          <FreshnessStrip stamp={stampOf(ev.out)} status={statusOf(ev.out)} checkedAt={fresh.checkedAt} testId="freshness-evidence" />
          <div style={{ fontSize: 11.5, color: V.tertiary, marginTop: 6 }}>{refsText((ev.out.result?.rows || []).map((r: R) => ({ file: r.file, row: r.row })))}</div>
        </Card></div>
      )}
    </IntelShell>
  );
}
