"use client";

// Deep Core: what Starlane understands about the enterprise. Files and their
// confirmed meaning, entity counts, relationships between files, a search
// that resolves names to entities, a bounded relationship walk, and the
// source rows behind any reference. All from intelligence tools.

import { useCallback, useEffect, useState } from "react";
import { V, Card, Button, Mono, SkeletonRows, StatTiles, TableHead } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { FreshnessStrip, stampOf, useFreshness } from "@/components/intelligence/Freshness";
import { ciApi, CiError, txt, type CallOut, type R } from "@/lib/companyIntelligence";

export default function DeepCorePage() {
  const [desc, setDesc] = useState<CallOut | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<CallOut | null>(null);
  const [walk, setWalk] = useState<{ label: string; out: CallOut } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(null); try { await f(); } catch (e) { setErr(e instanceof CiError ? e.message : String((e as Error).message)); } finally { setBusy(false); } };
  const load = useCallback(() => act(async () => setDesc(await ciApi.call("enterprise_describe", {}))), []);
  useEffect(() => { load(); }, [load]);
  const fresh = useFreshness([stampOf(desc)?.digest, stampOf(found)?.digest, stampOf(walk?.out)?.digest]);
  const st = (o: CallOut | null | undefined) => { const d = stampOf(o)?.digest; return d ? fresh.map[d] : undefined; };

  const d: R = desc?.ok ? desc.result || {} : {};
  return (
    <IntelShell title="Deep Core" subtitle="What Starlane understands about the enterprise" err={err || (desc && !desc.ok ? `${desc.error?.code}: ${desc.error?.message}` : null)}>
      {!desc ? <SkeletonRows rows={3} height={100} /> : desc.ok && (
        <>
          <Card style={{ padding: 18, marginBottom: 12 }}>
            <div style={{ fontFamily: V.serif, fontSize: 18, marginBottom: 8 }}>{txt(d.company)} · {String(d.status).toLowerCase().replace(/_/g, " ")}</div>
            <StatTiles items={Object.entries(d.entity_counts || {}).slice(0, 8).map(([k, v]) => ({ label: k.replace(/_/g, " "), value: String(v) }))} />
            <div style={{ fontSize: 13, fontWeight: 600, margin: "14px 0 6px" }}>Exports and their confirmed meaning</div>
            <TableHead columns={["File", "Role", "Columns confirmed", "Still open"]} template="1.2fr 1fr 2.4fr 1fr" />
            {(d.files || []).map((f: R) => (
              <div key={f.file} style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 2.4fr 1fr", fontSize: 12.5, padding: "6px 0", borderTop: `1px solid ${V.divider}` }}>
                <Mono size={12}>{f.file}</Mono><span>{f.role} <span style={{ color: V.tertiary }}>({String(f.role_status || "").toLowerCase()})</span></span><span style={{ overflowWrap: "anywhere" }}>{(f.confirmed || []).join(", ")}</span><span style={{ color: (f.open || []).length ? V.warning : V.tertiary }}>{(f.open || []).join(", ") || "none"}</span>
              </div>
            ))}
            <div style={{ fontSize: 13, fontWeight: 600, margin: "14px 0 6px" }}>Relationships between exports</div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>{(d.relationships || []).map((r: string) => <li key={r}><Mono size={12}>{r}</Mono></li>)}</ul>
            {(d.limitations || []).length > 0 && <><div style={{ fontSize: 13, fontWeight: 600, margin: "14px 0 6px" }}>Limitations Starlane states about itself</div><ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>{(d.limitations as string[]).map((l) => <li key={l}>{l}</li>)}</ul></>}
            <FreshnessStrip stamp={stampOf(desc)} status={st(desc)} checkedAt={fresh.checkedAt} onRecalculate={load} busy={busy} testId="freshness-describe" />
          </Card>

          <Card style={{ padding: 18, marginBottom: 12 }}>
            <div style={{ fontFamily: V.serif, fontSize: 18, marginBottom: 8 }}>Find an entity and walk its relationships</div>
            <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) act(async () => { setWalk(null); setFound(await ciApi.call("enterprise_search", { query: q.trim().slice(0, 100), limit: 10 })); }); }} style={{ display: "flex", gap: 8 }}>
              <input aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, supplier, item, order or PO" style={{ flex: 1, fontSize: 13, padding: "6px 10px", border: `1px solid ${V.divider}`, borderRadius: 6 }} />
              <Button small disabled={busy} type="submit">Search</Button>
            </form>
            {found && !found.ok && <div style={{ fontSize: 12.5, color: V.tertiary, marginTop: 8 }}>{found.error?.code}: {found.error?.message}</div>}
            {found?.ok && (found.result?.results || []).map((r: R) => (
              <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, padding: "6px 0", borderTop: `1px solid ${V.divider}` }}>
                <span style={{ color: V.tertiary, width: 90 }}>{r.type}</span><span style={{ flex: 1 }}>{txt(r.label)}{r.sku ? ` (${r.sku})` : ""}</span>
                <Button small disabled={busy} onClick={() => act(async () => setWalk({ label: txt(r.label), out: await ciApi.call("enterprise_get_relationships", { entity_id: r.id, depth: 2 }) }))}>Relationships</Button>
              </div>
            ))}
            {walk && (
              <div data-testid="relationships" style={{ marginTop: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Relationships of {walk.label}</div>
                {!walk.out.ok ? <div style={{ fontSize: 12.5, color: V.tertiary }}>{walk.out.error?.code}: {walk.out.error?.message}</div> : (
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>
                    {(walk.out.result?.edges || []).slice(0, 40).map((e: R, i: number) => { const lab = (id: string) => { const n = (walk.out.result?.nodes || []).find((x: R) => x.id === id); return n ? `${txt(n.label)} (${n.type}${n.sku ? `, ${n.sku}` : ""})` : id; }; return <li key={i}>{lab(e.from)} <b style={{ color: V.secondary }}>{String(e.type).toLowerCase()}</b> {lab(e.to)} <span style={{ color: V.tertiary }}>· {String(e.basis || "").toLowerCase().replace(/_/g, " ")}</span></li>; })}
                    {(walk.out.result?.edges || []).length === 0 && <li>No relationships returned.</li>}
                  </ul>
                )}
                <FreshnessStrip stamp={stampOf(walk.out)} status={st(walk.out)} checkedAt={fresh.checkedAt} testId="freshness-relationships" />
              </div>
            )}
          </Card>
        </>
      )}
    </IntelShell>
  );
}
