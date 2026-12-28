"use client";

// Who works in this inventory and what each may do, the second person rule,
// the check that nobody changed the history behind Halvor's back, and the end:
// a copy of everything, then its deletion.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TwoStepCard } from "@/components/auth/TwoStepCard";
import { AccessReviewCard } from "@/components/models/accessReview";
import { useFreshInventory } from "@/components/models/former";
import { CheckFile } from "@/components/models/fileCheck";
import { QuickForm } from "@/components/models/forms";
import { SignInsCard } from "@/components/models/signIns";
import { Leaver } from "@/components/models/leaver";
import { ErrorLine, Labelled, LoadProblem, ModelsShell } from "@/components/models/ui";
import { OFFLINE } from "@/lib/offline";
import { can, count, modelsApi, stamp, type Access, type Team, type Trust } from "@/lib/modelInventory";
import { lastName } from "@/lib/myName";

const MAY: Record<Access, string> = { Viewer: "looks at everything", Editor: "also keeps the record", Approver: "also approves and switches models off", Admin: "also manages settings, the AI switch and the team" };
const KEY = ["model-inventory", "team"];
const codeWord = (on: boolean) => (on ? "Sign-in code on" : "No sign-in code yet");

export default function TeamPage() {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.team, retry: 1 });
  return (
    <ModelsShell title="Team and security" note="Give each person their own sign-in, so the history shows who did what.">
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {q.data && <div className="mi-col" style={{ maxWidth: 820 }}><People t={q.data} />{can(q.data.me.access, "Approver") && <Leaving access={q.data.me.access} />}<AccessReviewCard access={q.data.me.access} />{q.data.me.access === "Admin" && <TwoPeople t={q.data} />}<TwoStepCard onOn={() => q.refetch()} />{q.data.me.access === "Admin" && <NeedCode t={q.data} />}{q.data.me.access === "Admin" && <SignInsCard />}<RecordCheck /><CheckFile />{q.data.me.access === "Admin" && <Handover />}{!q.data.me.member && !q.data.members.length && <Join />}</div>}
    </ModelsShell>
  );
}

function People({ t }: { t: Team }) {
  const qc = useQueryClient();
  const admin = t.me.access === "Admin";
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState<{ code: string; email: string; days: number } | null>(null);
  const [sure, setSure] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<Team>) => { setBusy(true); setErr(null); try { qc.setQueryData(KEY, await fn()); setSure(null); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mi-card" aria-labelledby="mi-team-h">
      <div className="mi-row"><h2 id="mi-team-h" className="mi-h2">People</h2>{admin && !adding && <button type="button" className="sp-go" onClick={() => { setCode(null); setAdding(true); }}>Add a person</button>}</div>
      {adding && <QuickForm submit="Make a code" onCancel={() => setAdding(false)} fields={[{ key: "email", label: "Email they sign in with", required: true, length: 320 }, { key: "access", label: "What they may do", type: "choice", options: t.levels, required: true, hint: "Each level can do all that the one before it can." }]}
        onSubmit={async (b) => { const { code: made, days, ...rest } = await modelsApi.invite({ email: b.email, access: b.access }); setCode({ code: made, email: b.email, days }); setAdding(false); qc.setQueryData(KEY, rest); }} />}
      {code && (
        <div style={{ marginTop: 14 }} role="status">
          <p className="mi-text" style={{ marginBottom: 8 }}>Give this code to {code.email} yourself. Halvor sends no email and cannot show it again. It works once, for {code.days} days.</p>
          <code className="mi-code">{code.code}</code>
          <p className="mi-soft" style={{ marginTop: 8 }}>They sign in to Halvor with that email, open Team and security, and enter it.{OFFLINE && " If they have no account yet, whoever runs this server makes one with that email first."}</p>
          <button type="button" className="sp-link" style={{ marginTop: 6 }} onClick={() => setCode(null)}>I have copied it</button>
        </div>
      )}
      <dl className="mi-soft" style={{ margin: "14px 0 0" }}>{t.levels.map((l) => <div key={l}><dt style={{ display: "inline", color: "#2B2926" }}>{l}</dt><dd style={{ display: "inline", margin: 0 }}> {MAY[l]}.</dd></div>)}</dl>
      <div className="mi-table" style={{ marginTop: 16 }}>
        <div className="mi-tr mi-people"><span style={{ overflowWrap: "anywhere" }}>{t.owner}<span className="mi-sub">Owns this inventory. {codeWord(t.owner_code_on)}</span></span><span>Admin</span><span /></div>
        {t.members.map((m) => (
          <div key={m.id} className="mi-tr mi-people">
            <span style={{ overflowWrap: "anywhere" }}>{m.email}<span className="mi-sub">Joined {stamp(m.joined_at)}. {codeWord(m.code_on)}</span></span>
            <span>{admin ? <select aria-label={`What ${m.email} may do`} value={m.access} disabled={busy} onChange={(e) => run(() => modelsApi.setAccess(m.id, e.target.value))}>{t.levels.map((l) => <option key={l}>{l}</option>)}</select> : m.access}</span>
            <span>{admin && (sure === m.id ? <><button type="button" className="sp-btn" disabled={busy} onClick={() => run(() => modelsApi.removeMember(m.id))}>Yes, remove</button><span className="mi-sub">Hand over their work first, under <a href="#mi-lvb-h">Someone is leaving</a>.</span></> : <button type="button" className="sp-link" onClick={() => setSure(m.id)}>Remove</button>)}</span>
          </div>
        ))}
        {t.invites.map((i) => <div key={i.id} className="mi-tr mi-people"><span style={{ overflowWrap: "anywhere" }}>{i.email}<span className="mi-sub">Has not joined. The code ends {stamp(i.expires_at)}</span></span><span>{i.access}</span><span><button type="button" className="sp-link" disabled={busy} onClick={() => run(() => modelsApi.cancelInvite(i.id))}>Take back</button></span></div>)}
      </div>
      <ErrorLine>{err}</ErrorLine>
      {t.log.length > 0 && (
        <div className="mi-group">
          <h3 className="mi-h3" style={{ margin: 0 }}>What changed in the team</h3>
          <ul className="mi-hist" style={{ marginTop: 6 }}>{(all ? t.log : t.log.slice(0, 5)).map((l, i) => <li key={i}>{l.detail.did.charAt(0).toUpperCase() + l.detail.did.slice(1)}{l.detail.email ? `: ${l.detail.email}` : ""}{l.detail.access ? `, ${l.detail.was ? `${l.detail.was} to ` : ""}${l.detail.access}` : ""}<div className="mi-soft">{stamp(l.created_at)}{l.account_email ? `, by ${l.account_email}` : ""}{l.detail.why ? `. Why: ${l.detail.why}` : ""}</div></li>)}</ul>
          {t.log.length > 5 && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show all {t.log.length}</button>}
        </div>
      )}
    </section>
  );
}

function Leaving({ access }: { access: Access }) {
  const [open, setOpen] = useState(false);
  if (open) return <Leaver access={access} onClose={() => setOpen(false)} />;
  return (
    <section className="mi-card" aria-labelledby="mi-lvb-h">
      <div className="mi-row"><h2 id="mi-lvb-h" className="mi-h2">Someone is leaving</h2><button type="button" className="sp-btn" onClick={() => setOpen(true)}>Hand over their work</button></div>
      <p className="mi-text" style={{ marginTop: 10 }}>See every model, finding and requirement in one person&rsquo;s name, and give them to others in one step.</p>
    </section>
  );
}

function TwoPeople({ t }: { t: Team }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [why, setWhy] = useState(false);
  const flip = async () => { if (t.two_people) { setWhy(true); return; } setBusy(true); setErr(null); try { qc.setQueryData(KEY, await modelsApi.twoPeople(true)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mi-card" aria-labelledby="mi-two-h">
      <div className="mi-row"><h2 id="mi-two-h" className="mi-h2">A second person must approve: {t.two_people ? "on" : "off"}</h2><button type="button" className="sp-btn" disabled={busy} onClick={flip}>{t.two_people ? "Turn it off" : "Turn it on"}</button></div>
      <p className="mi-text" style={{ marginTop: 10 }}>When it is on, the sign-in that scored a model cannot approve its tier, and the sign-in that asked for a change cannot approve it. Neither the scorer nor the developer lets a model go live, and whoever switched a model off cannot start it again alone.</p>
      {why && <QuickForm submit="Turn it off" onCancel={() => setWhy(false)} onSubmit={async (b) => { qc.setQueryData(KEY, await modelsApi.twoPeople(false, b.why)); setWhy(false); }} fields={[{ key: "why", label: "Why one person may now approve alone", type: "long", required: true, wide: true, hint: "It stays in the history, and the list for an inspector names the days without the rule." }]} />}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

function NeedCode({ t }: { t: Team }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const flip = async () => { setBusy(true); setErr(null); try { qc.setQueryData(KEY, await modelsApi.needCode(!t.two_step)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const without = [...(t.owner_code_on ? [] : [t.owner]), ...t.members.filter((m) => !m.code_on).map((m) => m.email)].length;
  return (
    <section className="mi-card" aria-labelledby="mi-nc-h">
      <div className="mi-row"><h2 id="mi-nc-h" className="mi-h2">Everyone needs a sign-in code: {t.two_step ? "on" : "off"}</h2><button type="button" className="sp-btn" disabled={busy} onClick={flip}>{t.two_step ? "Turn it off" : "Turn it on"}</button></div>
      <p className="mi-text" style={{ marginTop: 10 }}>When it is on, nobody can open this inventory until they have turned on their own sign-in code.{without > 0 && ` ${count(without, "person")} ${without === 1 ? "does" : "do"} not have one yet.`}</p>
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}

const WHAT: Record<Trust["problems"][number]["problem"], string> = {
  chain: "The chain is broken here", changed: "A line of history was changed", missing: "A line of history is gone", added: "A line was put in without Halvor", record: "A record does not match its history", file: "An attached file was changed or is gone", signature: "A signature in the history was changed", rewritten: "The history is not the one that was signed",
};
const TABLE: Record<string, string> = {
  mi_tier_decisions: "tier decisions", mi_events: "history", mi_switch_actions: "switch-offs", mi_switch_tests: "switch-off tests", mi_model_versions: "model versions", mi_lifecycle_versions: "versions of validations, findings, changes and checks", mi_report_sections: "validation reports",
  mi_ai_drafts: "AI drafts", mi_ai_draft_decisions: "decisions on AI drafts", mi_ai_switch: "the AI switch", mi_suggestions: "suggestions", mi_suggestion_decisions: "decisions on suggestions", mi_readiness: "readiness checks", mi_models: "models", mi_validations: "validations", mi_findings: "findings", mi_changes: "changes", mi_checks: "performance checks", mi_incidents: "incidents", mi_incident_steps: "steps on incidents", mi_proofs: "proof files", mi_proof_withdrawals: "files taken back", mi_claims: "the detail behind each yes", mi_go_live: "approvals to go live", mi_imports: "imports", mi_policies: "the Board policy", mi_settings: "settings", mi_kind_checks: "answers on model or rule", mi_access_reviews: "sign-offs of who has access",
};

function RecordCheck() {
  const [r, setR] = useState<Trust | null>(null);
  const [old, setOld] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => { setBusy(true); setErr(null); try { setR(await modelsApi.trust()); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mi-card" aria-labelledby="mi-rc-h">
      <div className="mi-row"><h2 id="mi-rc-h" className="mi-h2">Record check</h2><button type="button" className="sp-btn" disabled={busy} onClick={go}>{busy ? "Checking…" : "Check the record"}</button></div>
      <p className="mi-text" style={{ marginTop: 10 }}>Every line of history holds the fingerprint of the line before it. This check finds a line that was changed, removed or slipped in directly in the database.</p>
      <ErrorLine>{err}</ErrorLine>
      {r && (
        <div style={{ marginTop: 14 }} role="status">
          {r.problems.length === 0 ? <p className="mi-check is-good">{r.seal ? `All ${r.seal.entries.toLocaleString("en-IN")} lines are as they were written.` : "There is no history yet."}</p> : (
            <><p className="mi-error">{r.problems.length === 200 ? "200 or more problems" : count(r.problems.length, "problem")} found. Tell your security team before anyone changes more.</p>
              <ul className="mi-hist">{r.problems.slice(0, 20).map((p, i) => <li key={i}>{WHAT[p.problem]}: {TABLE[p.line_table] || p.line_table}{p.seq ? `, line ${p.seq}` : ""}<div className="mi-soft">{p.line_id}</div></li>)}</ul></>
          )}
          {r.signed.compared > 0 && <p className="mi-soft" style={{ marginTop: 8 }}>{`${count(r.signed.compared, "signature")} ${r.signed.compared === 1 ? "was" : "were"} compared with this history, too.`} They are made with a secret that is not in the database.</p>}
          {r.signed.other > 0 && <p className="mi-error" style={{ marginTop: 8 }}>{`${count(r.signed.other, "line")} ${r.signed.other === 1 ? "is" : "are"} signed with another key, so ${r.signed.other === 1 ? "it was" : "they were"} not compared.`} That is right if Halvor moved to another computer without its secrets file. If it did not, somebody else wrote {r.signed.other === 1 ? "it" : "them"}. <span className="mi-print">{r.signed.other_keys.join(", ")}</span></p>}
          {r.seal && <><p className="mi-soft" style={{ margin: "12px 0 6px" }}>Today&rsquo;s seal: {r.seal.entries} lines. It is also printed on each Board report.</p><code className="mi-code">{r.seal.hash}</code></>}
        </div>
      )}
      <div style={{ marginTop: 14 }}>
        {!old ? <button type="button" className="sp-link" onClick={() => setOld(true)}>Compare with a seal from an older report</button> : (
          <QuickForm submit="Compare" busyText="Comparing…" onCancel={() => { setOld(false); setAnswer(null); }} fields={[{ key: "entries", label: "Lines", required: true }, { key: "hash", label: "Seal", required: true, wide: true }]}
            onSubmit={async (b) => { const x = await modelsApi.checkSeal(Number(b.entries), b.hash); setAnswer(x.match ? `It matches. The history up to ${stamp(x.at!)} is the one on that report.` : "It does not match. Check the typing. If it is right, the history before that report was rewritten."); throw new Error(""); }} />
        )}
        {answer && <p className="mi-text" style={{ marginTop: 10 }} role="status">{answer}</p>}
      </div>
      <p className="mi-soft" style={{ marginTop: 12 }}>The check covers the history, the models with everything about them, the proof files and the settings. It does not cover the notes in the RBI check. Somebody with the database alone cannot make the signatures. Somebody with the whole computer could. Keep the Board reports somewhere else, so an old seal can prove it.</p>
    </section>
  );
}

function Handover() {
  const qc = useQueryClient();
  const key = ["model-inventory", "handover"];
  const q = useQuery({ queryKey: key, queryFn: modelsApi.handover, retry: 1 });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(() => ({ confirm: "", erased_by: lastName(), elsewhere: "" }));
  const [busy, setBusy] = useState<"copy" | "erase" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const d = q.data, copy = d?.copy;
  const run = async (what: "copy" | "erase", fn: () => Promise<unknown>) => {
    setBusy(what); setErr(null);
    try {
      await fn();
      if (what === "erase") { setOpen(false); setGone(true); setF({ confirm: "", erased_by: "", elsewhere: "" }); await qc.invalidateQueries({ queryKey: ["model-inventory"] }); } else await q.refetch();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const second = !!d?.two_people && !!copy?.mine;
  return (
    <section className="mi-card" aria-labelledby="mi-end-h">
      <div className="mi-row"><h2 id="mi-end-h" className="mi-h2">When the work ends</h2><button type="button" className="sp-btn" disabled={!!busy || !d} onClick={() => run("copy", modelsApi.copyAll)}>{busy === "copy" ? "Making the copy…" : "Download everything"}</button></div>
      <p className="mi-text" style={{ marginTop: 10 }}>You get one file with the inventory in Excel, every report, and every record. After that you can delete it all from Halvor and get a record of the deletion.</p>
      {q.isError && <ErrorLine>{(q.error as Error).message}</ErrorLine>}
      {copy && <p className={copy.current ? "mi-check is-good" : "mi-soft"} style={{ marginTop: 12 }} role="status">{copy.current ? `The copy of ${stamp(copy.at)} holds everything.` : `Something changed after the copy of ${stamp(copy.at)}. Download it again before you delete.`}</p>}
      {gone && <p className="mi-check is-good" style={{ marginTop: 12 }} role="status">Everything was deleted. Keep the record that was just downloaded.</p>}
      {copy?.current && !open && (second ? <p className="mi-soft" style={{ marginTop: 10 }}>A second person must approve here, so another Admin has to delete it.</p> : <button type="button" className="sp-link" style={{ marginTop: 10 }} onClick={() => { setErr(null); setOpen(true); }}>Delete everything from Halvor</button>)}
      {open && copy?.current && !second && d && (
        <form className="mi-decide" onSubmit={(e) => { e.preventDefault(); void run("erase", () => modelsApi.eraseAll(f)); }}>
          <p className="mi-text" style={{ marginBottom: 12 }}>This deletes every model, review, report and line of history of {d.company}, and removes everyone from the team. It cannot be undone. Database backups keep the data until they run out.</p>
          <div className="mi-form">
            <Labelled label="Your name" required>{(id) => <input id={id} value={f.erased_by} maxLength={200} onChange={(e) => setF({ ...f, erased_by: e.target.value })} />}</Labelled>
            <Labelled label={`Type ${d.company}`} required>{(id) => <input id={id} value={f.confirm} autoComplete="off" onChange={(e) => setF({ ...f, confirm: e.target.value })} />}</Labelled>
            <Labelled wide label="Copies outside Halvor" hint="Say what was done with files on laptops and in email, and when the backups run out. It is printed on the record.">{(id) => <textarea id={id} rows={2} value={f.elsewhere} maxLength={2000} onChange={(e) => setF({ ...f, elsewhere: e.target.value })} />}</Labelled>
          </div>
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={!!busy || !f.erased_by.trim() || f.confirm.trim().toLowerCase() !== d.company.toLowerCase()}>{busy === "erase" ? "Deleting…" : "Delete everything"}</button><button type="button" className="sp-btn" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>
      )}
      <ErrorLine>{err}</ErrorLine>
      {!!d?.erasures.length && <div className="mi-group"><h3 className="mi-h3" style={{ margin: 0 }}>Records of deletion</h3><ul className="mi-hist" style={{ marginTop: 6 }}>{d.erasures.map((x) => <li key={x.id}>{x.company}, deleted by {x.by}<div className="mi-soft">{x.at}</div><button type="button" className="sp-link" onClick={() => { setErr(null); modelsApi.downloadErasure(x.id).catch((e) => setErr((e as Error).message)); }}>Download the record (PDF)</button></li>)}</ul></div>}
    </section>
  );
}

function Join() {
  const fresh = useFreshInventory();
  const [open, setOpen] = useState(false);
  return (
    <section className="mi-card" aria-labelledby="mi-join-h">
      <div className="mi-row"><h2 id="mi-join-h" className="mi-h2">Were you given a code?</h2>{!open && <button type="button" className="sp-btn" onClick={() => setOpen(true)}>Join a team</button>}</div>
      {open && <QuickForm submit="Join" busyText="Joining…" onCancel={() => setOpen(false)} fields={[{ key: "code", label: "Code", required: true, wide: true }]} onSubmit={async (b) => { await modelsApi.join(b.code); await fresh(); }} />}
    </section>
  );
}
