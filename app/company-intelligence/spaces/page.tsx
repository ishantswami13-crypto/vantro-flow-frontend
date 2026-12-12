"use client";

// Spaces: record-level access for intelligence. A Space binds a TEAM to the
// records whose attribute (for example "Region Desk") has one of the chosen
// values. It is an authorization boundary enforced on the server for every
// intelligence call a team member makes. It is not a way of grouping
// companies, and it does not limit owners or admins. A member who belongs to
// no bound team is not limited; a member in two Spaces bound to different
// attributes sees nothing rather than too much.

import { useCallback, useEffect, useState } from "react";
import { V, Card, Button, Mono, SkeletonRows } from "@/components/v32/ui";
import { IntelShell } from "@/components/intelligence/IntelShell";
import { ciApi, CiError, type SpacesInfo } from "@/lib/companyIntelligence";

export default function SpacesPage() {
  const [info, setInfo] = useState<SpacesInfo | null>(null);
  const [teams, setTeams] = useState<{ id: string; name: string; memberCount?: number }[]>([]);
  const [team, setTeam] = useState("");
  const [attr, setAttr] = useState("");
  const [vals, setVals] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (f: () => Promise<void>) => { setBusy(true); setErr(null); setOk(null); try { await f(); } catch (e) { setErr(e instanceof CiError ? (e.status === 403 ? "Only an owner or admin who can manage teams can change Spaces." : e.message) : String((e as Error).message)); } finally { setBusy(false); } };
  const load = useCallback(() => act(async () => {
    const s = await ciApi.spaces();
    setInfo(s);
    if (s.options[0] && !attr) setAttr(s.options[0].attribute);
    try { setTeams((await ciApi.teams()).teams); } catch { setTeams([]); }
  }), [attr]);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info) return <IntelShell title="Spaces" subtitle="Loading" err={err}><SkeletonRows rows={3} height={80} /></IntelShell>;
  const opt = info.options.find((o) => o.attribute === attr);
  const bound = new Map(info.spaces.map((s) => [s.team_id, s]));

  return (
    <IntelShell title="Spaces" subtitle="Which records each team's intelligence can see" err={err}>
      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div data-testid="spaces-enforcement" style={{ fontSize: 13, lineHeight: 1.6 }}>
          <b>What a Space is.</b> {info.enforcement} It is checked on the server on every intelligence call, including agent runs, and a request cannot widen it.
          <div style={{ color: V.secondary, marginTop: 4 }}><b>What it is not.</b> It is not a folder or a way of grouping companies, and a team member who is in no bound team is not limited.</div>
        </div>
        <div style={{ fontSize: 12.5, color: V.tertiary, marginTop: 8 }}>Your own Space: {info.mine ? `${info.mine.attribute} = ${info.mine.values.join(", ")} (teams: ${info.mine.teams.join(", ")})` : "none (you are not limited)"}</div>
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={{ fontFamily: V.serif, fontSize: 18, marginBottom: 8 }}>Teams and their Spaces</div>
        {teams.length === 0 && <div style={{ fontSize: 13, color: V.tertiary }}>No teams yet. Create teams in Organization, then bind them here.</div>}
        {teams.map((t) => {
          const b = bound.get(t.id);
          return (
            <div key={t.id} data-testid="space-row" style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13, padding: "8px 0", borderTop: `1px solid ${V.divider}` }}>
              <div style={{ flex: 1 }}><b>{t.name}</b> <span style={{ color: V.tertiary }}>· {t.memberCount ?? "?"} member(s)</span></div>
              <div style={{ flex: 2 }}>{b ? <><Mono size={12}>{b.attribute}</Mono> = {b.values.join(", ")}</> : <span style={{ color: V.tertiary }}>not bound: members see every record</span>}</div>
              {b && <Button small disabled={busy} onClick={() => act(async () => { await ciApi.unbindSpace(t.id); setOk(`Removed the Space from ${t.name}. Its members are no longer limited.`); await load(); })}>Remove</Button>}
            </div>
          );
        })}
      </Card>

      <Card style={{ padding: 18, marginBottom: 12 }}>
        <div style={{ fontFamily: V.serif, fontSize: 18, marginBottom: 8 }}>Bind a team to records</div>
        {info.options.length === 0 ? <div style={{ fontSize: 13, color: V.tertiary }}>No record attribute is available yet. Import the exports first.</div> : (
          <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
            <label>Team{" "}
              <select value={team} onChange={(e) => setTeam(e.target.value)} style={{ marginLeft: 6 }}>
                <option value="">Choose a team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label>Attribute{" "}
              <select value={attr} onChange={(e) => { setAttr(e.target.value); setVals([]); }} style={{ marginLeft: 6 }}>
                {info.options.map((o) => <option key={o.attribute} value={o.attribute}>{o.attribute} (from {o.table}, per {o.applies})</option>)}
              </select>
            </label>
            <div>Values{" "}
              {(opt?.values || []).map((v) => (
                <label key={v} style={{ marginRight: 12 }}><input type="checkbox" checked={vals.includes(v)} onChange={(e) => setVals(e.target.checked ? [...vals, v] : vals.filter((x) => x !== v))} /> {v}</label>
              ))}
            </div>
            <div><Button primary disabled={busy || !team || !attr || vals.length === 0} onClick={() => act(async () => { await ciApi.bindSpace(team, attr, vals); setOk("Saved. The team's next intelligence call is limited to these records."); setVals([]); await load(); })}>Save Space</Button></div>
          </div>
        )}
        {ok && <div role="status" style={{ fontSize: 12.5, color: V.positive, marginTop: 8 }}>{ok}</div>}
      </Card>
    </IntelShell>
  );
}
