"use client";

// One model: its risk tier and who approved it, its record, its switch-off
// state and everything that has happened to it. The card on the right lists
// what is missing and takes you to the field that fills it.

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, FieldInput, LoadProblem, ModelsShell, SavedNames, TierTag, groupBy } from "@/components/models/ui";
import { DecideForm, Scorecard } from "@/components/models/forms";
import { History } from "@/components/models/history";
import { ChangesTab } from "@/components/models/changes";
import { PerformanceTab } from "@/components/models/performance";
import { SecondScore } from "@/components/models/challenger";
import { IncidentsTab } from "@/components/models/incidents";
import { ForUsers, Problems } from "@/components/models/users";
import { Overrides } from "@/components/models/overrides";
import { DeepTab } from "@/components/models/deep";
import { FairnessTab } from "@/components/models/fairness";
import { FieldSuggestions, FindingSuggestions } from "@/components/models/suggestions";
import { GoLive, ProofTab } from "@/components/models/proof";
import { ModelOrRule } from "@/components/models/kindcheck";
import { ValidationTab } from "@/components/models/validation";
import { arrive } from "@/lib/arrive";
import { SwitchOff, type Panel } from "@/components/models/switch";
import { applies, can, day, modelsApi, stamp, type Detail, type FieldKey, type Changed } from "@/lib/modelInventory";

const TABS = [["overview", "Overview"], ["validation", "Validation"], ["proof", "Proof"], ["changes", "Changes"], ["performance", "Performance"], ["fairness", "Fairness"], ["deep", "Deep tests"], ["incidents", "Incidents"], ["switch", "Switch-off"], ["history", "History"]] as const;
type Tab = (typeof TABS)[number][0];
// Where each point to fix is put right: a tab, a field of the record, or a part of the overview.
const FIX_AT: [RegExp, Tab][] = [[/^Switch-off/, "switch"], [/^(Incident|Customer not answered)/, "incidents"], [/^Change (waiting|made before)/, "changes"], [/^Retired/, "proof"], [/^Performance/, "performance"], [/^One group/, "fairness"], [/^(Finding|Validation (missing|overdue|not reported)|Not fit|Not validated|This version)/, "validation"]];
const FIELD_AT: Record<string, FieldKey> = { "Validator is not independent": "validator", "Validation date is in the future": "last_validated_on", "No fallback": "fallback", "Nobody named to switch it off": "switch_off_by", "Customers not told it is AI": "customers_told", "Vendor contract gap": "vendor_contract" };
const PART_AT: [RegExp, string][] = [[/^Tier/, "mi-tier-h"], [/^Still to decide/, "mi-kind-h"], [/^(Live|Changed|Waiting|Exception)/, "mi-live-h"]];

export default function ModelPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["model-inventory", id], queryFn: () => modelsApi.get(id), retry: 1 });
  const [panel, setPanel] = useState<Panel>(null);
  const [err, setErr] = useState<string | null>(null);
  const go = (t: Tab) => { setPanel(null); router.replace(`/models/${id}${t === "overview" ? "" : `?tab=${t}`}`, { scroll: false }); };
  const d = q.data;
  const m = d?.model;
  const approver = can(d?.access, "Approver");

  const saved = (r: Changed) => {
    qc.setQueryData<Detail>(["model-inventory", id], (old) => (old ? { ...old, ...r } : old));
    qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true });
    for (const k of ["model-inventory-gaps", "model-inventory-points", "model-inventory-drills"]) qc.invalidateQueries({ queryKey: [k] });
    // What a model would still have open is worked out by the server.
    qc.invalidateQueries({ queryKey: ["model-inventory", "proof"] });
    qc.invalidateQueries({ queryKey: ["model-inventory", "waiting"] });
    setPanel(null);
  };
  const focus = (elementId: string) => setTimeout(() => { const el = document.getElementById(elementId); el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); }, 60);
  const asked = params.get("tab") as Tab;
  const allowed = m?.kind === "Rule" ? ["changes", "history"] : TABS.map(([t]) => t as string);
  const tab: Tab = allowed.includes(asked) ? asked : "overview";
  // On a phone the row of tabs is wider than the screen.
  useEffect(() => { document.querySelector(".mi-tabs .mi-tab.is-on")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [tab, !m]); // eslint-disable-line react-hooks/exhaustive-deps
  const fill = (item: string) => {
    const key = d!.lists.missingField[item];
    if (tab !== "overview") go("overview");
    if (key === "tier") { setPanel("score"); focus("mi-score-0-1"); } else { setPanel("edit"); focus(`mi-f-${key}`); }
  };
  /** From a point to fix to the place that fixes it. */
  const fix = (point: string) => {
    const t = FIX_AT.find(([re]) => re.test(point))?.[1], field = FIELD_AT[point], part = PART_AT.find(([re]) => re.test(point))?.[1];
    if (t) return go(t);
    if (tab !== "overview") go("overview");
    if (field) { setPanel("edit"); focus(`mi-f-${field}`); }
    else if (part) { if (part === "mi-tier-h" && approver && m && !m.tier_approved && m.calc) setPanel("approve"); setTimeout(() => arrive(part), 60); }
  };
  const remove = async () => {
    setErr(null);
    try { await modelsApi.remove(id); qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true }); router.push("/models"); } catch (e) { setErr((e as Error).message); }
  };

  if (!d || !m) {
    return (
      <ModelsShell title="Model" tabs={false} back={{ href: "/models", label: "Model inventory" }}>
        {q.isError ? <LoadProblem error={q.error} retry={() => q.refetch()} /> : <p className="mi-soft" role="status">Loading…</p>}
      </ModelsShell>
    );
  }
  const isRule = m.kind === "Rule";
  const editor = can(d.access, "Editor");
  const tabs = TABS.filter(([t]) => !isRule || t === "overview" || t === "changes" || t === "history");

  return (
    <ModelsShell title={m.name} tabs={false} back={{ href: "/models", label: "Model inventory" }} note={[m.model_ref, m.version && `version ${m.version}`, m.status, m.business_area].filter(Boolean).join(" · ")}>
      {m.switch && (
        <div className="mi-card mi-off" role="status">
          <b>Switched off{m.switch.drill ? " for a drill" : ""} by {m.switch.by} on {stamp(m.switch.at)}.</b> {m.switch.confirmed ? `${m.switch.confirmed.by} confirmed that it stopped.` : "Nobody has confirmed yet that it stopped."}
        </div>
      )}
      <nav className="mi-tabs" aria-label="This model" style={{ marginTop: 0 }}>
        {tabs.map(([t, label]) => { const n = t === "validation" ? m.signals?.open : t === "changes" ? m.signals?.waiting : t === "incidents" ? m.signals?.incidents : 0; return <button key={t} type="button" aria-current={tab === t ? "page" : undefined} className={`mi-tab ${tab === t ? "is-on" : ""}`} onClick={() => go(t)}>{label}{n ? <span className="mi-count"><span className="sr-only">, </span>{n}<span className="sr-only"> open</span></span> : null}</button>; })}
      </nav>
      {!editor && <p className="mi-soft">You can look at this inventory, not change it.</p>}
      <div className="mi-two">
        <SavedNames />
        <fieldset className="mi-col mi-plain" disabled={!editor}>
          {tab === "validation" && <FindingSuggestions d={d} onSaved={saved} />}
          {tab === "validation" && <ValidationTab d={d} onSaved={saved} />}
          {tab === "proof" && <ProofTab d={d} onSaved={saved} />}
          {tab === "changes" && <ChangesTab d={d} onSaved={saved} />}
          {tab === "performance" && <PerformanceTab d={d} onSaved={saved} />}
          {tab === "performance" && <SecondScore d={d} onSaved={saved} />}
          {tab === "performance" && <Overrides d={d} onSaved={saved} />}
          {tab === "fairness" && <FairnessTab d={d} onSaved={saved} />}
          {tab === "deep" && <DeepTab d={d} onSaved={saved} />}
          {tab === "incidents" && <Problems d={d} onSaved={saved} />}
          {tab === "incidents" && <IncidentsTab d={d} onSaved={saved} />}
          {tab === "switch" && <SwitchOff d={d} panel={panel} setPanel={setPanel} onSaved={saved} onStale={() => q.refetch()} />}
          {tab === "history" && <History d={d} />}
          {tab === "overview" && <>
          <section className="mi-card" aria-labelledby="mi-tier-h">
            <div className="mi-row">
              <h2 id="mi-tier-h" className="mi-h2">Risk tier</h2>
              {!isRule && m.calc && panel === null && (
                <div className="flex gap-2 flex-wrap">
                  <button type="button" className="sp-btn" onClick={() => setPanel("score")}>Score again</button>
                  {approver && <button type="button" className="sp-btn" onClick={() => setPanel("change")}>Change the tier</button>}
                  {!m.tier_approved && approver && <button type="button" className="sp-go" onClick={() => setPanel("approve")}>Approve {m.calc.tier}</button>}
                </div>
              )}
            </div>
            {isRule ? <p className="mi-text" style={{ marginTop: 10 }}>This is a fixed rule, so it has no risk tier. It still needs an owner and an approver.</p>
              : !m.calc ? (
                panel !== "score" && <>
                  <p className="mi-text" style={{ marginTop: 10 }}>Not scored yet. Answer eleven short questions and Halvor works out the tier. Your risk team then approves it or changes it.</p>
                  <div className="mi-buttons"><button type="button" className="sp-go" onClick={() => setPanel("score")}>Score this model</button></div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-4 flex-wrap" style={{ marginTop: 16 }}>
                    <TierTag tier={m.tier} approved={m.tier_approved} big />
                    <div className="min-w-0" style={{ flex: "1 1 260px" }}>
                      <p className="mi-text">{m.tier_approved && m.decision
                        ? <>{m.decision.action === "Changed" ? "Changed" : "Approved"} by {m.decision.decided_by} on {day(m.decision.decided_on)}{m.decision.action === "Imported" ? ", as recorded in the workbook" : ""}.</>
                        : <span className="mi-bad">Not approved yet.</span>} The score is {m.calc.score} of 100, which gives {m.calc.tier}.{m.calc.forced ? ` Always High, because: ${m.calc.forced.charAt(0).toLowerCase()}${m.calc.forced.slice(1)}` : ""}</p>
                      {!m.tier_approved && m.decision && m.tier !== m.calc.tier && <p className="mi-soft" style={{ marginTop: 3 }}>{m.tier} was approved before, so it counts until someone decides again.</p>}
                      {m.tier_approved && m.decision && <p className="mi-soft" style={{ marginTop: 3 }}>Why: {m.decision.reason}</p>}
                      {m.tier_again.length > 0 && <p className="mi-soft" style={{ marginTop: 3 }}><span className="mi-bad">Look at it again.</span> Since it was approved: {m.tier_again.join(". ")}.</p>}
                    </div>
                  </div>
                  <p className="mi-soft" style={{ marginTop: 12 }}>Scored by {m.scored_by} on {day(m.scored_on)}{m.tier_review_due ? `. Review due by ${day(m.tier_review_due)}` : ""}. {m.score_note}</p>
                </>
              )}
            {!isRule && m.claimed_tier && <p className="mi-soft" style={{ marginTop: 10 }}>Your own list says {m.claimed_tier}{m.tier === "Not scored" ? ". That is not an approval: score it here first." : m.claimed_tier === m.tier ? ", the same." : `, and here it is ${m.tier}.`}</p>}
            {(panel === "approve" || panel === "change") && m.calc && <DecideForm key={panel} model={m} action={panel} onSaved={saved} onCancel={() => setPanel(null)} onStale={() => q.refetch()} />}
            {panel === "score" && <Scorecard model={m} factors={d.lists.factors} settings={d.settings} onSaved={saved} onCancel={() => setPanel(null)} onStale={() => q.refetch()} />}
          </section>

          {!isRule && m.status !== "Decommissioned" && <GoLive d={d} onSaved={saved} onStale={() => q.refetch()} />}
          <FieldSuggestions d={d} onSaved={saved} />
          <ModelOrRule d={d} onSaved={saved} />
          <Record d={d} editing={panel === "edit"} onEdit={() => setPanel("edit")} onCancel={() => setPanel(null)} onSaved={saved} />

          <div className="mi-row">
            <ErrorLine>{err}</ErrorLine>
            {!m.decision && !m.kind_check && !m.builtin && d.tests.length === 0 && !d.events.some((e) => e.kind === "gateway") && !m.switch && !Object.values(m.life).some((l) => l.length) && (approver || !(/^Live/.test(m.status) || m.calc)) && <Delete onYes={remove} />}
          </div>
          </>}
        </fieldset>

        <aside className={`mi-col ${tab === "overview" ? "mi-side" : ""}`}>
          <section className="mi-card">
            <h2 className="mi-h2">{m.missing.length ? `${m.missing.length} missing` : "Nothing missing"}</h2>
            {m.missing.length > 0 ? <ul className="mi-todo" style={{ marginTop: 10 }}>{m.missing.map((x) => <li key={x}><button type="button" data-leaves={tab === "overview" && panel === (d.lists.missingField[x] === "tier" ? "score" : "edit") ? "no" : ""} onClick={() => fill(x)}>{x}{x === "Next review date" ? " (needs a last validated date and a tier)" : ""}</button></li>)}</ul>
              : <p className="mi-soft" style={{ marginTop: 6 }}>Every field the guidance asks for is filled in.</p>}
          </section>
          {m.attention.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">{m.attention.length === 1 ? "1 point to fix" : `${m.attention.length} points to fix`}</h2>
              <ul className="mi-todo" style={{ marginTop: 10 }}>{m.attention.map((x) => <li key={x}><button type="button" data-leaves onClick={() => fix(x)}>{x}</button></li>)}</ul>
            </section>
          )}
          <section className="mi-card">
            <h2 className="mi-h2">What comes next</h2>
            <dl className="mi-dl" style={{ gridTemplateColumns: "minmax(0, 1fr)", marginTop: 14 }}>
              <div><dt>Who should approve it</dt><dd>{m.route}</dd></div>
              <Due label="Next validation" on={m.next_validation_on} today={d.today} />
              <Due label="Next switch-off test" on={m.next_switch_test_on} today={d.today} />
              <Due label="Next check of its results" on={m.next_check_on} today={d.today} />
              <Due label="Tier review" on={m.tier_review_due} today={d.today} />
            </dl>
            {!isRule && <Files id={id} inUse={m.status !== "Decommissioned"} />}
          </section>
          {!isRule && m.status !== "Decommissioned" && <ForUsers d={d} onSaved={saved} />}
        </aside>
      </div>
    </ModelsShell>
  );
}

/** The two files made from this record: one for those who approve it, one to keep with it. */
function Files({ id, inUse }: { id: string; inUse: boolean }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const get = async (key: string, from: () => Promise<unknown>) => {
    setBusy(key); setErr(null);
    try { await from(); qc.invalidateQueries({ queryKey: ["model-inventory", id] }); } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const files = [
    ...(inUse ? [{ key: "paper", label: "Download the approval paper", from: () => modelsApi.downloadPaper(id), about: "A short PDF for the people who approve it: what they are asked to decide, the facts, and a place to sign." }] : []),
    { key: "document", label: "Download the model document", from: () => modelsApi.downloadDocument(id), about: "A Word file on how it works, filled in from this record. What only your team knows is marked in yellow." },
  ];
  return (
    <>
      {files.map((f) => (
        <div key={f.key} style={{ marginTop: 18 }}>
          <button type="button" className="sp-btn" disabled={!!busy} onClick={() => get(f.key, f.from)}>{busy === f.key ? "Making the file…" : f.label}</button>
          <p className="mi-soft" style={{ marginTop: 8 }}>{f.about}</p>
        </div>
      ))}
      <ErrorLine>{err}</ErrorLine>
    </>
  );
}

function Due({ label, on, today }: { label: string; on: string | null; today: string }) {
  if (!on) return null;
  return <div><dt>{label}</dt><dd className={on < today ? "is-missing" : undefined}>{day(on)}{on < today ? ", overdue" : ""}</dd></div>;
}

function Record({ d, editing, onEdit, onCancel, onSaved }: { d: Detail; editing: boolean; onEdit: () => void; onCancel: () => void; onSaved: (r: Changed) => void }) {
  return (
    <section className="mi-card" aria-labelledby="mi-rec-h">
      <div className="mi-row" style={{ marginBottom: 20 }}><h2 id="mi-rec-h" className="mi-h2">The record</h2>{!editing && <button type="button" className="sp-btn" data-leaves onClick={onEdit}>Edit</button>}</div>
      {editing ? <EditRecord d={d} onCancel={onCancel} onSaved={onSaved} /> : groupBy(d.lists.fields.filter((f) => f.key !== "name"), (f) => f.group).map(([g, fields]) => (
        <div key={g} className="mi-group">
          <h3 className="mi-h3">{g}</h3>
          <dl className="mi-dl">
            {fields.map((f) => {
              const v = d.model[f.key];
              const gone = d.model.missing.some((x) => d.lists.missingField[x] === f.key);
              return <div key={f.key} className={f.type === "long" ? "is-wide" : undefined}><dt>{f.label}</dt><dd className={gone ? "is-missing" : undefined}>{(f.type === "date" ? day(v) : v) || (gone ? "Missing" : <span className="mi-soft">Not set</span>)}</dd></div>;
            })}
          </dl>
        </div>
      ))}
    </section>
  );
}

function EditRecord({ d, onCancel, onSaved }: { d: Detail; onCancel: () => void; onSaved: (r: Changed) => void }) {
  // What the screen showed when editing began, not what has arrived since.
  const [start, setStart] = useState(() => Object.fromEntries(d.lists.fields.map((f) => [f.key, d.model[f.key] || ""])) as Record<FieldKey, string>);
  const [v, setV] = useState(start);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    // Only what changed is sent, so two people editing different fields do not undo each other.
    const changed = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== start[k as FieldKey]));
    if (!Object.keys(changed).length) return onCancel();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.update(d.model.id, { ...changed, was: Object.fromEntries(Object.keys(changed).map((k) => [k, start[k as FieldKey]])) })); } catch (x) {
      // Someone else saved first. The message shows their value, and a second save is then a choice, not an accident.
      const e = x as { code?: string; body?: { now?: Partial<Record<FieldKey, string>> } };
      if (e.code === "EDITED_MEANWHILE") setStart({ ...start, ...e.body?.now });
      setErr((x as Error).message); setBusy(false);
    }
  };
  return (
    <form onSubmit={save}>
      {groupBy(d.lists.fields, (f) => f.group).map(([g, fields]) => (
        <div key={g} className="mi-group"><h3 className="mi-h3">{g}</h3><div className="mi-form">{fields.filter((f) => (f.key !== "exception_ends_on" || d.model.kind === "Rule") && (applies(f.key, v) || start[f.key])).map((f) => <FieldInput key={f.key} field={f.key === "status" ? { ...f, options: f.options!.filter((o) => d.model.kind === "Rule" || !o.startsWith("Live") || o === start.status) } : f} value={v[f.key]} onChange={(x) => setV({ ...v, [f.key]: x })} />)}</div></div>
      ))}
      {d.model.kind !== "Rule" && <p className="mi-soft" style={{ marginTop: 14 }}>A model goes live, or keeps an exception for longer, only when an Approver decides it under &ldquo;Going live&rdquo;.</p>}
      <div className="mi-scorebar"><ErrorLine>{err}</ErrorLine><div className="flex gap-2" style={{ marginLeft: "auto" }}><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><button type="submit" className="sp-go" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div></div>
    </form>
  );
}

function Delete({ onYes }: { onYes: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" className="sp-link" onClick={() => setSure(true)}>Added by mistake? Delete this entry</button>;
  return <span className="flex items-center gap-2 flex-wrap mi-text">Delete it for good? <button type="button" className="sp-btn" onClick={onYes}>Yes, delete</button><button type="button" className="sp-btn" onClick={() => setSure(false)}>Keep it</button></span>;
}
