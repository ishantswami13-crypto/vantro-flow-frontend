"use client";

// Executive intelligence: six questions, each answered from a backend
// response with the signed-in person's access. Nothing is added up here: a
// figure is shown exactly as a tool returned it, next to its freshness.
//   What changed?                      version history (GET /intelligence/versions)
//   Why does it matter?                exceptions (detect_exceptions, all types)
//   What is financially exposed?       assess_exposure per supplier-delay exception
//   Which commitments are threatened?  the order lines in those exposures
//   What requires attention?           open questions, approvals the proposals need
//   What remains uncertain?            data issues, lines not assessed, assumptions

import { useCallback, useEffect, useState } from "react";
import { V, Card, Button, Mono, SkeletonRows, EmptyLine } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { FreshnessStrip, stampOf, useFreshness } from "@/components/intelligence/Freshness";
import { ciApi, CiError, inr, txt, type CallOut, type Workspace, type Version, type R } from "@/lib/companyIntelligence";

function Block({ q, children, testId }: { q: string; children: React.ReactNode; testId?: string }) {
  return (
    <Card style={{ padding: 18, marginBottom: 12 }}>
      <div data-testid={testId} style={{ fontFamily: V.serif, fontSize: 18, color: V.ink, marginBottom: 8 }}>{q}</div>
      {children}
    </Card>
  );
}
const muted = { fontSize: 12.5, color: V.tertiary } as const;

export default function ExecutiveIntelligencePage() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [det, setDet] = useState<CallOut | null>(null);
  const [exposures, setExposures] = useState<{ id: string; title: string; out: CallOut }[]>([]);
  const [issues, setIssues] = useState<CallOut | null>(null);
  const [proposal, setProposal] = useState<CallOut | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setErr(null);
    try {
      const w = (await ciApi.workspace()).workspace;
      setWs(w);
      if (!w.exists) return;
      setVersions((await ciApi.versions()).versions);
      if (w.status !== "READY") return;
      const d = await ciApi.call("enterprise_detect_exceptions", { limit: 20 });
      setDet(d);
      const delays: R[] = d.ok ? (d.result?.exceptions || []).filter((e: R) => e.type === "COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY").slice(0, 5) : [];
      setExposures(await Promise.all(delays.map(async (e) => ({ id: e.id, title: txt(e.title), out: await ciApi.call("enterprise_assess_exposure", { exception_id: e.id }) }))));
      setIssues(await ciApi.call("enterprise_list_data_issues", { limit: 20 }));
      setProposal(delays[0] ? await ciApi.call("enterprise_prepare_decision", { exception_id: delays[0].id }) : null);
    } catch (e) { setErr(e instanceof CiError ? e.message : String((e as Error).message)); } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const fresh = useFreshness([stampOf(det)?.digest, ...exposures.map((x) => stampOf(x.out)?.digest), stampOf(issues)?.digest]);
  const st = (o: CallOut | null) => { const d = stampOf(o)?.digest; return d ? fresh.map[d] : undefined; };

  if (!ws) return <IntelShell title="Executive intelligence" subtitle="Loading" err={err}><SkeletonRows rows={4} height={90} /></IntelShell>;
  if (!ws.exists || ws.status !== "READY") {
    return (
      <IntelShell title="Executive intelligence" subtitle={ws.exists ? `${ws.company} · version ${ws.version}` : "Not set up yet"} err={err}>
        <EmptyLine title="Nothing to brief yet" body={ws.exists ? `Starlane has ${(ws.questions || []).length} open question(s) about what the exports mean. Until a person answers them, figures are withheld rather than guessed.` : "Create the company workspace and import its exports."} action={<Button primary href="/company-intelligence">Open Bridge</Button>} />
      </IntelShell>
    );
  }

  const all: R[] = det?.ok ? det.result?.exceptions || [] : [];
  const p: R | null = proposal?.ok ? proposal.result?.proposal : null;
  const iss: R[] = issues?.ok ? issues.result?.issues || [] : [];

  return (
    <IntelShell title="Executive intelligence" subtitle={`${ws.company} · version ${ws.version} · data as of ${ws.as_of || "—"}`} err={err}>
      <div style={{ marginBottom: 12, display: "flex", gap: 8 }}>
        <Button small disabled={busy} onClick={load}>Refresh</Button>
        <Button small href="/company-intelligence/supplier-commitments">Investigate supplier commitments</Button>
      </div>

      <Block q="What changed?" testId="q-changed">
        {versions.slice(0, 5).map((v) => (
          <div key={v.version} style={{ fontSize: 13, padding: "4px 0", borderTop: `1px solid ${V.divider}` }}>
            <Mono size={12}>v{v.version}</Mono> {v.note} <span style={muted}>· {v.change_kind} · {new Date(v.created_at).toLocaleString("en-IN")} · {v.findings} exception(s) after this change</span>
          </div>
        ))}
      </Block>

      <Block q="Why does it matter?" testId="q-why">
        {det && !det.ok && <div style={muted}>{det.error?.code}: {det.error?.message}</div>}
        {all.length === 0 && det?.ok && <div style={{ fontSize: 13 }}>No exceptions in the current data.</div>}
        {all.slice(0, 8).map((e) => (
          <div key={e.id} style={{ fontSize: 13, padding: "5px 0", borderTop: `1px solid ${V.divider}` }}>
            <span style={{ color: e.type === "COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY" ? V.critical : V.secondary, fontWeight: 600 }}>{String(e.type).toLowerCase().replace(/_/g, " ")}</span>: {txt(e.title)}
          </div>
        ))}
        {det?.ok && (det.result?.total ?? 0) > 8 && <div style={muted}>{(det.result?.total ?? 0) - 8} more not shown.</div>}
        <FreshnessStrip stamp={stampOf(det)} status={st(det)} checkedAt={fresh.checkedAt} onRecalculate={load} busy={busy} testId="freshness-why" />
      </Block>

      <Block q="What is financially exposed?" testId="q-exposed">
        <div style={{ ...muted, marginBottom: 6 }}>Gross order exposure per supplier change: the value of order lines now at risk of being late. Not a loss, and not added together here.</div>
        {exposures.length === 0 && <div style={{ fontSize: 13 }}>No supplier change puts a commitment at risk.</div>}
        {exposures.map(({ id, title, out }) => (
          <div key={id} style={{ padding: "6px 0", borderTop: `1px solid ${V.divider}` }}>
            <div style={{ fontSize: 13 }}>{title}</div>
            <div style={{ fontSize: 20, fontFamily: V.serif }}>{out.ok ? (out.result?.exposure ? inr(out.result.exposure.value) : "not visible") : out.error?.code === "FORBIDDEN" ? "Not visible with your access" : out.error?.code}</div>
            <FreshnessStrip stamp={stampOf(out)} status={st(out)} checkedAt={fresh.checkedAt} onRecalculate={load} busy={busy} testId="freshness-exposed" />
          </div>
        ))}
      </Block>

      <Block q="Which commitments are threatened?" testId="q-commitments">
        {exposures.flatMap(({ out }) => (out.ok ? out.result?.lines || [] : [])).map((l: R) => (
          <div key={`${l.order_ref}-${l.sku}`} style={{ fontSize: 13, padding: "4px 0", borderTop: `1px solid ${V.divider}` }}>
            <Mono size={12}>{txt(l.order_ref)}</Mono> {txt(l.customer)}: promised {l.promised}, now ready {l.ready_now} ({l.slip_days} days late) · {inr(l.value)}
          </div>
        ))}
        {exposures.some(({ out }) => !out.ok) && <div style={muted}>Some commitments are not visible with your access.</div>}
      </Block>

      <Block q="What requires attention?" testId="q-attention">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
          {(ws.questions || []).length > 0 && <li>{(ws.questions || []).length} open question(s) about what the data means. <a href="/company-intelligence">Answer in Bridge</a>.</li>}
          {p && <li>Proposal <Mono size={12}>{p.id}</Mono> ({p.label}) is <b>{String(p.status).toLowerCase().replace(/_/g, " ")}</b>. Approvals it needs: {(p.approvals_required || []).join("; ") || "none"}. It executes nothing.</li>}
          {proposal && !proposal.ok && <li style={{ color: V.tertiary }}>Decision proposals are not available with your access ({proposal.error?.code}).</li>}
          {(p?.policies_triggered || []).filter((x: R) => x.customers).map((x: R) => <li key={x.id}>Policy {x.id}: {x.text} ({x.customers.join(", ")})</li>)}
          {!p && !(ws.questions || []).length && <li>Nothing waiting on a person.</li>}
        </ul>
      </Block>

      <Block q="What remains uncertain?" testId="q-uncertain">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
          {iss.map((i, n) => <li key={n}><b>{String(i.kind).toLowerCase().replace(/_/g, " ")}</b>: {txt(i.reason)}</li>)}
          {exposures.flatMap(({ out }) => (out.ok ? out.result?.not_assessed || [] : [])).map((n: R) => <li key={`na-${n.order_ref}`}>{txt(n.order_ref)} ({txt(n.customer)}): {n.reason}</li>)}
          {p?.assumptions && <li>The proposal rests on {Object.keys(p.assumptions).length} stated assumption(s), e.g. a late penalty of {p.assumptions.latePenaltyPctPerWeek?.base}% per week ({p.assumptions.latePenaltyPctPerWeek?.source}). Replace them with contract terms in the Vault.</li>}
        </ul>
        <FreshnessStrip stamp={stampOf(issues)} status={st(issues)} checkedAt={fresh.checkedAt} onRecalculate={load} busy={busy} testId="freshness-uncertain" />
      </Block>
    </IntelShell>
  );
}
