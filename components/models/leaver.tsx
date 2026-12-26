"use client";

// Someone is leaving: all that is in their name on one list, handed to others
// in one step. What they decided stays theirs.

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { can, count, modelsApi, type Access, type HandedOver, type Holdings } from "@/lib/modelInventory";
import { keepName, lastName } from "@/lib/myName";

const FIRST = 5;

export function Leaver({ access, onClose }: { access: Access; onClose: () => void }) {
  const [id, setId] = useState("");
  const [done, setDone] = useState<HandedOver | null>(null);
  const list = useQuery({ queryKey: ["model-inventory", "people"], queryFn: modelsApi.people, staleTime: 0, retry: 1 });
  const one = useQuery({ queryKey: ["model-inventory", "people", id], queryFn: () => modelsApi.holdings(id), enabled: !!id && !done, staleTime: 0, gcTime: 0, retry: false });
  const others = list.data?.people.filter((p) => !p.person) || [], choice = (p: { id: string; name: string; count: number }) => <option key={p.id} value={p.id}>{p.name} ({p.count})</option>;
  return (
    <section className="mi-card" aria-labelledby="mi-lv-h">
      <div className="mi-row"><h2 id="mi-lv-h" className="mi-h2">Someone is leaving</h2><button type="button" className="sp-btn" onClick={onClose}>Close</button></div>
      {done ? (
        <div role="status">
          <p className="mi-text" style={{ marginTop: 10 }}>{done.moved > 0 && `${count(done.moved, "line was", "lines were")} handed over${done.models ? `, on ${count(done.models, "model")}` : ""}. Each model has it in its history.`}{done.removed && ` ${done.removed} can no longer open this inventory.`}</p>
          {done.left.kinds.length > 0 && <p className="mi-text" style={{ marginTop: 6 }}>Still in this name: {done.left.kinds.map((k) => `${k.label} (${k.items.length})`).join(", ")}.</p>}
          <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => { setDone(null); setId(""); void list.refetch(); }}>Someone else</button></div>
        </div>
      ) : <>
        <p className="mi-text" style={{ margin: "8px 0 14px" }}>Choose a name to see everything it holds, then hand it to others in one step.</p>
        <Labelled label="Who is leaving" hint={`A name that is not here holds nothing.${can(access, "Admin") ? " Then only their sign-in is left to take away, in the team below." : ""}`}>{(f) => <select id={f} data-not-typed style={{ maxWidth: 420 }} value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose a name</option>{list.data?.people.filter((p) => p.person).map(choice)}{others.length > 0 && <optgroup label="Committees, teams and companies">{others.map(choice)}</optgroup>}</select>}</Labelled>
        {list.data?.people.length === 0 && <p className="mi-soft" style={{ marginTop: 10 }}>Nobody is named on a model or a requirement yet.</p>}
        {(list.isError || one.isError) && <ErrorLine>{((list.error || one.error) as Error).message}</ErrorLine>}
        {one.isFetching && !one.data && <p className="mi-soft" style={{ marginTop: 12 }} role="status">Loading…</p>}
        {one.data && <HandForm key={id} h={one.data} access={access} onDone={setDone} />}
      </>}
    </section>
  );
}

function HandForm({ h, access, onDone }: { h: Holdings; access: Access; onDone: (r: HandedOver) => void }) {
  const qc = useQueryClient(), admin = can(access, "Admin");
  const team = useQuery({ queryKey: ["model-inventory", "team"], queryFn: modelsApi.team, enabled: admin, retry: 1 }).data;
  const [all, setAll] = useState("");
  const [to, setTo] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [f, setF] = useState(() => ({ reason: "", done_by: lastName(), remove: "" }));
  const [warnings, setWarnings] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Someone may take one kind, and one name may take all the rest.
  const who = (k: string) => (to[k] ?? all).trim();
  const named = h.kinds.filter((k) => who(k.key));
  // Only a guess from the address, so it warns and does not stop anyone.
  const words = (s: string) => s.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2), taking = team?.members.find((m) => m.id === f.remove)?.email || "", box = words(taking.split("@")[0]);
  const receiver = taking ? [...new Set(h.kinds.map((k) => who(k.key)).filter(Boolean))].find((x) => words(x).some((w) => box.includes(w)) && !words(h.name).some((w) => box.includes(w))) : undefined;
  // A warning is about the names as they were. Another name is checked again.
  const change = (fn: () => void) => { setWarnings(null); setErr(null); fn(); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.handOver({ from: h.name, to: Object.fromEntries(named.map((k) => [k.key, who(k.key)])), reason: f.reason, done_by: f.done_by, ...(f.remove && { remove: f.remove }), ...(warnings && { seen: warnings }) });
      keepName(f.done_by);
      onDone(r);
      void qc.invalidateQueries({ predicate: (x) => /^model-inventory/.test(String(x.queryKey[0])) && x.queryKey[1] !== "people" });
    } catch (x) {
      const e2 = x as Error & { code?: string; body?: { warnings?: string[] } };
      if (e2.code === "NOT_INDEPENDENT" && e2.body?.warnings) setWarnings(e2.body.warnings); else setErr(e2.message);
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="mi-decide">
      <div className="mi-form"><Labelled label="Give everything to" hint="Or name somebody for each part below. What has no name stays where it is.">{(id) => <input id={id} value={all} maxLength={300} onChange={(e) => change(() => setAll(e.target.value))} />}</Labelled></div>
      <ul className="mi-hist">
        {h.kinds.map((k) => (
          <li key={k.key}>
            <div className="mi-row" style={{ alignItems: "flex-start" }}>
              <div className="min-w-0" style={{ flex: "1 1 280px" }}>
                <b style={{ fontWeight: 500 }}>{k.label}</b> <span className="mi-soft">{k.items.length}</span>
                {(open === k.key ? k.items : k.items.slice(0, FIRST)).map((x) => <div key={x.id} className="mi-soft"><Link href={x.model_id ? `/models/${x.model_id}` : "/models/gaps"}>{x.title}</Link></div>)}
                {k.items.length > FIRST && <button type="button" className="sp-link" onClick={() => setOpen(open === k.key ? null : k.key)}>{open === k.key ? "Show fewer" : `Show all ${k.items.length}`}</button>}
              </div>
              <div style={{ flex: "0 1 260px" }}><Labelled label="Goes to">{(id) => <input id={id} aria-label={`${k.label} goes to`} value={to[k.key] ?? all} maxLength={300} onChange={(e) => change(() => setTo({ ...to, [k.key]: e.target.value }))} />}</Labelled></div>
            </div>
          </li>
        ))}
      </ul>
      {h.beside.length > 0 && <div className="mi-behind"><p className="mi-text">Also named together with somebody else. Halvor leaves these alone, so change them yourself.</p><ul style={{ marginTop: 6 }}>{h.beside.map((x, i) => <li key={i} className="mi-text"><Link href={x.model_id ? `/models/${x.model_id}` : "/models/gaps"}>{x.title}</Link>. {x.label}: {x.value}</li>)}</ul></div>}
      {h.decided.length > 0 && <p className="mi-soft" style={{ marginTop: 14 }}>Stays in the name of {h.name}: {h.decided.map((x) => `${x.what} (${x.count})`).join(", ")}. A decision already made is never moved to somebody else.</p>}
      <div className="mi-form" style={{ marginTop: 16 }}>
        <Labelled wide label="Why" required hint="It goes in the history of each model.">{(id) => <textarea id={id} rows={2} value={f.reason} maxLength={1000} onChange={(e) => setF({ ...f, reason: e.target.value })} />}</Labelled>
        <Labelled label="Your name" required>{(id) => <input id={id} value={f.done_by} maxLength={300} onChange={(e) => setF({ ...f, done_by: e.target.value })} />}</Labelled>
        {admin && !!team?.members.length && <Labelled label="Take their sign-in away too" hint="They can no longer open this inventory from that moment.">{(id) => <select id={id} value={f.remove} onChange={(e) => setF({ ...f, remove: e.target.value })}><option value="">Not now</option>{team.members.filter((m) => m.email !== team.me.email).map((m) => <option key={m.id} value={m.id}>{m.email}</option>)}</select>}</Labelled>}
      </div>
      {receiver && <p className="mi-text mi-bad" style={{ marginTop: 10 }} role="status">{taking} looks like the sign-in of {receiver}, who takes over. Choose the sign-in of {h.name}.</p>}
      {warnings && <div className="mi-behind" role="alert"><p className="mi-error">Someone would check their own work. The guidance asks for a validator who is independent.</p><ul style={{ marginTop: 6 }}>{warnings.map((w) => <li key={w} className="mi-text">{w}</li>)}</ul></div>}
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !(named.length || f.remove) || !f.reason.trim() || !f.done_by.trim()}>{busy ? "Handing over…" : warnings ? "Hand over anyway" : "Hand over"}</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}
