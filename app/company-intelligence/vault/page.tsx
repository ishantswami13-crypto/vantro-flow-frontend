"use client";

// Intelligence Vault: the organization's knowledge and its versions.
// Two kinds of entries are kept apart on purpose:
//   - ENFORCED POLICIES are checked by Starlane in code every time a decision
//     is prepared (approval thresholds, communication and credit holds).
//   - DOCUMENTS AND NOTES are kept and versioned for people to read; Starlane
//     does not enforce them.
// Contract terms change the cost model (late penalties); confirmed
// definitions are the answers people gave about what the data means.

import { useCallback, useEffect, useState } from "react";
import { V, Card, Button, Mono, SkeletonRows } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { FreshnessStrip, stampOf, useFreshness } from "@/components/intelligence/Freshness";
import { ciApi, CiError, txt, type CallOut, type Workspace, type Version, type R } from "@/lib/companyIntelligence";

// Policy kinds Starlane checks in code when it prepares a decision (lib/intelligence/tools.js).
const ENFORCED = new Set(["APPROVAL_THRESHOLD", "EXTERNAL_COMMUNICATION", "CREDIT_HOLD"]);
const h = { fontFamily: V.serif, fontSize: 18, marginBottom: 6 } as const;
const row = { fontSize: 13, padding: "6px 0", borderTop: `1px solid ${V.divider}` } as const;

export default function VaultPage() {
  const [ws, setWs] = useState<(Workspace & { knowledge?: R[]; answers?: R[] }) | null>(null);
  const [desc, setDesc] = useState<CallOut | null>(null);
  const [versions, setVersions] = useState<Version[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const w = (await ciApi.workspace()).workspace as Workspace & { knowledge?: R[]; answers?: R[] };
      setWs(w);
      if (!w.exists) return;
      setVersions((await ciApi.versions()).versions);
      setDesc(await ciApi.call("enterprise_describe", {}));
    } catch (e) { setErr(e instanceof CiError ? e.message : String((e as Error).message)); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const fresh = useFreshness([stampOf(desc)?.digest]);
  if (!ws) return <IntelShell title="Vault" subtitle="Loading" err={err}><SkeletonRows rows={3} height={90} /></IntelShell>;

  const policies: R[] = desc?.ok ? desc.result?.policies || [] : [];
  const knowledge: R[] = ws.knowledge || [];
  const terms = knowledge.filter((k) => k.kind === "CONTRACT_TERMS");
  const notes = knowledge.filter((k) => k.kind === "NOTE");
  const apps = knowledge.filter((k) => k.kind === "APP");

  return (
    <IntelShell title="Vault" subtitle={ws.exists ? `${ws.company} · version ${ws.version}` : "Not set up yet"} err={err}>
      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={h}>Enforced policies</div>
        <div style={{ fontSize: 12.5, color: V.secondary, marginBottom: 6 }}>Checked in code every time a decision is prepared. A proposal that triggers one lists it and names who must approve. Starlane never executes the decision.</div>
        {policies.map((p) => (
          <div key={p.id} data-testid="policy" style={row}>
            <Mono size={12}>{p.id}</Mono> <span style={{ color: V.tertiary }}>{String(p.kind).toLowerCase().replace(/_/g, " ")}</span> · {txt(p.text)}{" "}
            {ENFORCED.has(p.kind) ? <span style={{ color: V.positive, fontWeight: 600 }}>enforced when a decision is prepared</span> : <span style={{ color: V.secondary, fontWeight: 600 }}>used in the cost model</span>}
            <span style={{ color: V.tertiary }}> · {p.set_by ? `set by a person ${p.set_at ? new Date(p.set_at).toLocaleString("en-IN") : ""}` : "from the company's policy file"}</span>
          </div>
        ))}
        {!policies.length && <div style={{ fontSize: 13, color: V.tertiary }}>No policies.</div>}
        <FreshnessStrip stamp={stampOf(desc)} status={stampOf(desc)?.digest ? fresh.map[stampOf(desc)!.digest!] : undefined} checkedAt={fresh.checkedAt} onRecalculate={load} testId="freshness-vault" />
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={h}>Contract terms used in the cost model</div>
        <div style={{ fontSize: 12.5, color: V.secondary, marginBottom: 6 }}>These replace the default assumptions when Starlane compares responses (for example the late-delivery penalty).</div>
        {terms.length ? terms.map((k) => <div key={k.id} style={row}>{txt(k.text)} <span style={{ color: V.tertiary }}>· {k.id}</span></div>) : <div style={{ fontSize: 13, color: V.tertiary }}>None yet: responses are compared with stated default assumptions.</div>}
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={h}>Documents and notes</div>
        <div style={{ fontSize: 12.5, color: V.secondary, marginBottom: 6 }}>Kept and versioned for people. <b>Not enforced</b>: writing a rule in a note does not make Starlane apply it.</div>
        {notes.length ? notes.map((k) => <div key={k.id} data-testid="note" style={row}>{txt(k.text)} <span style={{ color: V.tertiary }}>· document, not enforced · {k.id}</span></div>) : <div style={{ fontSize: 13, color: V.tertiary }}>No notes.</div>}
        {apps.length > 0 && <div style={{ fontSize: 12.5, color: V.tertiary, marginTop: 8 }}>Saved app definitions: {apps.map((a) => txt(a.text)).join(", ")}</div>}
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={h}>Confirmed definitions</div>
        <div style={{ fontSize: 12.5, color: V.secondary, marginBottom: 6 }}>Answers people gave about what the exports mean, with who and when. Starlane uses only confirmed meanings for figures.</div>
        {(ws.answers || []).slice(0, 40).map((a) => <div key={a.id} style={row}><Mono size={12}>{a.id}</Mono> <b style={{ color: a.decision === "CONFIRM" ? V.positive : V.critical }}>{String(a.decision).toLowerCase()}</b> <span style={{ color: V.tertiary }}>· {a.by} · {new Date(a.at).toLocaleString("en-IN")}</span></div>)}
        {!(ws.answers || []).length && <div style={{ fontSize: 13, color: V.tertiary }}>No answers yet.</div>}
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={h}>Versions</div>
        {versions.slice(0, 20).map((v) => <div key={v.version} style={row}><Mono size={12}>v{v.version}</Mono> {v.note} <span style={{ color: V.tertiary }}>· {v.change_kind} · digest {v.digest} · {new Date(v.created_at).toLocaleString("en-IN")}</span></div>)}
        <div style={{ marginTop: 8 }}><Button small onClick={load}>Refresh</Button></div>
      </Card>
    </IntelShell>
  );
}
