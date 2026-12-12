"use client";

// Company intelligence (Prometheus IV founder journey), inside the product
// shell, over the organization's persisted intelligence workspace:
//   1. Set up     import the company's exports, answer what Starlane is unsure of
//   2. App        Supplier Commitment Intelligence (a declarative app)
//   3. Agent      build and test an agent in the existing Agent Studio lifecycle
//   4. Mission    a measurable target with a verified baseline
//   5. Change     a supplier moves a date; earlier answers become STALE
// Boundaries shown on the page: synthetic company, no language model (the
// agent runs on a labelled deterministic planner), server flag OFF by default.
// Every figure is an API response. The page formats; it never calculates.

import { useCallback, useEffect, useState } from "react";
import { V, Card, Button, SkeletonRows, StatTiles, TableHead, Mono } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { FreshnessStrip, useFreshness } from "@/components/intelligence/Freshness";
import { ciApi, CiError, PLANNER_ID, txt, inr, type Workspace, type AppRender, type Mission, type Execution, type Version, type R } from "@/lib/companyIntelligence";

function Step({ n, title, note, children, id }: { n: number; title: string; note?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <Card style={{ padding: 20, marginBottom: 14 }}>
      {id && <span id={id} style={{ position: "relative", top: -80 }} />}
      <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
        <Mono color={V.tertiary}>{n}</Mono>
        <div style={{ fontFamily: V.serif, fontSize: 20, color: V.ink }}>{title}</div>
      </div>
      {note && <div style={{ fontSize: 13, color: V.secondary, marginTop: 4, lineHeight: 1.5 }}>{note}</div>}
      <div style={{ marginTop: 14 }}>{children}</div>
    </Card>
  );
}


const cell = (v: unknown, col: string) => (/INR/.test(col) ? inr(v) : typeof v === "boolean" ? (v ? "yes" : "no") : txt(v));

export default function CompanyIntelligencePage() {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [scopes, setScopes] = useState<string[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [app, setApp] = useState<AppRender | null>(null);
  const [kind, setKind] = useState("COMMITMENTS_AT_RISK_FROM_SUPPLIER_DELAY");
  const [missions, setMissions] = useState<Mission[]>([]);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [exec, setExec] = useState<Execution | null>(null);
  const [change, setChange] = useState<{ label: string; retired: string[]; stale?: R } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async <T,>(label: string, f: () => Promise<T>): Promise<T | null> => {
    setBusy(label); setErr(null);
    try { return await f(); } catch (e) { setErr(e instanceof CiError ? e.message : String((e as Error).message)); return null; } finally { setBusy(null); }
  };
  const refresh = useCallback(async () => {
    const w = await ciApi.workspace();
    setWs(w.workspace); setScopes(w.scopes);
    if (w.workspace.exists) setVersions((await ciApi.versions()).versions);
    if (w.workspace.status === "READY") {
      const apps = await ciApi.apps();
      if (apps.apps.some((a) => a.key === "supplier_commitments")) setApp(await ciApi.render("supplier_commitments", { kind }));
      setMissions((await ciApi.missions()).missions);
      const ag = (await ciApi.agents()).agents.find((a) => a.name === "Supplier delay watch");
      if (ag) setAgentId(ag.id);
    }
  }, [kind]);
  useEffect(() => { act("load", refresh); }, [refresh]);
  // Ascension: an agent result is bound to the workspace version its tools ran
  // on. When the data changes, it is labelled STALE here, prominently.
  const execTool = exec?.steps.find((s) => s.kind === "tool" && s.output && s.output.workspace_digest);
  const execDigest = (execTool?.output?.workspace_digest as string) || null;
  const appFresh = useFreshness([execDigest, app?.digest]);

  if (!ws) return <IntelShell title="Bridge: set up and review" subtitle="Loading" err={err}><SkeletonRows rows={3} height={120} /></IntelShell>;
  const ready = ws.status === "READY";
  const imported = (ws.library || []).filter((l) => l.imported).length;

  return (
    <IntelShell title="Bridge: set up and review" subtitle={ws.exists ? `${ws.company} · version ${ws.version} · ${String(ws.status).toLowerCase().replace(/_/g, " ")}` : "Not set up yet"} err={err}>

      <Step n={1} title="Set up from your exports" note="Starlane reads the exports, then asks only what it is unsure of. Until a person answers, every figure is withheld instead of guessed. Each change is saved as a new version.">
        {!ws.exists ? (
          <Button primary disabled={!!busy} onClick={() => act("create", async () => { await ciApi.create(); await refresh(); })}>Create the company workspace</Button>
        ) : (
          <>
            <StatTiles items={[
              { label: "Status", value: String(ws.status).toLowerCase().replace(/_/g, " ") },
              { label: "Exports imported", value: `${imported} of ${(ws.library || []).length}` },
              { label: "Open questions", value: String((ws.questions || []).length) },
              { label: "Saved versions", value: String(ws.version) },
            ]} />
            {imported < (ws.library || []).length && (
              <div style={{ marginTop: 10 }}>
                <Button small disabled={!!busy} onClick={() => act("import", async () => { for (const l of (ws.library || []).filter((x) => !x.imported)) await ciApi.importFile(l.id); await refresh(); })}>Import all {(ws.library || []).length - imported} exports</Button>
              </div>
            )}
            {(ws.questions || []).length > 0 && (
              <div style={{ marginTop: 12 }} data-testid="questions">
                {(ws.questions || []).slice(0, 6).map((q) => (
                  <div key={q.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: `1px solid ${V.divider}` }}>
                    <div style={{ flex: 1, fontSize: 13.5 }}>{q.text}<div style={{ fontSize: 12, color: V.tertiary }}>{q.evidence.slice(0, 2).join(" · ")}</div></div>
                    <Button small disabled={!!busy} onClick={() => act("answer", async () => { await ciApi.answer(q.id, "CONFIRM"); await refresh(); })}>Yes, {q.proposed ?? "confirm"}</Button>
                    <Button small disabled={!!busy} onClick={() => act("answer", async () => { await ciApi.answer(q.id, "REJECT"); await refresh(); })}>No</Button>
                  </div>
                ))}
              </div>
            )}
            <div style={{ fontSize: 12, color: V.tertiary, marginTop: 8 }}>Your access: {scopes.join(", ") || "none"}</div>
          </>
        )}
      </Step>

      {ready && (
        <Step id="app" n={2} title="Supplier Commitment Intelligence" note="A declarative app: its views and metrics are tool calls made with your own access. It cannot show more than you may see.">
          {!app ? (
            <Button primary disabled={!!busy} onClick={() => act("app", async () => { await ciApi.installApp(); setApp(await ciApi.render("supplier_commitments", { kind })); })}>Add the app</Button>
          ) : (
            <div data-testid="app">
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
                <label style={{ fontSize: 12.5, color: V.secondary }}>Exception type{" "}
                  <select value={kind} onChange={(e) => { setKind(e.target.value); }} style={{ fontSize: 12.5, marginLeft: 4 }}>
                    {app.app.filters[0]?.options.map((o) => <option key={o} value={o}>{o.toLowerCase().replace(/_/g, " ")}</option>)}
                  </select>
                </label>
                <Button small disabled={!!busy} onClick={() => act("render", async () => setApp(await ciApi.render("supplier_commitments", { kind })))}>Refresh</Button>
                <Mono size={11.5} color={V.tertiary}>version {app.version} · digest {app.digest} · {app.ms.toFixed(1)} ms</Mono>
              </div>
              <StatTiles items={app.metrics.map((m) => ({ label: m.label, value: m.unavailable ? `not visible (${m.unavailable.toLowerCase()})` : m.unit === "INR" ? inr(m.value) : String(m.value ?? "—") }))} />
              {app.views.filter((v) => v.key !== "exceptions" || v.rows.length).map((v) => (
                <div key={v.key} style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>{v.label}</div>
                  {v.unavailable ? <div style={{ fontSize: 12.5, color: V.tertiary }}>Not visible with your access ({v.unavailable}).</div> : (
                    <>
                      <TableHead columns={v.columns || []} template={`repeat(${(v.columns || []).length}, minmax(0, 1fr))`} />
                      {v.rows.map((r, i) => (
                        <div key={i} style={{ display: "grid", gridTemplateColumns: `repeat(${r.length}, minmax(0, 1fr))`, fontSize: 12.5, padding: "6px 0", borderTop: "1px solid #eee" }}>
                          {r.map((c, j) => <div key={j} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: j === 0 && v.key === "exceptions" ? "normal" : "nowrap", paddingRight: 8 }}>{cell(c, (v.columns || [])[j] || "")}</div>)}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ))}
              <div style={{ fontSize: 11.5, color: V.tertiary, marginTop: 10 }}>Evidence: {app.trace.map((t) => `${t.tool.replace("enterprise_", "")} ${t.ok ? t.audit_ref : t.error}`).join(" · ")}</div>
              <FreshnessStrip stamp={{ version: app.version, digest: app.digest, as_of: app.as_of || null, computed_at: app.computed_at || null, scopes: app.scopes, space: (app.space as { attribute: string; values: string[] } | null) || null }} status={appFresh.map[app.digest]} checkedAt={appFresh.checkedAt} testId="freshness-app" onRecalculate={() => act("render", async () => setApp(await ciApi.render("supplier_commitments", { kind })))} busy={!!busy} />
            </div>
          )}
        </Step>
      )}

      {ready && (
        <Step id="agent" n={3} title="An agent in Agent Studio" note={<>Built in the existing Agent Studio: same lifecycle, permissions, step records and audit. It runs on <b>{PLANNER_ID}</b>, a fixed plan that is not a language model and uses no tokens.</>}>
          {!agentId ? (
            <Button primary disabled={!!busy} onClick={() => act("agent", async () => {
              const a = await ciApi.createAgent({ name: "Supplier delay watch", objective: "Find customer commitments at risk from supplier delays, size the exposure and prepare (not execute) the cheapest response.", instructions: "Use only the intelligence tools. Never guess a figure.", tools: ["describe", "detect_exceptions", "context_packet", "compare_interventions", "prepare_decision"].map((k) => ({ key: `intelligence.${k}` })), model: PLANNER_ID, limits: { max_steps: 10, max_tool_calls: 10 } });
              setAgentId(a.id);
            })}>Create the agent</Button>
          ) : (
            <Button primary disabled={!!busy} onClick={() => act("test", async () => {
              const t = await ciApi.testAgent(agentId);
              for (let i = 0; i < 30; i += 1) { const x = (await ciApi.execution(t.executionId)).execution; setExec(x); if (["completed", "failed", "cancelled"].includes(x.status)) break; await new Promise((r) => setTimeout(r, 700)); }
            })}>Run a test</Button>
          )}
          {exec && (
            <div data-testid="execution" style={{ marginTop: 12 }}>
              <StatTiles items={[{ label: "Status", value: exec.status }, { label: "Engine", value: exec.modelUsed || "—" }, { label: "Tool calls", value: String(exec.toolCalls) }, { label: "Tokens", value: `${exec.inputTokens + exec.outputTokens}` }]} />
              {exec.steps.filter((s) => s.kind === "tool").map((s) => (
                <div key={s.step_key} style={{ display: "flex", gap: 10, fontSize: 12.5, padding: "6px 0", borderTop: "1px solid #eee" }}>
                  <Mono size={12}>{s.name}</Mono><span style={{ color: s.status === "completed" ? V.secondary : V.critical }}>{s.status}</span>
                  <span style={{ color: V.tertiary }}>{s.output?.audit_ref ? `audit ${s.output.audit_ref} · v${s.output.workspace_version}` : s.error || ""}</span>
                </div>
              ))}
              {exec.output?.text && <pre style={{ whiteSpace: "pre-wrap", fontSize: 12.5, background: "#F6F4EF", padding: 12, borderRadius: 8, marginTop: 10, opacity: execDigest && appFresh.map[execDigest]?.status === "STALE" ? 0.55 : 1 }}>{exec.output.text}</pre>}
              <div style={{ fontSize: 12, color: V.secondary, marginTop: 6 }}>Engine: <b>{exec.modelUsed === `starlane/${PLANNER_ID}` || exec.modelUsed === PLANNER_ID ? "deterministic planner (not a language model)" : exec.modelUsed || "—"}</b> · model calls {exec.modelCalls} · tool calls {exec.toolCalls} · cost {exec.cost ? (exec.cost.available ? `${exec.cost.currency} ${exec.cost.value}` : exec.cost.reason) : "—"}</div>
              <FreshnessStrip stamp={execTool ? { version: (execTool.output?.workspace_version as number) ?? null, digest: execDigest, as_of: (execTool.output?.as_of as string) || null, computed_at: exec?.finishedAt || null, audit_ref: (execTool.output?.audit_ref as string) || null } : null} status={execDigest ? appFresh.map[execDigest] : undefined} checkedAt={appFresh.checkedAt} testId="freshness-agent"
                onRecalculate={agentId ? () => act("test", async () => { const t = await ciApi.testAgent(agentId); for (let i = 0; i < 30; i += 1) { const x = (await ciApi.execution(t.executionId)).execution; setExec(x); if (["completed", "failed", "cancelled"].includes(x.status)) break; await new Promise((r) => setTimeout(r, 700)); } }) : undefined} busy={!!busy} />
            </div>
          )}
        </Step>
      )}

      {ready && (
        <Step id="mission" n={4} title="Mission" note="A target with a baseline measured by Starlane when it is set. Progress moves only when the data changes, never because time passed.">
          {missions.length === 0 ? (
            <Button primary disabled={!!busy} onClick={() => act("mission", async () => setMissions((await ciApi.createMission(20, 30)).missions))}>Set: reduce overdue receivables 20% in 30 days</Button>
          ) : missions.map((m) => (
            <div key={m.id} data-testid="mission">
              <div style={{ fontSize: 14, fontWeight: 600 }}>{m.title}</div>
              {m.visible === false ? <div style={{ fontSize: 12.5, color: V.tertiary }}>{m.reason}</div> : (
                <>
                  <StatTiles items={[
                    { label: `Baseline (${m.baseline?.as_of}, v${m.baseline?.version})`, value: inr(m.baseline?.value_text) },
                    { label: "Target", value: inr(m.target?.value_text) },
                    { label: `Now (v${m.current?.version})`, value: inr(m.current?.value_text) },
                    { label: "Progress", value: `${m.progress_pct}%${m.met ? " · met" : ""}` },
                  ]} />
                  <div style={{ fontSize: 11.5, color: V.tertiary, marginTop: 6 }}>Period {m.start} to {m.end} · evidence {m.baseline?.audit_ref} → {m.current?.audit_ref}</div>
                </>
              )}
            </div>
          ))}
        </Step>
      )}

      {ready && (
        <Step n={5} title="When the business changes" note="Apply a business event. A new version is saved, earlier exception ids are retired and asking about one returns STALE with what changed.">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(ws.events || []).map((e) => (
              <Button key={e.id} small disabled={!!busy} onClick={() => act("event", async () => {
                const before = app?.views.find((v) => v.key === "exceptions")?.rows.map((r) => String(r[3])) || [];
                const r = await ciApi.event(e.id);
                const stale = before[0] ? await ciApi.call("enterprise_assess_exposure", { exception_id: before[0] }) : null;
                setChange({ label: e.label, retired: r.retired_ids || [], stale: stale?.error });
                await refresh();
              })}>{e.label}</Button>
            ))}
          </div>
          {change && (
            <div data-testid="change" style={{ fontSize: 12.5, marginTop: 10, lineHeight: 1.6 }}>
              <div><b>{change.label}</b>. Retired ids: {change.retired.join(", ") || "none"}.</div>
              {change.stale && <div>Asking about the old id now answers <Mono size={12}>{change.stale.code}</Mono>: {change.stale.message} (computed in version {change.stale.detail?.computed_in_version ?? "?"}; changed: {change.stale.detail?.changed}).</div>}
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Version history</div>
            {versions.slice(0, 8).map((v) => (
              <div key={v.version} style={{ fontSize: 12, color: V.secondary, padding: "3px 0" }}><Mono size={11.5}>v{v.version}</Mono> {v.change_kind} · {v.note} · {v.findings} exception(s)</div>
            ))}
          </div>
        </Step>
      )}
    </IntelShell>
  );
}
