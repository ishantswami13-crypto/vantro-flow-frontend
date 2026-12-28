"use client";

// The sign-off of who has access: everyone with a sign-in, each one kept,
// changed or removed, then signed by an Admin. Earlier ones stay as they were.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { downloadCsv } from "@/components/command/Charts";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { can, count, csvCell, day, istDay, modelsApi, stamp, type Access, type AccessReview, type AccessReviews } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const KEY = ["model-inventory", "access-reviews"];
const LEVELS: Access[] = ["Viewer", "Editor", "Approver", "Admin"];
const at = (v: string | null) => (v ? stamp(v) : "");

export function AccessReviewCard({ access }: { access: Access }) {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.accessReviews, staleTime: 0, retry: 1 });
  const [going, setGoing] = useState(false);
  const d = q.data, last = d?.reviews[0];
  return (
    <section className="mi-card" aria-labelledby="mi-ar-h">
      <div className="mi-row"><h2 id="mi-ar-h" className="mi-h2">Sign off who has access</h2>{d?.people && !going && <button type="button" className={!last || d.overdue ? "sp-go" : "sp-btn"} onClick={() => setGoing(true)}>Go through the list</button>}</div>
      {q.isError && <ErrorLine>{(q.error as Error).message}</ErrorLine>}
      {d && <p className="mi-text" style={{ marginTop: 10 }}>{last ? <>Last signed off on {day(d.last_on)} by {last.signed_by}. {d.overdue ? <span className="mi-bad">The next one was due on {day(d.next_on)}.</span> : `The next one is due on ${day(d.next_on)}.`}</> : "Nobody has signed this off yet. Go through the list once a quarter, so that nobody keeps access they no longer need."}{!can(access, "Admin") && " An Admin does this."}</p>}
      {going && d?.people && <Going key={d.reviews.length} d={d} onCancel={() => setGoing(false)} onDone={() => setGoing(false)} />}
      {!!d?.reviews.length && <div className="mi-group"><h3 className="mi-h3" style={{ margin: 0 }}>Earlier sign-offs</h3><ul className="mi-hist" style={{ marginTop: 6 }}>{d.reviews.map((r) => <Past key={r.id} r={r} />)}</ul></div>}
    </section>
  );
}

function Going({ d, onCancel, onDone }: { d: AccessReviews; onCancel: () => void; onDone: () => void }) {
  const qc = useQueryClient();
  // The list is held as it was opened, so that what is signed is what was read.
  const [people] = useState(d.people!);
  const fixed = (p: { id: string; owner: boolean }) => p.owner || p.id === d.me;
  const [said, setSaid] = useState<Record<string, { did?: string; to?: string }>>(() => Object.fromEntries(people.map((p) => [p.id, fixed(p) ? { did: "Keep" } : {}])));
  const [by, setBy] = useState(lastName);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const left = people.filter((p) => !said[p.id].did || (said[p.id].did === "Change level" && !said[p.id].to)).length;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.signAccess({ people: people.map((p) => ({ id: p.id, level: p.level, ...said[p.id] })), signed_by: by, note });
      keepName(by);
      qc.setQueryData(KEY, r);
      void qc.invalidateQueries({ queryKey: ["model-inventory", "team"] });
      onDone();
    } catch (x) { setErr((x as Error).message); setBusy(false); if ((x as { code?: string }).code === "STATE_CHANGED") void qc.invalidateQueries({ queryKey: KEY }); }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <ul className="mi-hist" style={{ marginTop: 0 }}>
        {people.map((p) => {
          const s = said[p.id];
          return (
            <li key={p.id}>
              <div className="mi-row" style={{ alignItems: "flex-start" }}>
                <div className="min-w-0" style={{ flex: "1 1 260px" }}>{p.email}<div className="mi-soft">{p.level}{p.owner ? ", owns this inventory" : `, joined ${at(p.joined_at)}`}. {p.last_wrote_at ? `Last wrote in the record ${at(p.last_wrote_at)}.` : "Never wrote in the record."} {p.code_on ? "Sign-in code on." : "No sign-in code."}</div></div>
                {fixed(p) ? <span className="mi-soft">{p.owner ? "Stays, as the owner" : "This is you. Another Admin can change it."}</span> : (
                  <div>
                    <div className="mi-seg" role="group" aria-label={`Access of ${p.email}`}>{d.did.map((x) => <button key={x} type="button" aria-pressed={s.did === x} onClick={() => setSaid({ ...said, [p.id]: { did: x } })}>{x}</button>)}</div>
                    {s.did === "Change level" && <select aria-label={`New level for ${p.email}`} style={{ display: "block", marginTop: 8 }} value={s.to || ""} onChange={(e) => setSaid({ ...said, [p.id]: { ...s, to: e.target.value } })}><option value="">Choose a level</option>{LEVELS.filter((l) => l !== p.level).map((l) => <option key={l}>{l}</option>)}</select>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mi-soft" style={{ marginTop: 10 }}>Halvor knows when someone last wrote something. It does not record who only looked.</p>
      <div className="mi-form" style={{ marginTop: 14 }}>
        <Labelled label="Your name" required>{(id) => <input id={id} value={by} maxLength={300} onChange={(e) => setBy(e.target.value)} />}</Labelled>
        <Labelled label="Note">{(id) => <input id={id} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />}</Labelled>
      </div>
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || left > 0 || !by.trim()}>{busy ? "Signing…" : "Make the changes and sign"}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><span className="mi-soft" role="status">{left ? `${left} still to decide` : ""}</span><ErrorLine>{err}</ErrorLine></div>
      <p className="mi-soft" style={{ marginTop: 10 }}>Changes take effect at once. A sign-off cannot be edited later.</p>
    </form>
  );
}

function Past({ r }: { r: AccessReview }) {
  const [open, setOpen] = useState(false);
  const changed = r.people.filter((p) => p.did !== "Keep").length;
  const csv = () => downloadCsv(`who-has-access-${istDay(r.created_at)}`, ["Email", "Level", "Joined", "Last wrote in the record", "Sign-in code", "Decision", "Level after", "Signed by", "Signed in as", "Signed on", "Note"],
    r.people.map((p) => [csvCell(p.email), p.level, p.owner ? "Owns this inventory" : at(p.joined_at), at(p.last_wrote_at), p.code_on ? "Yes" : "No", p.did, p.level_after || "None", csvCell(r.signed_by), csvCell(r.account_email), at(r.created_at), csvCell(r.note)]));
  return (
    <li>
      <div className="mi-row"><span className="min-w-0">{r.signed_by}, {stamp(r.created_at)}<span className="mi-soft" style={{ display: "block" }}>{count(r.people.length, "person", "people")}, {changed ? `${changed} changed or removed` : "all kept"}{r.account_email && `. Signed in as ${r.account_email}`}</span>{r.note && <span className="mi-soft" style={{ display: "block" }}>{r.note}</span>}</span>
        <span className="flex gap-4"><button type="button" className="sp-link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"}</button><button type="button" className="sp-link" onClick={csv}>Download (CSV)</button></span></div>
      {open && <ul className="mi-files" style={{ marginTop: 8 }}>{r.people.map((p) => <li key={p.email}><span>{p.email}</span><span className="mi-soft">{p.level}{p.did === "Keep" ? ", kept" : p.did === "Remove" ? ", removed" : ` to ${p.level_after}`}</span></li>)}</ul>}
    </li>
  );
}
