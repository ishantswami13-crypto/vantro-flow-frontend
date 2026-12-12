"use client";

// Freshness on every consequential result (Ascension). A result carries the
// workspace version and digest it was computed on, the server's calculation
// time and an audit reference. useFreshness asks the server
// (GET /intelligence/freshness) whether those digests are still current:
// when the page mounts, every 20 s while visible, and when the tab regains
// focus. There is no push channel: the status is as of the last check, which
// the strip shows. A STALE result is labelled prominently and offers a
// recalculation; it is never presented as current.

import { useCallback, useEffect, useRef, useState } from "react";
import { V, Mono, Button } from "@/components/v32/ui";
import { ciApi, type FreshnessResult } from "@/lib/companyIntelligence";

export interface Stamp { version?: number | null; digest?: string | null; as_of?: string | null; computed_at?: string | null; audit_ref?: string | null; scopes?: string[]; space?: { attribute: string; values: string[] } | null }

export function stampOf(out: { version?: number; computed_at?: string; scopes?: string[]; space?: unknown; result?: Record<string, unknown>; error?: Record<string, unknown> } | null | undefined): Stamp | null {
  if (!out) return null;
  const r = (out.result || {}) as Record<string, unknown>;
  return { version: out.version ?? null, digest: (r.workspace_digest as string) || null, as_of: (r.as_of as string) || null, computed_at: out.computed_at || null, audit_ref: (r.audit_ref as string) || ((out.error || {}) as Record<string, unknown>).audit_ref as string || null, scopes: out.scopes, space: (out.space as Stamp["space"]) || null };
}

export function useFreshness(digests: (string | null | undefined)[], intervalMs = 20000) {
  const list = [...new Set(digests.filter((d): d is string => !!d && /^[0-9a-f]{16}$/.test(d)))];
  const key = list.join(",");
  const [map, setMap] = useState<Record<string, FreshnessResult>>({});
  const [current, setCurrent] = useState<{ version: number; digest: string } | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const check = useCallback(async () => {
    if (!key || busy.current) return;
    busy.current = true;
    try {
      const f = await ciApi.freshness(key.split(","));
      setMap(Object.fromEntries(f.results.map((r) => [r.digest, r])));
      setCurrent(f.current); setCheckedAt(f.checked_at); setError(null);
    } catch (e) { setError((e as Error).message); } finally { busy.current = false; }
  }, [key]);
  useEffect(() => {
    check();
    const t = setInterval(() => { if (document.visibilityState === "visible") check(); }, intervalMs);
    const onFocus = () => check();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, [check, intervalMs]);
  return { map, current, checkedAt, error, check };
}

const fmtTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—");

/** The strip under a result. status comes from useFreshness(...).map[digest]. */
export function FreshnessStrip({ stamp, status, checkedAt, evidence, assumptions, onRecalculate, busy, testId }: {
  stamp: Stamp | null; status?: FreshnessResult; checkedAt?: string | null; evidence?: number; assumptions?: number; onRecalculate?: () => void; busy?: boolean; testId?: string;
}) {
  if (!stamp) return null;
  const st = status?.status || "CHECKING";
  const stale = st === "STALE" || st === "UNKNOWN";
  return (
    <div data-testid={testId || "freshness"} data-status={st} style={{ marginTop: 10, fontSize: 11.5, lineHeight: 1.6, color: V.tertiary, borderTop: `1px solid ${V.divider}`, paddingTop: 8 }}>
      {stale && (
        <div role="alert" data-testid="stale-banner" style={{ background: "rgba(166,79,75,0.09)", border: "1px solid rgba(166,79,75,0.35)", color: V.critical, borderRadius: 6, padding: "8px 10px", marginBottom: 8, fontSize: 12.5 }}>
          <b>{st === "STALE" ? "Out of date." : "Cannot confirm this is current."}</b>{" "}
          {st === "STALE" ? <>Computed on version {status?.version}; the business data has changed since ({(status?.changes_since || []).map((c) => `v${c.version}: ${c.note}`).join("; ")}). Do not act on these figures.</> : <>{status?.note}</>}
          {onRecalculate && <span style={{ marginLeft: 8 }}><Button small disabled={busy} onClick={onRecalculate}>Recalculate on the current version</Button></span>}
          <div style={{ fontSize: 11.5, marginTop: 4, color: V.secondary }}>Copies of this result already shared with people or external AI tools are not recalled by Starlane.</div>
        </div>
      )}
      <span style={{ color: st === "CURRENT" ? V.positive : stale ? V.critical : V.tertiary, fontWeight: 600 }}>{st === "CURRENT" ? "Current" : st === "CHECKING" ? "Checking freshness" : st === "STALE" ? "Stale" : "Unknown"}</span>
      {" · "}version <Mono size={11.5} color={V.tertiary}>{stamp.version ?? "—"}</Mono>
      {" · "}digest <Mono size={11.5} color={V.tertiary}>{stamp.digest || "—"}</Mono>
      {" · "}data as of {stamp.as_of || "—"}
      {" · "}calculated {fmtTime(stamp.computed_at)}
      {checkedAt && <> · checked {fmtTime(checkedAt)}</>}
      {typeof evidence === "number" && <> · {evidence} evidence reference{evidence === 1 ? "" : "s"}</>}
      {typeof assumptions === "number" && <> · {assumptions} assumption{assumptions === 1 ? "" : "s"}</>}
      {stamp.audit_ref && <> · audit <Mono size={11.5} color={V.tertiary}>{stamp.audit_ref}</Mono></>}
      {stamp.scopes && <> · your access: {stamp.scopes.join(", ")}</>}
      {stamp.space && <> · Space: {stamp.space.attribute} = {stamp.space.values.join(", ")}</>}
    </div>
  );
}
