"use client";

// Model inventory: every model a lender relies on, its risk tier, what is
// missing from its record and what needs fixing. Filters live in the address
// so that the gap tracker can link to exactly the models it is talking about.

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PillSelect, downloadCsv } from "@/components/command/Charts";
import { DemoButton } from "@/components/models/demo";
import { FirstSteps } from "@/components/models/first";
import { DownloadButton, ErrorLine, LoadProblem, ModelRow, ModelRowHead, ModelsShell } from "@/components/models/ui";
import { can, count, csvCell as guard, useOverview, useWaitingCount, type Model } from "@/lib/modelInventory";

/** Scored here, and not what the lender's own list says. */
const otherTier = (m: Model) => !!m.claimed_tier && ["High", "Medium", "Low"].includes(m.tier) && m.claimed_tier !== m.tier;

export default function ModelsPage() {
  return <Suspense><Inventory /></Suspense>;
}

/** The products and partners that a model works for, one by one. */
const usedFor = (m: Model) => (m.used_for || "").split(/[,;\n]/).map((x) => x.trim()).filter((x) => x && x !== "Not public");

function Inventory() {
  const q = useOverview();
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("q") || "";
  const [text, setText] = useState(asked);
  // Only an address that this page did not write itself changes what is typed.
  const wrote = useRef(asked);
  useEffect(() => { if (asked !== wrote.current) { wrote.current = asked; setText(asked); } }, [asked]);
  const [err, setErr] = useState<string | null>(null);
  const f = { status: params.get("status") || "", tier: params.get("tier") || "", type: params.get("type") || "", missing: params.get("missing") || "", attention: params.get("attention") || "", own: params.get("own") || "", used: params.get("used") || "", sort: params.get("sort") || "" };
  const set = (next: Partial<typeof f>) => {
    const p = new URLSearchParams(Object.entries({ ...f, q: text.trim(), ...next }).filter(([, v]) => v));
    router.replace(p.size ? `/models?${p}` : "/models", { scroll: false });
  };
  useEffect(() => {
    if (text.trim() === wrote.current) return;
    const t = setTimeout(() => { wrote.current = text.trim(); set({}); }, 400);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Back to the inventory" on a model returns to this very list.
  useEffect(() => { try { sessionStorage.setItem("halvor_model_list", window.location.search); } catch { /* private window */ } }, [params]);
  const d = q.data, waits = useWaitingCount(!!d?.models.length);

  const shown = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const wanted = f.attention.split(",").filter(Boolean);
    const TIER: Record<string, number> = { High: 0, "Not scored": 1, Medium: 2, Low: 3 }, todo = (m: Model) => m.missing.length + m.attention.length;
    const list = (d?.models || []).filter((m) =>
      (!f.status || m.status === f.status) && (!f.type || m.model_type === f.type)
      && (!f.tier || (f.tier === "unapproved" ? !m.tier_approved && m.tier !== "Not scored" : m.tier === f.tier) && m.status !== "Decommissioned")
      && (!f.own || otherTier(m)) && (!f.used || usedFor(m).some((x) => x.toLowerCase() === f.used.toLowerCase()))
      && (!f.missing || (f.missing === "any" ? m.missing.length > 0 : m.missing.includes(f.missing) && m.status !== "Decommissioned"))
      && (!f.attention || (f.attention === "any" ? m.attention.length > 0 : m.attention.some((a) => wanted.includes(a))))
      && words.every((w) => [m.name, m.model_ref, m.owner, m.vendor, m.business_area, m.used_for, m.intended_use, m.developer, m.validator].some((v) => v?.toLowerCase().includes(w))));
    return f.sort === "tier" ? [...list].sort((a, b) => (TIER[a.tier] ?? 4) - (TIER[b.tier] ?? 4) || todo(b) - todo(a)) : f.sort === "todo" ? [...list].sort((a, b) => todo(b) - todo(a)) : f.sort === "name" ? [...list].sort((a, b) => a.name.localeCompare(b.name)) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, text, params]);

  const exportCsv = () => d && downloadCsv(`model-inventory-${d.today}`, [...d.lists.fields.map((x) => x.heading), "Risk tier", "Tier in your own list", "Tier approved by", "Missing fields", "Points to fix"],
    shown.map((m) => [...d.lists.fields.map((x) => guard(m[x.key])), m.tier, m.claimed_tier || "", guard(m.tier_approved ? m.decision?.decided_by : ""), m.missing.join("; "), m.attention.join("; ")]));

  const actions = d && d.models.length > 0 && (
    <>
      <DownloadButton what="report" onError={setErr}>Board report (PDF)</DownloadButton>
      {can(d.access, "Editor") && <Link href="/models/import" className="sp-btn">Import</Link>}
      {can(d.access, "Editor") && <Link href="/models/new" className="sp-go">Add a model</Link>}
    </>
  );
  const s = d?.summary, raw = (d?.models || []).filter((m) => m.status !== "Decommissioned" && m.tier === "Not scored" && m.claimed_tier === "High").length, differ = (d?.models || []).filter(otherTier).length;
  const filtered = !!(text || f.status || f.tier || f.type || f.missing || f.attention || f.own || f.used);
  const uses = [...new Map((d?.models || []).flatMap(usedFor).map((x) => [x.toLowerCase(), x])).values()].sort((a, b) => a.localeCompare(b));
  const stat = (n: number, label: string, on: boolean, next: Partial<typeof f>) => (
    <button type="button" className="mi-stat" aria-pressed={on} onClick={() => set(on ? { tier: "", missing: "", attention: "", own: "" } : { status: "", type: "", tier: "", missing: "", attention: "", own: "", ...next })}><b>{n}</b><span>{label}</span></button>
  );

  return (
    <ModelsShell title="Model inventory" actions={actions} note="Every model you rely on, how risky it is, who answers for it, and whether you can switch it off.">
      <ErrorLine>{err}</ErrorLine>
      {q.isLoading && <p className="mi-soft" role="status">Loading your inventory…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}

      {d && d.models.length === 0 && !can(d.access, "Editor") && (
        <section className="mi-card">
          <h2 className="mi-h2">Nothing is on the list yet</h2>
          <p className="mi-text" style={{ marginTop: 6 }}>You can look at everything here, but not change it. An Editor of your team adds models or imports a list. <Link href="/models/team" className="sp-link">See who is in the team</Link>.</p>
          <div className="mi-buttons" style={{ marginTop: 12 }}><DemoButton>See it filled in, with a made-up lender</DemoButton></div>
        </section>
      )}
      {d && d.models.length === 0 && can(d.access, "Editor") && (
        <section className="mi-card">
          <h2 className="mi-h2">Start your inventory</h2>
          <p className="mi-text" style={{ marginTop: 6 }}>Begin with the models that decide who gets a loan, at what price, and who is called about a late payment. Bought models count too, such as credit bureau scores and fraud scores.</p>
          <p className="mi-soft" style={{ marginTop: 6 }}>Not sure where you stand? <Link href="/models/readiness" className="sp-link">Take the quick RBI check</Link>.{!d.member && !d.demo && <> Were you given a code? <Link href="/models/team#mi-join-h" className="sp-link">Join your team</Link>.</>}</p>
          <div className="mi-buttons" style={{ marginTop: 12 }}><DemoButton>See it filled in, with a made-up lender</DemoButton></div>
          <div className="mi-item mi-row"><div style={{ maxWidth: 560 }}><h3 className="mi-h2" style={{ fontSize: 14 }}>Quickest: pick from a list</h3><p className="mi-soft">Twenty models that digital lenders often use. Tick yours, and they are on your list as drafts to confirm.</p></div><Link href="/models/start" className="sp-go">Pick your models</Link></div>
          <div className="mi-start">
            <div><h3 className="mi-h2" style={{ fontSize: 14 }}>Fill in the workbook</h3><p className="mi-soft">Send it to the teams that own the models. It works in Excel, offline.</p><DownloadButton what="template" onError={setErr}>Download the template</DownloadButton></div>
            <div><h3 className="mi-h2" style={{ fontSize: 14 }}>Import what you have</h3><p className="mi-soft">A filled-in template, or a CSV. You see every change before it is saved.</p>{can(d.access, "Editor") && <Link href="/models/import" className="sp-btn">Import a file</Link>}</div>
            <div><h3 className="mi-h2" style={{ fontSize: 14 }}>Add one by hand</h3><p className="mi-soft">Only an ID and a name are needed to begin.</p><Link href="/models/new" className="sp-btn">Add a model</Link></div>
          </div>
        </section>
      )}

      {d && s && d.models.length > 0 && (
        <>
          <div className="mi-stats">
            {stat(s.byTier.High, raw ? `High risk, and ${raw} more by your own list, not scored yet` : s.byTier["Not scored"] ? `High risk, and ${s.byTier["Not scored"]} not scored yet` : "High risk", f.tier === "High", { tier: "High" })}
            {stat(s.attention["Tier not approved by the risk team"], "Tiers waiting for approval", f.tier === "unapproved", { tier: "unapproved" })}
            {stat(s.withMissing, `With something missing, ${count(s.missingFields, "empty field")} in all`, f.missing === "any", { missing: "any" })}
            {stat(s.withAttention, "With points to fix", f.attention === "any", { attention: "any" })}
          </div>

          {waits > 0 && <p className="mi-text"><Link href="/models/waiting" className="sp-link" style={{ fontSize: "inherit" }}>{count(waits, "decision or task waits", "decisions and tasks wait")} for you</Link></p>}

          {!filtered && <FirstSteps onError={setErr} />}

          {s.limits.some((l) => l.over) && (
            <details className="mi-card mi-how">
              <summary><h2 className="mi-h2">Over your limits</h2><span className="mi-soft">{s.limits.filter((l) => l.over).map((l) => `${l.name.replace(/^Live models /, "")} ${Math.round(l.now * 100)}%`).join(", ")}</span></summary>
              {s.limits.filter((l) => l.over).map((l) => (
                <p key={l.key} className="mi-text" style={{ marginTop: 8 }}>{l.name}{l.vendor ? ` (${l.vendor})` : ""}: <b className="mi-bad" style={{ fontWeight: 500 }}>{Math.round(l.now * 100)}%</b>, {l.count} of {l.of}. {l.in_settings === undefined ? `Your limit is ${Math.round(l.limit * 100)}%.` : `The limit in your policy is ${Math.round(l.limit * 100)}%. Settings says ${Math.round(l.in_settings * 100)}%, and the stricter one counts.`}{l.note && ` ${l.note.charAt(0).toUpperCase()}${l.note.slice(1)}.`}</p>
              ))}
            </details>
          )}

          <div className="mi-filters">
            <input className="mi-search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, owner, vendor or use" aria-label="Search the inventory" />
            <PillSelect label="Status" value={f.status} onChange={(v) => set({ status: v })} options={[{ value: "", label: "Any status" }, ...d.lists.status.map((v) => ({ value: v, label: v }))]} />
            <PillSelect label="Risk tier" value={f.tier} onChange={(v) => set({ tier: v })} options={[{ value: "", label: "Any tier" }, ...[...d.lists.tiers, "Not scored"].map((v) => ({ value: v, label: v })), { value: "unapproved", label: "Waiting for approval" }]} />
            <PillSelect label="Missing field" value={f.missing} onChange={(v) => set({ missing: v })} options={[{ value: "", label: "Missing: any or none" }, { value: "any", label: "Something missing" }, ...d.lists.missing.filter((k) => s.missing[k]).map((k) => ({ value: k, label: `No ${k.toLowerCase()} (${s.missing[k]})` }))]} />
            <PillSelect label="Point to fix" value={f.attention} onChange={(v) => set({ attention: v })} options={[{ value: "", label: "To fix: any or none" }, { value: "any", label: "Something to fix" }, ...(f.attention.includes(",") ? [{ value: f.attention, label: f.attention.split(",").join(" or ") }] : []), ...d.lists.checks.filter((k) => s.attention[k]).map((k) => ({ value: k, label: `${k} (${s.attention[k]})` }))]} />
            {uses.length > 0 && <PillSelect label="Used for" value={f.used} onChange={(v) => set({ used: v })} options={[{ value: "", label: "Used for: anything" }, ...uses.map((x) => ({ value: x, label: x }))]} />}
            <PillSelect label="Order" value={f.sort} onChange={(v) => set({ sort: v })} options={[{ value: "", label: "In your order" }, { value: "tier", label: "Riskiest first" }, { value: "todo", label: "Most to do first" }, { value: "name", label: "By name" }]} />
          </div>

          {(differ > 0 || f.own) && <p className="mi-soft">{count(differ, "model has", "models have")} a different tier here than in your own list. <button type="button" className="sp-link" onClick={() => set({ own: f.own ? "" : "differs" })}>{f.own ? "Show all models" : "Show them"}</button></p>}
          <div id="mi-list" className="mi-row" style={{ marginBottom: -8 }}>
            <span className="mi-soft" role="status">{filtered ? `${shown.length} of ${count(d.models.length, "entry", "entries")}` : count(d.models.length, "entry", "entries")}{s.rules > 0 && !filtered ? `, of which ${count(s.rules, "is a fixed rule", "are fixed rules")}` : ""}{f.type ? `, ${f.type} only` : ""}{filtered && <> · <button type="button" className="sp-link" onClick={() => { setText(""); router.replace(f.sort ? `/models?sort=${f.sort}` : "/models", { scroll: false }); }}>Clear filters</button></>}</span>
            <span className="flex gap-4 flex-wrap">{can(d.access, "Editor") && <Link href="/models/many" className="sp-link">Change several at once</Link>}<Link href="/models/compare" className="sp-link">Since the last meeting</Link><Link href="/models/as-of" className="sp-link">See a past date</Link><button type="button" className="sp-link" onClick={exportCsv}>Download this list (CSV)</button><DownloadButton what="partner" arg={f.used} plain onError={setErr}>{f.used ? `Summary for ${f.used} (PDF)` : "Summary for investors and partners (PDF)"}</DownloadButton></span>
          </div>
          <div className="mi-table">
            <ModelRowHead />
            {shown.map((m) => <ModelRow key={m.id} m={m} />)}
            {shown.length === 0 && <div className="mi-empty">No model matches these filters.</div>}
          </div>
        </>
      )}
    </ModelsShell>
  );
}
