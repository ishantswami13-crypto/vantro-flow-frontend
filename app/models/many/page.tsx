"use client";

// One change, or one decision, for many models at once. A committee decides on
// thirty models in one meeting and writes one minute, so it is typed once. The
// server puts each model through the same step as on its own page, and saves
// all of them or none.

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { NeedsLevel } from "@/components/models/level";
import { ErrorLine, Labelled, LoadProblem, ModelsShell, SavedNames, TierTag } from "@/components/models/ui";
import { can, count, day, modelsApi, plusMonths, todayIST, useOverview, type BulkRow, type BulkWhat, type Model } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

// A decision looks at each model first, so fewer fit in one step.
const EXCEPTION = "Live with exception", MOST = { decide: 100, fill: 500 };
const DO = [["names", "Fill in names"], ["model", "Mark as models"], ["rule", "Mark as fixed rules"], ["tier", "Approve tiers"], ["live", "Going live"]] as const;
type Do = (typeof DO)[number][0];
const NAMES = [["owner", "Owner", "mi-people"], ["developer", "Developer", "mi-people"], ["validator", "Validator", "mi-people"], ["approver", "Approver", "mi-people"], ["switch_off_by", "Who may switch it off", "mi-people"], ["business_area", "Business area", "mi-areas"]] as const;
const known = (v: string | null | undefined) => (v && v !== "Not public" ? v : null);

const FITS: Record<Do, (m: Model) => boolean> = {
  names: () => true,
  model: (m) => m.kind !== "Model" && m.kind !== "Rule",
  rule: (m) => m.kind !== "Rule",
  tier: (m) => m.kind !== "Rule" && !!m.calc && !m.tier_approved,
  live: (m) => m.kind !== "Rule" && (!!m.go_live.ask || ["Live without approval", "Changed since approval", "Exception has ended"].some((x) => m.attention.includes(x))),
};
const NOTE: Record<Do, string> = {
  names: "A name that is already there stays as it is, unless you say otherwise.",
  model: "A model estimates something from data: a score, a forecast, a class. A bureau or vendor score is one too. A spreadsheet that only adds up is not.",
  rule: "A fixed rule is a line of policy, such as a lowest age. It has no risk tier and is not validated. A score from a bureau or a vendor is a model.",
  tier: "You approve the tier that each score gives. To choose another tier for one model, open that model.",
  live: "One decision for all of them, with one reason. Each model keeps its own list of what was open on that day.",
};

export default function ManyPage() { return <Suspense><Many /></Suspense>; }

function Many() {
  const q = useOverview(), qc = useQueryClient(), params = useSearchParams(), router = useRouter();
  const asked = params.get("do"), what: Do = DO.some(([k]) => k === asked) ? (asked as Do) : "names", missing = params.get("missing");
  const [pick, setPick] = useState<Set<string>>(new Set()), [find, setFind] = useState("");
  const [v, setV] = useState<Record<string, string>>({}), [by, setBy] = useState(lastName);
  const [replace, setReplace] = useState(false), [step, setStep] = useState<"ask" | "approve">("approve"), [to, setTo] = useState(EXCEPTION);
  const [asAsked, setAsAsked] = useState(true), [less, setLess] = useState(false), [later, setLater] = useState(false);
  const [look, setLook] = useState<{ key: string; rows: Map<string, BulkRow> } | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null), [done, setDone] = useState<string | null>(null);
  const d = q.data, approver = can(d?.access, "Approver"), mode: BulkWhat = what === "tier" ? "tier" : approver ? step : "ask", decides = what === "tier" || what === "live", most = decides ? MOST.decide : MOST.fill;
  const put = (k: string, x: string) => setV((old) => ({ ...old, [k]: x }));

  const fits = useMemo(() => (d?.models || []).filter((m) => m.status !== "Decommissioned" && FITS[what](m)), [d, what]);
  const list = useMemo(() => {
    const words = find.toLowerCase().split(/\s+/).filter(Boolean), field = missing === "Owner" ? "owner" : null;
    return fits.filter((m) => (what !== "names" || !field || !known(m[field])) && words.every((w) => [m.name, m.model_ref, m.owner, m.vendor, m.business_area, m.model_type].some((x) => x?.toLowerCase().includes(w))));
  }, [fits, find, what, missing]);
  const some = list.slice(0, most), terms = what === "live" && to === EXCEPTION ? { ends_on: v.ends_on || undefined, as_asked: asAsked, not_as_asked: less } : what === "live" ? { not_as_asked: less } : {}, key = decides ? [mode, to, JSON.stringify(terms), ...some.map((m) => `${m.id}:${m.calc?.score}`)].join(",") : "";

  // What each model says to this decision, from the step itself, before anybody ticks it.
  useEffect(() => {
    if (!key || !d || !some.length || (what === "tier" && !approver)) return;
    let gone = false;
    const t = setTimeout(() => modelsApi.bulkLook({ what: mode, to, ...terms, ids: some.map((m) => m.id) }).then((r) => { if (!gone) setLook({ key, rows: new Map(r.rows.map((x) => [x.id, x])) }); }).catch((x) => { if (!gone) setErr((x as Error).message); }), 250);
    return () => { gone = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, approver]);

  const seen = look?.key === key ? look.rows : null, may = (m: Model) => !decides || !!seen?.get(m.id)?.ok;
  const chosen = some.filter((m) => pick.has(m.id) && may(m)), ready = some.filter(may), needs = decides ? chosen.map((m) => seen?.get(m.id)?.committee).filter(Boolean).length : 0;
  // Requests that name their own last day, and the ones ticked that do not.
  const rows = [...(seen?.values() || [])], dated = rows.some((x) => x.asked?.ends_on), undated = chosen.some((m) => !seen?.get(m.id)?.asked?.ends_on), shorter = less || rows.some((x) => x.code === "NOT_AS_ASKED");
  const go = (x: Do) => { setPick(new Set()); setErr(null); setDone(null); router.replace(`/models/many?do=${x}`, { scroll: false }); };
  const toggle = (id: string) => setPick((old) => { const n = new Set(old); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const except = what === "live" && to === EXCEPTION, filled = NAMES.filter(([k]) => v[k]?.trim());
  const complete = chosen.length > 0 && chosen.length <= most && (what === "names" ? filled.length > 0 : what === "rule" || what === "model" ? !!v.kind_reason?.trim() : !!by.trim() && !!v.reason?.trim() && (!except || ((!!v.ends_on || (asAsked && dated && !undated)) && !!v.controls?.trim())) && (mode !== "approve" || !needs || later || !!(v.committee?.trim() && v.committee_on && v.committee_minute?.trim())));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setDone(null);
    try {
      if (decides) {
        const r = await modelsApi.bulkDecide({ what: mode, to, done_by: by, reason: v.reason, ...(except && { ends_on: v.ends_on || undefined, as_asked: asAsked, controls: v.controls }), ...(what === "live" && { not_as_asked: less, committee_later: later }), ...(mode === "approve" && { committee: v.committee || undefined, committee_on: v.committee_on || undefined, committee_minute: v.committee_minute || undefined }), rows: chosen.map((m) => { const x = seen!.get(m.id)!; return { id: m.id, seen: x.seen, seen_record: x.seen_record }; }) });
        keepName(by);
        setDone(what === "tier" ? `${count(r.done, "tier")} approved.` : mode === "ask" ? `Approval asked for ${count(r.done, "model")}. Someone else decides.` : `${count(r.done, "model")} approved.`);
      } else {
        const r = await modelsApi.bulkFields({ ids: chosen.map((m) => m.id), replace, set: what === "rule" || what === "model" ? { kind: what === "rule" ? "Rule" : "Model", kind_reason: v.kind_reason } : Object.fromEntries(filled.map(([k]) => [k, v[k]])) });
        setDone(`${count(r.changed, "entry", "entries")} changed.${r.kept ? ` ${count(r.kept, "entry", "entries")} kept a name that was already there.` : ""}${r.own ? ` ${count(r.own, "entry", "entries")} left as before for one name, because the same person would then own or build the model and also validate it.` : ""}${r.waiting ? ` ${count(r.waiting, "entry", "entries")} now ${r.waiting === 1 ? "waits" : "wait"} for an Approver, because a live rule became a model.` : ""}`);
      }
      setPick(new Set()); setV({}); setLook(null); window.scrollTo(0, 0);
      for (const k of ["model-inventory", "model-inventory-gaps", "model-inventory-points"]) await qc.invalidateQueries({ queryKey: [k] });
    } catch (x) { setErr((x as Error).message); if (["STATE_CHANGED", "SCORE_CHANGED"].includes((x as { code?: string }).code || "")) { setLook(null); q.refetch(); } } finally { setBusy(false); }
  };

  const field = (k: string, label: string, o: { need?: boolean; hint?: string; list?: string; type?: string; min?: string; max?: string; long?: boolean } = {}) => (
    <Labelled label={label} required={o.need} hint={o.hint} wide={o.long}>{(id) => o.long ? <textarea id={id} rows={2} maxLength={4000} value={v[k] || ""} onChange={(e) => put(k, e.target.value)} /> : <input id={id} type={o.type || "text"} list={o.list} min={o.min} max={o.max} maxLength={300} value={v[k] || ""} onChange={(e) => put(k, e.target.value)} />}</Labelled>
  );
  const none = { names: "No entry fits.", model: "Every entry is decided already.", rule: "Every entry is a fixed rule already.", tier: "No scored tier waits for approval.", live: "No model waits for a decision on going live." }[what];

  return (
    <ModelsShell title="Change several at once" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Tick the models, then fill in once. Every model gets its own line in the history, and either all of them are saved or none.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {done && <p className="mi-text" role="status">{done} <Link href="/models" className="sp-link" style={{ fontSize: "inherit" }}>See the inventory</Link></p>}
      {d && !can(d.access, "Editor") && <NeedsLevel access={d.access} need="Editor" what="change models" />}
      {d && can(d.access, "Editor") && (
        <>
          <div className="mi-seg" role="group" aria-label="What to do">{DO.map(([k, label]) => <button key={k} type="button" aria-pressed={what === k} onClick={() => go(k)}>{label}</button>)}</div>
          {what === "tier" && !approver ? <NeedsLevel access={d.access} need="Approver" what="approve risk tiers" /> : (
            <form onSubmit={save} className="mi-card" style={{ maxWidth: 1000 }}>
              <SavedNames />
              <p className="mi-text">{NOTE[what]}</p>
              {what === "live" && (
                <div className="mi-form" style={{ marginTop: 14 }}>
                  {approver && <div className="mi-field" role="group" aria-label="Your step"><span className="mi-text">Your step</span><div className="mi-seg">{([["approve", "Approve"], ["ask", "Ask for approval"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={step === k} onClick={() => setStep(k)}>{l}</button>)}</div></div>}
                  <div className="mi-field" role="group" aria-label="What they may do"><span className="mi-text">What they may do</span><div className="mi-seg">{["Live", EXCEPTION].map((x) => <button key={x} type="button" aria-pressed={to === x} onClick={() => setTo(x)}>{x}</button>)}</div></div>
                </div>
              )}
              {fits.length > 8 && <div className="mi-filters" style={{ marginTop: 14 }}><input className="mi-search" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search name, ID, owner or area" aria-label="Search these models" /></div>}
              {!some.length ? <p className="mi-soft" style={{ marginTop: 16 }}>{find ? "No model matches." : none}</p> : (
                <>
                  <div className="mi-row" style={{ margin: "14px 0 4px" }}>
                    <span className="mi-soft" role="status">{decides && !seen ? "Checking each model…" : `${chosen.length} of ${count(some.length, "entry", "entries")} ticked${decides && ready.length < some.length ? `, ${some.length - ready.length} cannot be decided here yet` : ""}${list.length > some.length ? `. ${list.length - some.length} more come after these` : ""}`}</span>
                    <button type="button" className="sp-link" disabled={!ready.length} onClick={() => setPick(chosen.length === ready.length ? new Set() : new Set(ready.map((m) => m.id)))}>{chosen.length === ready.length && ready.length ? "Tick none" : "Tick all"}</button>
                  </div>
                  <ul className="mi-many">{some.map((m) => <Row key={m.id} m={m} what={what} x={seen?.get(m.id)} on={pick.has(m.id) && may(m)} off={!may(m)} flip={() => toggle(m.id)} />)}</ul>
                  <div className="mi-form" style={{ marginTop: 18 }}>
                    {what === "names" && NAMES.map(([k, label, l]) => <div key={k} style={{ display: "contents" }}>{field(k, label, { list: l })}</div>)}
                    {what === "model" && field("kind_reason", "Why they are models", { need: true, long: true, hint: "For example: each one turns data about a customer into a score that decides something." })}
                    {what === "rule" && field("kind_reason", "Why they are fixed rules", { need: true, long: true, hint: "For example: fixed limits from the credit policy, with nothing estimated from data." })}
                    {decides && <Labelled label="Your name" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>}
                    {except && field("ends_on", asAsked && dated ? "End date where none was asked for" : "The exception ends on", { need: !(asAsked && dated && !undated), type: "date", min: new Date(Date.parse(`${todayIST()}T00:00:00Z`) + 864e5).toISOString().slice(0, 10), max: plusMonths(d.today, 12), hint: "At most 12 months from today." })}
                    {what === "live" && mode === "approve" && <>{field("committee", "Decided by", { hint: needs ? `${count(needs, "of these goes", "of these go")} to a committee under your rules, so name it with the date and the minute, or tick below that it has not decided.` : "The committee, when it was not you alone." })}{field("committee_on", "Date of their decision", { type: "date", max: d.today })}{field("committee_minute", "Number of the minute")}</>}
                    {except && field("controls", "Controls until then", { need: true, long: true, hint: "What keeps customers safe while points are open, such as a person checking each refusal." })}
                    {decides && field("reason", "Why", { need: true, long: true })}
                  </div>
                  {what === "names" && filled.length > 0 && chosen.some((m) => filled.some(([k]) => known(m[k]) && m[k] !== v[k].trim())) && <div className="mi-ticks" style={{ marginTop: 12 }}><label><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /><span>Also replace the names that are already there</span></label></div>}
                  {what === "live" && (dated && except || shorter || (mode === "approve" && needs > 0)) && <div className="mi-ticks" style={{ marginTop: 14 }}>
                    {dated && except && <label><input type="checkbox" checked={asAsked} onChange={(e) => setAsAsked(e.target.checked)} /><span>End each exception on the day that its own request asks for</span></label>}
                    {shorter && <label><input type="checkbox" checked={less} onChange={(e) => setLess(e.target.checked)} /><span>Give less than was asked for, where the request says more</span></label>}
                    {mode === "approve" && needs > 0 && <label><input type="checkbox" checked={later} onChange={(e) => setLater(e.target.checked)} /><span>The committee has not decided yet. I approve before that, in my own name. The Board report says so until the decision is written down.</span></label>}
                  </div>}
                  <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !complete}>{busy ? "Saving…" : what === "names" ? `Change ${count(chosen.length, "entry", "entries")}` : what === "rule" || what === "model" ? `Mark ${count(chosen.length, "entry", "entries")}` : mode === "ask" ? `Ask for ${count(chosen.length, "model")}` : `Approve ${count(chosen.length, what === "tier" ? "tier" : "model")}`}</button>{chosen.length > most && <span className="mi-soft">Do up to {most} in one step.</span>}<ErrorLine>{err}</ErrorLine></div>
                </>
              )}
            </form>
          )}
        </>
      )}
    </ModelsShell>
  );
}

function Row({ m, what, x, on, off, flip }: { m: Model; what: Do; x?: BulkRow; on: boolean; off: boolean; flip: () => void }) {
  const has = NAMES.slice(0, 4).map(([k, label]) => `${label}: ${known(m[k]) || "none"}`).join(" · ");
  return (
    <li className={off ? "is-off" : undefined}>
      <label><input type="checkbox" checked={on} disabled={off} onChange={flip} />
        <span className="min-w-0"><span className="mi-name">{m.name}</span><span className="mi-sub">{[m.model_ref, m.business_area, m.model_type].filter(Boolean).join(" · ")}</span>
          {what === "names" && <span className="mi-sub">{has}</span>}
          {x?.ok && x.asked && <span className="mi-sub">Asked for: {x.asked.to.toLowerCase()}{x.asked.ends_on ? ` until ${day(x.asked.ends_on)}` : ""}</span>}
          {(what === "rule" || what === "model") && m.intended_use && <span className="mi-sub">{m.intended_use.slice(0, 160)}</span>}
          {x?.why && <span className="mi-sub mi-bad">{x.why}</span>}
          {x?.ok && x.open.length > 0 && <span className="mi-sub">Still open: {x.open.join("; ")}</span>}
        </span></label>
      {what === "tier" && m.calc ? <span className="flex items-center gap-3"><span className="mi-soft">{m.calc.score} of 100</span><TierTag tier={m.calc.tier} approved={false} /></span> : what === "live" ? <TierTag tier={m.tier} approved={m.tier_approved} /> : <Link href={`/models/${m.id}`} className="sp-link">Open</Link>}
    </li>
  );
}
