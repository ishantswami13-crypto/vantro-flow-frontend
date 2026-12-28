"use client";

// RBI gap tracker: one line per requirement in the guidance, with its
// paragraph, an owner, a due date, the evidence, and what the inventory shows
// about it right now.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { DownloadButton, ErrorLine, Labelled, LoadProblem, ModelsShell, SavedNames, groupBy } from "@/components/models/ui";
import { BehindGap } from "@/components/models/proof";
import { arrive, partInAddress } from "@/lib/arrive";
import { can, count, day, modelsApi, type Gap, type GapTotals, type InspectorGroup } from "@/lib/modelInventory";

// The server's own answer, the same one that the evidence report prints.
const open = (g: Gap) => g.state === "Open";
const VIEWS: { key: string; label: string; keep: (g: Gap, today: string) => boolean }[] = [
  { key: "all", label: "All", keep: () => true },
  { key: "open", label: "Open", keep: open },
  { key: "overdue", label: "Overdue", keep: (g, t) => open(g) && !!g.due_on && g.due_on < t },
  { key: "owner", label: "No owner", keep: (g) => open(g) && !g.owner },
  { key: "clash", label: "Marked Done, points still open", keep: (g) => !!g.clash },
  { key: "done", label: "Done or not applicable", keep: (g) => !open(g) },
];
const tone = (c: string) => (c === "Done" || c === "On time" ? "is-good" : c === "Overdue" || c === "No evidence" || c === "Say why" || c === "Points still open" ? "is-bad" : "");

export default function GapsPage() {
  const q = useQuery({ queryKey: ["model-inventory-gaps"], queryFn: modelsApi.gaps, retry: 1 });
  const [view, setView] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const d = q.data;
  const v = VIEWS.find((x) => x.key === view)!;
  // A link to one requirement opens it: /models/gaps#contracts, or ?gap=contracts from the demo tour.
  const ready = !!d;
  useEffect(() => {
    const at = (new URLSearchParams(window.location.search).get("gap") || partInAddress() || "").replace(/^mi-gap-/, "");
    if (ready && at && document.getElementById(`mi-gap-${at}`)) { setView("all"); setEditing(at); arrive(`mi-gap-${at}`); }
  }, [ready]);
  const shown = (d?.gaps || []).filter((g) => v.keep(g, d!.today) || g.key === editing);

  return (
    <ModelsShell title="RBI check" actions={<><DownloadButton what="report" onError={setErr}>Board report (PDF)</DownloadButton>{can(d?.access, "Editor") && <DownloadButton what="pack" onError={setErr}>Report with its files (zip)</DownloadButton>}<DownloadButton what="evidence" primary onError={setErr}>RBI evidence report (PDF)</DownloadButton></>}
      note={<>Each requirement in the RBI guidance of 3 December 2026, in our words, with its paragraph. {d && <a href={d.rbi.url} target="_blank" rel="noopener noreferrer" className="sp-link" style={{ fontSize: "inherit" }}>Read the original</a>}</>}>
      <ErrorLine>{err}</ErrorLine>
      <SavedNames />
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && (
        <>
          <p className="mi-text">{d.totals.total - d.totals.open} of {d.totals.total} answered: {d.totals.shown} proved by what is on record, {d.totals.written} only in your team’s own words{d.totals.notApplicable ? `, ${d.totals.notApplicable} not applicable` : ""}. {d.totals.open} still open{d.totals.overdue ? <>, <span className="mi-bad">{d.totals.overdue} overdue</span></> : ""}{d.totals.noOwner ? `, ${d.totals.noOwner} with no owner` : ""}. The guidance gives no start date, so the due dates are yours to set.</p>
          <div className="mi-pills" role="group" aria-label="Show">{VIEWS.filter((x) => x.key !== "clash" || d.totals.clashes > 0).map((x) => <button data-leaves key={x.key} type="button" aria-pressed={view === x.key} onClick={() => { setView(x.key); setEditing(null); }}>{x.label} {d.gaps.filter((g) => x.keep(g, d.today)).length}</button>)}</div>
          {d.unconfirmed > 0 && <p className="mi-text"><span className="mi-bad">{count(d.unconfirmed, "entry is", "entries are")} not confirmed as live or not.</span> The lines about live models leave {d.unconfirmed === 1 ? "it" : "them"} out. <Link href="/models/in-use" className="sp-link" style={{ fontSize: "inherit" }}>Say which are in use</Link></p>}
          {can(d.access, "Editor") && (d.totals.noOwner > 0 || d.totals.noDueDate > 0) && <Assign totals={d.totals} />}
          <Inspector groups={d.inspector} />
          {groupBy(shown, (g) => g.area).map(([area, gaps]) => (
            <section key={area} aria-label={area}>
              <h2 className="mi-h3">{area}</h2>
              <div className="mi-table">{gaps.map((g) => <Row key={g.key} g={g} statuses={d.statuses} isOpen={editing === g.key} toggle={() => setEditing(editing === g.key ? null : g.key)} />)}</div>
            </section>
          ))}
          {shown.length === 0 && <div className="mi-table"><div className="mi-empty">Nothing here.</div></div>}
          <p className="mi-soft">This is our short version, not legal advice. Completing it does not by itself make a lender compliant. It covers the guidance on model risk only. Other RBI rules, such as those on digital lending, outsourcing, recovery and customer data, are not checked here. Where they differ, they come first (paragraph 5).</p>
        </>
      )}
    </ModelsShell>
  );
}

/** One owner and one date for every open requirement that has none. */
function Assign({ totals }: { totals: GapTotals }) {
  const qc = useQueryClient();
  const [on, setOn] = useState(false);
  if (!on) return <div><button type="button" className="sp-btn" onClick={() => setOn(true)}>Set one owner and date for all without one</button></div>;
  return (
    <section className="mi-card" style={{ maxWidth: 860 }} aria-label="One owner and date">
      <p className="mi-text">{totals.noOwner} open {totals.noOwner === 1 ? "requirement has" : "requirements have"} no owner, and {totals.noDueDate} no date. What somebody filled in already stays as it is. You can change each one afterwards.</p>
      <QuickForm submit="Set them" onCancel={() => setOn(false)} fields={[{ key: "owner", label: "Owner" }, { key: "due_on", label: "Due date", type: "date" }]}
        onSubmit={async (b) => { await modelsApi.assignGaps({ owner: b.owner, due_on: b.due_on }); await qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] }); qc.invalidateQueries({ queryKey: ["model-inventory"] }); setOn(false); }} />
    </section>
  );
}

function Row({ g, statuses, isOpen, toggle }: { g: Gap; statuses: string[]; isOpen: boolean; toggle: () => void }) {
  const head = useRef<HTMLButtonElement>(null), [said, setSaid] = useState("");
  // The form goes away, so the place on the page goes back to its line.
  const close = (saved: boolean) => { setSaid(saved ? "Saved" : ""); toggle(); head.current?.focus(); };
  return (
    <div className="mi-gap" id={`mi-gap-${g.key}`}>
      <button ref={head} type="button" data-leaves aria-expanded={isOpen} onClick={() => { setSaid(""); toggle(); }}>
        <span className="mi-para">Para {g.paragraph}</span>
        <span className="mi-ask">{g.ask}</span>
        <span className="mi-owner mi-soft">{g.owner || "No owner"}{g.due_on ? <><br />Due {day(g.due_on)}</> : ""}</span>
        <span className={`mi-check ${tone(g.check)}`}>{g.status !== "Not started" ? g.check : g.state === "Shown" ? "On record" : g.lines.length && g.key === "policy" ? "Partly on record" : "Not started"}</span>
      </button>
      {g.live && <p className="mi-gap-live">Your inventory shows: {g.live.filter && g.live.count > 0 ? <Link href={`/models?${new URLSearchParams(g.live.filter)}`} className={g.live.bad ? "mi-bad" : undefined}>{g.live.count} {g.live.text}</Link> : `${g.live.count} ${g.live.text}`}</p>}
      {g.clash && <p className="mi-gap-live mi-bad">{g.against ? "Marked not applicable, but your records show models that it applies to." : "Marked Done, but your records still show points open."} The evidence report says so too.</p>}
      {isOpen && g.lines.length > 0 && <div className="mi-gap-edit" style={{ paddingBottom: 8 }}><p className="mi-soft">What the evidence report says from your records</p><ul className="mi-plain-list">{g.lines.map((x) => <li key={x} className="mi-text">{x}</li>)}</ul>{g.key === "policy" && <Link href="/models/settings#policy" className="sp-link">Open the policy</Link>}</div>}
      {isOpen && <div className="mi-gap-edit" style={{ paddingBottom: 14 }}><BehindGap gapKey={g.key} /></div>}
      {isOpen && <Edit g={g} statuses={statuses} done={close} />}
      <span role="status" className="mi-soft mi-gap-said">{said}</span>
    </div>
  );
}

/** Found in the record itself. None of it is a fault: it is what an inspector asks first, so the lender has an answer ready. */
function Inspector({ groups }: { groups: InspectorGroup[] }) {
  const [on, setOn] = useState<string | null>(null);
  const n = groups.reduce((x, g) => x + g.rows.length, 0);
  return (
    <section className="mi-card" aria-labelledby="mi-insp-h">
      <h2 id="mi-insp-h" className="mi-h2">What an inspector will ask about</h2>
      <p className="mi-text" style={{ marginTop: 6 }}>{n ? "Found in your own records. None of it has to be wrong, but have an answer ready. The evidence report prints the same list." : "Nothing stands out in your records: no approval with only one sign-in behind it, and no late date, removed file or closed record to explain."}</p>
      {groups.map((g) => (
        <div key={g.key} className="mi-insp">
          <button type="button" aria-expanded={on === g.key} onClick={() => setOn(on === g.key ? null : g.key)}><span>{g.title}</span><span className="mi-count">{g.rows.length}</span></button>
          {on === g.key && <ul>{g.rows.map((r, i) => <li key={i}>{r.model && <><Link href={`/models/${r.model.id}`} style={{ fontWeight: 500 }}>{r.model.name}</Link>. </>}{r.text}{(r.who || r.on) && <span className="mi-soft" style={{ display: "block" }}>{[r.who && `signed in as ${r.who}`, r.on && day(r.on)].filter(Boolean).join(", ")}</span>}</li>)}</ul>}
        </div>
      ))}
    </section>
  );
}

function Edit({ g, statuses, done }: { g: Gap; statuses: string[]; done: (saved: boolean) => void }) {
  const qc = useQueryClient();
  // Only what was changed here is sent, with what stood there before, so a colleague's change is never undone.
  const [was] = useState({ status: g.status as string, owner: g.owner || "", due_on: g.due_on || "", missing: g.missing || "", evidence: g.evidence || "" });
  const [v, setV] = useState({ status: g.status, owner: g.owner || "", due_on: g.due_on || "", missing: g.missing || "", evidence: g.evidence || "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const changed = (Object.keys(was) as (keyof typeof was)[]).filter((k) => v[k] !== was[k]);
      if (changed.length) await modelsApi.updateGap(g.key, { ...Object.fromEntries(changed.map((k) => [k, v[k]])), was: Object.fromEntries(changed.map((k) => [k, was[k]])) });
      await qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] });
      qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true });
      done(true);
    } catch (x) { setErr((x as Error).message); setBusy(false); if ((x as { code?: string }).code === "STATE_CHANGED") void qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] }); }
  };
  const need = v.status === "Done" && !v.evidence.trim() ? "Say where the evidence is, or it will show as No evidence." : v.status === "Not applicable" && !v.missing.trim() ? "Say why it does not apply." : null;
  return (
    <form onSubmit={save} className="mi-gap-edit">
      <div className="mi-form">
        <Labelled label="Status">{(id) => <select id={id} value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{statuses.map((s) => <option key={s}>{s}</option>)}</select>}</Labelled>
        <Labelled label="Due date">{(id) => <input id={id} type="date" value={v.due_on} onChange={(e) => setV({ ...v, due_on: e.target.value })} />}</Labelled>
        <Labelled label="Owner">{(id) => <input id={id} value={v.owner} list="mi-people" maxLength={300} onChange={(e) => setV({ ...v, owner: e.target.value })} />}</Labelled>
        <Labelled label={v.status === "Not applicable" ? "Why it does not apply" : "What is missing today"} wide>{(id) => <textarea id={id} rows={2} value={v.missing} maxLength={4000} onChange={(e) => setV({ ...v, missing: e.target.value })} />}</Labelled>
        <Labelled label="Where the evidence is" wide hint={need || undefined}>{(id) => <textarea id={id} rows={2} value={v.evidence} maxLength={4000} onChange={(e) => setV({ ...v, evidence: e.target.value })} />}</Labelled>
      </div>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy}>{busy ? "Saving…" : "Save"}</button><button type="button" className="sp-btn" onClick={() => done(false)}>Cancel</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}
