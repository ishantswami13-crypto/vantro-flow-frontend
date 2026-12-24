"use client";

// One model: its risk tier and who approved it, its record, its switch-off
// tests and everything that has happened to it. The card on the right lists
// what is missing and takes you to the field that fills it.

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, FieldInput, LoadProblem, ModelsShell, TierTag, groupBy } from "@/components/models/ui";
import { DecideForm, Scorecard, SwitchTestForm } from "@/components/models/forms";
import { day, modelsApi, type Detail, type FieldKey } from "@/lib/modelInventory";

type Panel = "score" | "approve" | "change" | "edit" | "test" | null;

export default function ModelPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["model-inventory", id], queryFn: () => modelsApi.get(id), retry: 1 });
  const [panel, setPanel] = useState<Panel>(null);
  const [err, setErr] = useState<string | null>(null);
  const d = q.data;
  const m = d?.model;

  const saved = (r: Omit<Detail, "lists" | "today">) => {
    qc.setQueryData<Detail>(["model-inventory", id], (old) => (old ? { ...old, ...r } : old));
    qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true });
    qc.invalidateQueries({ queryKey: ["model-inventory-gaps"] });
    setPanel(null);
  };
  const focus = (elementId: string) => setTimeout(() => { const el = document.getElementById(elementId); el?.scrollIntoView({ block: "center" }); el?.focus({ preventScroll: true }); }, 60);
  const fill = (item: string) => {
    const key = d!.lists.missingField[item];
    if (key === "tier") { setPanel("score"); focus("mi-score-0-1"); } else { setPanel("edit"); focus(`mi-f-${key}`); }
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

  return (
    <ModelsShell title={m.name} tabs={false} back={{ href: "/models", label: "Model inventory" }} note={[m.model_ref, m.version && `version ${m.version}`, m.status, m.business_area].filter(Boolean).join(" · ")}>
      <div className="mi-two">
        <div className="mi-col">
          <section className="mi-card" aria-labelledby="mi-tier-h">
            <div className="mi-row">
              <h2 id="mi-tier-h" className="mi-h2">Risk tier</h2>
              {!isRule && m.calc && panel === null && (
                <div className="flex gap-2 flex-wrap">
                  <button type="button" className="sp-btn" onClick={() => setPanel("score")}>Score again</button>
                  <button type="button" className="sp-btn" onClick={() => setPanel("change")}>Change the tier</button>
                  {!m.tier_approved && <button type="button" className="sp-go" onClick={() => setPanel("approve")}>Approve {m.calc.tier}</button>}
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
                    </div>
                  </div>
                  <p className="mi-soft" style={{ marginTop: 12 }}>Scored by {m.scored_by} on {day(m.scored_on)}{m.tier_review_due ? `. Review due by ${day(m.tier_review_due)}` : ""}. {m.score_note}</p>
                </>
              )}
            {(panel === "approve" || panel === "change") && m.calc && <DecideForm key={panel} model={m} action={panel} onSaved={saved} onCancel={() => setPanel(null)} onStale={() => q.refetch()} />}
            {panel === "score" && <Scorecard model={m} factors={d.lists.factors} settings={d.settings} onSaved={saved} onCancel={() => setPanel(null)} />}
          </section>

          <Record d={d} editing={panel === "edit"} onEdit={() => setPanel("edit")} onCancel={() => setPanel(null)} onSaved={saved} />

          {!isRule && (
            <section className="mi-card" aria-labelledby="mi-off-h">
              <div className="mi-row"><h2 id="mi-off-h" className="mi-h2">Switch-off tests</h2>{panel !== "test" && <button type="button" className="sp-btn" onClick={() => setPanel("test")}>Record a test</button>}</div>
              <p className="mi-soft" style={{ marginTop: 6 }}>Halvor records these tests. It does not switch a model off for you.</p>
              {panel === "test" && <SwitchTestForm id={m.id} today={d.today} onSaved={saved} onCancel={() => setPanel(null)} />}
              {d.tests.length === 0 ? <p className="mi-text" style={{ marginTop: 12 }}>No test on record.</p> : (
                <ul className="mi-hist">
                  {d.tests.map((t) => (
                    <li key={t.id}><b className={t.result === "Pass" ? "mi-check is-good" : "mi-bad"} style={{ fontWeight: 500 }}>{t.result}</b> on {day(t.tested_on)}, by {t.tested_by}{t.minutes_to_stop !== null ? `, stopped in ${t.minutes_to_stop} min` : ""}
                      {[t.how, t.notes, t.stopped === false && "It did not stop.", t.nothing_calls === false && "Something still called it.", t.fallback_worked === false && "The fallback did not work."].filter(Boolean).map((x) => <div key={x as string} className="mi-soft">{x}</div>)}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <History d={d} />
          <div className="mi-row">
            <ErrorLine>{err}</ErrorLine>
            {!m.decision && d.tests.length === 0 && <Delete onYes={remove} />}
          </div>
        </div>

        <aside className="mi-col mi-side">
          <section className="mi-card">
            <h2 className="mi-h2">{m.missing.length ? `${m.missing.length} missing` : "Nothing missing"}</h2>
            {m.missing.length > 0 ? <ul className="mi-todo" style={{ marginTop: 10 }}>{m.missing.map((x) => <li key={x}><button type="button" onClick={() => fill(x)}>{x}{x === "Next review date" ? " (needs a last validated date and a tier)" : ""}</button></li>)}</ul>
              : <p className="mi-soft" style={{ marginTop: 6 }}>Every field the guidance asks for is filled in.</p>}
          </section>
          {m.attention.length > 0 && (
            <section className="mi-card">
              <h2 className="mi-h2">{m.attention.length === 1 ? "1 point to fix" : `${m.attention.length} points to fix`}</h2>
              <ul className="mi-todo" style={{ marginTop: 10 }}>{m.attention.map((x) => <li key={x}><span>{x}</span></li>)}</ul>
            </section>
          )}
          <section className="mi-card">
            <h2 className="mi-h2">What comes next</h2>
            <dl className="mi-dl" style={{ gridTemplateColumns: "minmax(0, 1fr)", marginTop: 14 }}>
              <div><dt>Who should approve it</dt><dd>{m.route}</dd></div>
              <Due label="Next validation" on={m.next_validation_on} today={d.today} />
              <Due label="Next switch-off test" on={m.next_switch_test_on} today={d.today} />
              <Due label="Tier review" on={m.tier_review_due} today={d.today} />
            </dl>
          </section>
        </aside>
      </div>
    </ModelsShell>
  );
}

function Due({ label, on, today }: { label: string; on: string | null; today: string }) {
  if (!on) return null;
  return <div><dt>{label}</dt><dd className={on < today ? "is-missing" : undefined}>{day(on)}{on < today ? ", overdue" : ""}</dd></div>;
}

function Record({ d, editing, onEdit, onCancel, onSaved }: { d: Detail; editing: boolean; onEdit: () => void; onCancel: () => void; onSaved: (r: Omit<Detail, "lists" | "today">) => void }) {
  return (
    <section className="mi-card" aria-labelledby="mi-rec-h">
      <div className="mi-row" style={{ marginBottom: 20 }}><h2 id="mi-rec-h" className="mi-h2">The record</h2>{!editing && <button type="button" className="sp-btn" onClick={onEdit}>Edit</button>}</div>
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

function EditRecord({ d, onCancel, onSaved }: { d: Detail; onCancel: () => void; onSaved: (r: Omit<Detail, "lists" | "today">) => void }) {
  const start = Object.fromEntries(d.lists.fields.map((f) => [f.key, d.model[f.key] || ""])) as Record<FieldKey, string>;
  const [v, setV] = useState(start);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    // Only what changed is sent, so two people editing different fields do not undo each other.
    const changed = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== start[k as FieldKey]));
    if (!Object.keys(changed).length) return onCancel();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.update(d.model.id, changed)); } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={save}>
      {groupBy(d.lists.fields, (f) => f.group).map(([g, fields]) => (
        <div key={g} className="mi-group"><h3 className="mi-h3">{g}</h3><div className="mi-form">{fields.map((f) => <FieldInput key={f.key} field={f} value={v[f.key]} onChange={(x) => setV({ ...v, [f.key]: x })} />)}</div></div>
      ))}
      <div className="mi-scorebar"><ErrorLine>{err}</ErrorLine><div className="flex gap-2" style={{ marginLeft: "auto" }}><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><button type="submit" className="sp-go" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div></div>
    </form>
  );
}

function Delete({ onYes }: { onYes: () => void }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <button type="button" className="sp-link" onClick={() => setSure(true)}>Added by mistake? Delete this entry</button>;
  return <span className="flex items-center gap-2 flex-wrap mi-text">Delete it for good? <button type="button" className="sp-btn" onClick={onYes}>Yes, delete</button><button type="button" className="sp-btn" onClick={() => setSure(false)}>Keep it</button></span>;
}

function History({ d }: { d: Detail }) {
  const label = (k: string) => (k === "scores" ? "Risk score" : d.lists.fields.find((f) => f.key === k)?.label);
  const stamp = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const lines = [
    ...d.decisions.map((t) => ({
      at: t.created_at, who: t.account_email, extra: `Why: ${t.reason}`,
      text: t.action === "Changed" ? `${t.decided_by} changed the tier to ${t.tier_after}. The score gave ${t.calc_tier}.` : `${t.decided_by} approved ${t.tier_after}${t.action === "Imported" ? ` on ${day(t.decided_on)}, as recorded in the workbook` : ""}.`,
    })),
    ...d.events.map((e) => {
      const x = e.detail as { changes?: Record<string, unknown>; now?: { score: number; tier: string }; by?: string; result?: string; tested_on?: string; file?: string };
      const fields = x.changes ? Object.keys(x.changes).map(label).filter(Boolean).join(", ") : "";
      const text = e.kind === "added" ? "Added to the inventory."
        : e.kind === "scored" ? `${x.by} scored it ${x.now?.score}, which gives ${x.now?.tier}.`
        : e.kind === "switch_test" ? `Switch-off test recorded: ${x.result}, ${day(x.tested_on)}.`
        : e.kind === "imported" ? (x.changes ? `Updated from ${x.file}: ${fields || "no fields"}.` : `Imported from ${x.file}.`)
        : `Changed: ${fields}.`;
      return { at: e.created_at, who: e.account_email, text, extra: "" };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const [all, setAll] = useState(false);
  return (
    <section className="mi-card" aria-labelledby="mi-hist-h">
      <h2 id="mi-hist-h" className="mi-h2">History</h2>
      <ul className="mi-hist">
        {(all ? lines : lines.slice(0, 8)).map((l, i) => <li key={i}>{l.text}{l.extra && <div className="mi-soft">{l.extra}</div>}<div className="mi-soft">{stamp(l.at)}{l.who ? `, signed in as ${l.who}` : ""}</div></li>)}
      </ul>
      {lines.length > 8 && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show all {lines.length}</button>}
    </section>
  );
}
