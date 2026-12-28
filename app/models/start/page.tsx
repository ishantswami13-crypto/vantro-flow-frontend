"use client";

// A first inventory in minutes: tick the models you use from a list of ones
// that digital lenders often have. They are added as drafts to confirm.

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { NeedsLevel } from "@/components/models/level";
import { ErrorLine, LoadProblem, ModelsShell, groupBy } from "@/components/models/ui";
import { can, count, modelsApi, useOverview } from "@/lib/modelInventory";

type Pick = { type: string; source: string; vendor: string; owner: string };

export default function StartPage() {
  const q = useQuery({ queryKey: ["model-inventory-starter"], queryFn: modelsApi.starter, retry: 1, gcTime: 0 });
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Record<string, Pick>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const access = useOverview().data?.access;
  const d = q.data, n = Object.keys(picked).length;
  const toggle = (key: string, source: string | null) => setPicked((p) => { const { [key]: was, ...rest } = p; return was ? rest : { ...p, [key]: { type: "", source: source || "", vendor: "", owner: "" } }; });
  const set = (key: string, k: keyof Pick, v: string) => setPicked((p) => ({ ...p, [key]: { ...p[key], [k]: v } }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.addStarter(Object.entries(picked).map(([key, v]) => ({ key, type: v.type, source: v.source, owner: v.owner, vendor: v.source === "In-house" ? "" : v.vendor })));
      qc.invalidateQueries({ queryKey: ["model-inventory"] }); qc.invalidateQueries({ queryKey: ["model-inventory-vendors"] });
      setDone(r.added); window.scrollTo(0, 0);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <ModelsShell title="Pick your models" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Tick what you use, including what you buy. This is our own list of common models, so add any that are missing afterwards.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {done !== null && (
        <section className="mi-card" role="status" style={{ maxWidth: 860 }}>
          <h2 className="mi-h2">{count(done, "model")} added</h2>
          <p className="mi-text" style={{ marginTop: 8 }}>Each one is marked &quot;To confirm&quot;. Next, say which of them already run. Then score them, several at once.</p>
          <div className="mi-buttons"><Link href="/models/in-use" className="sp-go">Say which already run</Link><Link href="/models" className="sp-btn">See the inventory</Link><Link href="/models/new" className="sp-btn">Add one that was not listed</Link></div>
        </section>
      )}
      {access && !can(access, "Editor") && <NeedsLevel access={access} need="Editor" what="add models" />}
      {d && done === null && can(access, "Editor") && (
        <form onSubmit={save} className="mi-card" style={{ maxWidth: 860 }}>
          {groupBy(d.list, (s) => s.area).map(([area, list]) => (
            <fieldset key={area} className="mi-factor">
              <legend>{area}</legend>
              <div style={{ clear: "both" }}>
                {list.map((s) => {
                  const p = picked[s.key];
                  return (
                    <div key={s.key} className="mi-pick">
                      <label><input type="checkbox" checked={!!p || s.have} disabled={s.have} onChange={() => toggle(s.key, s.source)} /><span><b>{s.name}</b><span className="mi-soft">{s.have ? "Already on your list." : s.use}</span></span></label>
                      {p && (
                        <div className="mi-form mi-three" role="group" aria-label={s.name}>
                          {!s.type && s.key !== "policy" && <div className="mi-field"><label htmlFor={`typ-${s.key}`}>How it works</label><select id={`typ-${s.key}`} value={p.type} onChange={(e) => set(s.key, "type", e.target.value)}><option value="">Not sure yet</option>{d.types.map((x) => <option key={x}>{x}</option>)}</select></div>}
                          <div className="mi-field"><label htmlFor={`src-${s.key}`}>Where it came from</label><select id={`src-${s.key}`} value={p.source} onChange={(e) => set(s.key, "source", e.target.value)}><option value="">Not set</option>{d.sources.map((x) => <option key={x}>{x}</option>)}</select></div>
                          {p.source !== "In-house" && <div className="mi-field"><label htmlFor={`ven-${s.key}`}>Company it comes from</label><input id={`ven-${s.key}`} value={p.vendor} maxLength={300} onChange={(e) => set(s.key, "vendor", e.target.value)} /></div>}
                          <div className="mi-field"><label htmlFor={`own-${s.key}`}>Who answers for it</label><input id={`own-${s.key}`} value={p.owner} maxLength={300} onChange={(e) => set(s.key, "owner", e.target.value)} /></div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <div className="mi-scorebar"><span className="mi-soft" role="status">{n ? `${count(n, "model")} chosen` : "Nothing chosen yet"}</span><ErrorLine>{err}</ErrorLine><button type="submit" className="sp-go" disabled={!n || busy}>{busy ? "Adding…" : "Add to the inventory"}</button></div>
        </form>
      )}
    </ModelsShell>
  );
}
