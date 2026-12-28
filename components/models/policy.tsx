"use client";

// The model risk policy that the Board approved, and where it differs from
// what Halvor is set to. Halvor holds what was approved, when and by whom, and
// the signed file. It never changes a setting by itself.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { FileList } from "@/components/models/proof";
import { ErrorLine } from "@/components/models/ui";
import { can, day, modelsApi, stamp, type Access, type PolicyRow, type PolicyView } from "@/lib/modelInventory";

const KEY = ["model-inventory", "policy"];

export function PolicyCard({ access }: { access: Access }) {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.policy, retry: 1 }), qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const draft = async () => { setBusy(true); setErr(null); try { await modelsApi.downloadPolicyDraft(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const [adding, setAdding] = useState(false), [old, setOld] = useState(false);
  const d = q.data;
  const saved = (v?: PolicyView) => { if (v) qc.setQueryData(KEY, v); else qc.invalidateQueries({ queryKey: KEY }); for (const k of [["model-inventory-gaps"], ["model-inventory", "waiting"]]) qc.invalidateQueries({ queryKey: k }); };
  if (!d) return null;
  const now = d.now, row = d.policies[0], may = can(access, "Approver");
  return (
    <section id="policy" className="mi-card" style={{ maxWidth: 820 }} aria-labelledby="mi-policy-h">
      <div className="mi-row"><h2 id="mi-policy-h" className="mi-h2">Your Board&rsquo;s model risk policy</h2>{may && !adding && <button type="button" className={now ? "sp-btn" : "sp-go"} onClick={() => setAdding(true)}>{now ? "Record a new version" : "Record the policy"}</button>}</div>
      {!now && !adding && <p className="mi-text" style={{ marginTop: 10 }}>None on record. The RBI asks for a policy that the Board approves (paragraphs 8 to 10). Write down which version is in force, when it was approved and the number of the minute, and attach the signed copy. The numbers below are kept with it.{!may && " An Approver records it."}</p>}
      {!adding && (
        <div style={{ marginTop: 12 }}>
          <button type="button" className={now ? "sp-link" : "sp-btn"} disabled={busy} onClick={draft}>{busy ? "Making the file…" : "Download a first draft (Word)"}</button>
          <p className="mi-soft" style={{ marginTop: 6 }}>{now ? "A draft for the next version, from the numbers below." : "Nothing written yet? This drafts one from the numbers below, in 15 short parts that follow the guidance."} What only you know is in yellow. Your legal and risk teams check it before the Board sees it.</p>
          <ErrorLine>{err}</ErrorLine>
        </div>
      )}
      {now && row && (
        <>
          <p className="mi-text" style={{ marginTop: 10 }}>Version {now.version}, approved on {day(now.approved_on)} by {now.approved_by}. Minute: {now.minute_no}. {now.review_on ? <span className={now.review_due ? "mi-bad" : undefined}>{now.review_due ? "Its review was due on" : "Next review on"} {day(now.review_on)}.</span> : "No review date is set."}</p>
          {row.note && <p className="mi-soft" style={{ marginTop: 4 }}>{row.note}</p>}
          <p className="mi-soft" style={{ marginTop: 4 }}>Written down by {row.added_by} on {stamp(row.created_at)}{row.account_email && `, signed in as ${row.account_email}`}</p>
          <div className="mi-behind" style={{ marginTop: 14 }}>
            {now.differs.length ? <><p className="mi-text"><b style={{ fontWeight: 500 }}>The policy and Halvor do not say the same</b></p><ul style={{ marginTop: 6 }}>{now.differs.map((x) => <li key={x} className="mi-text" style={{ padding: "3px 0", border: 0 }}>{x}</li>)}</ul><p className="mi-soft" style={{ marginTop: 6 }}>Either change the numbers below, or record the new version that your Board approved.</p></>
              : <p className="mi-text">Every number below is the one kept with this version.</p>}
          </div>
          <Files row={row} access={access} onSaved={saved} />
        </>
      )}
      {adding && (
        <QuickForm submit="Record the policy" onCancel={() => setAdding(false)}
          onSubmit={async (b) => { saved(await modelsApi.savePolicy({ ...b, seen: d.settings })); setAdding(false); }}
          fields={[{ key: "version", label: "Version", required: true, length: 100 }, { key: "approved_on", label: "Approved on", type: "date", required: true, max: d.today }, { key: "approved_by", label: "Approved by", required: true, hint: "Such as the Board, or its risk committee." }, { key: "minute_no", label: "Number of the minute", required: true, length: 200 }, { key: "review_on", label: "Next review on", type: "date" }, { key: "added_by", label: "Your name", required: true }, { key: "note", label: "Note", type: "long", wide: true, length: 2000 }]}>
          <p className="mi-soft" style={{ marginTop: 12 }}>The weights, cut-offs, months and limits saved in Halvor today are kept with this version. If somebody changes them later, Halvor says so here, in the RBI check and in the reports. If they are not what the Board approved, correct and save them below first.</p>
        </QuickForm>
      )}
      {d.policies.length > 1 && <button type="button" className="sp-link" style={{ marginTop: 12 }} aria-expanded={old} onClick={() => setOld(!old)}>{old ? "Hide earlier versions" : `Earlier versions, ${d.policies.length - 1}`}</button>}
      {old && <ul className="mi-hist">{d.policies.slice(1).map((p) => <li key={p.id}>Version {p.version}, approved on {day(p.approved_on)} by {p.approved_by}. Minute: {p.minute_no}.<Files row={p} access={access} onSaved={saved} /></li>)}</ul>}
    </section>
  );
}

function Files({ row, access, onSaved }: { row: PolicyRow; access: Access; onSaved: (v?: PolicyView) => void }) {
  return <FileList files={row.files} access={access} what="Attach the signed policy" onAdd={(f, v) => modelsApi.addPolicyFile(row.id, f, v)} onSaved={(r) => onSaved("policies" in r ? r : undefined)} />;
}
