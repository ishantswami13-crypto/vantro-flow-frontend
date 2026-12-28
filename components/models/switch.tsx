"use client";

// Switching a model off: ask for it, check that it stopped, switch it on
// again. Halvor stops the calls itself only when they pass through Halvor. For
// every other model it keeps the record, and the page says so plainly.

import { useState } from "react";
import Link from "next/link";
import { ErrorLine, Labelled } from "@/components/models/ui";
import { ClaimCard } from "@/components/models/proof";
import { ASKS, SwitchTestForm, YesNo } from "@/components/models/forms";
import { can, count, day, modelsApi, stamp, type Detail, type Changed } from "@/lib/modelInventory";
import { lastName } from "@/lib/myName";

export type Panel = "score" | "approve" | "change" | "edit" | "test" | "off" | "confirm" | "on" | "gateway" | null;
type Saved = (r: Changed) => void;
type Props = { d: Detail; panel: Panel; setPanel: (p: Panel) => void; onSaved: Saved; onStale: () => void };

export function SwitchOff({ d, panel, setPanel, onSaved, onStale }: Props) {
  const m = d.model, off = m.switch, routed = !!d.gateway.set;
  const idle = panel === null, decide = idle && can(d.access, "Approver");
  const c = d.gateway.counts;
  return (
    <>
    <section className="mi-card" aria-label="Who stops it, and what takes over">
      <dl className="mi-dl">
        <div><dt>Who may switch it off</dt><dd className={m.switch_off_by ? undefined : "is-missing"}>{m.switch_off_by || "Nobody is named"}</dd></div>
        <div><dt>What takes over</dt><dd className={m.fallback ? undefined : "is-missing"}>{m.fallback || "Not written down"}{m.claims.fallback?.detail.run_by && <span className="mi-soft" style={{ display: "block" }}>Run by hand by {m.claims.fallback.detail.run_by}</span>}</dd></div>
      </dl>
    </section>
    {m.kind !== "Rule" && !m.builtin && <ClaimCard d={d} k="switch_off" onSaved={onSaved} />}
    <section className="mi-card" aria-labelledby="mi-off-h">
      <div className="mi-row">
        <h2 id="mi-off-h" className="mi-h2">Switch-off</h2>
        {decide && (
          <div className="flex gap-2 flex-wrap">
            {!off && <button type="button" className="sp-btn" onClick={() => setPanel("off")}>Switch it off</button>}
            {off && <button type="button" className="sp-btn" onClick={() => setPanel("on")}>Switch it on again</button>}
            {off && !off.confirmed && <button type="button" className="sp-go" onClick={() => setPanel("confirm")}>Confirm it stopped</button>}
          </div>
        )}
      </div>
      <p className="mi-text" style={{ marginTop: 10 }}>
        {m.builtin ? (off ? "This is Halvor's own AI. It is off, so Halvor sends it nothing." : "This is Halvor's own AI. Switching it off here stops it at once.") : routed
          ? off ? `Halvor is ${d.gateway.set!.fallback_url ? "sending its calls to the fallback" : "stopping its calls"}. Calls that go straight to the model are not stopped.` : "Its calls go through Halvor, so switching it off here stops them from the next call. Calls that go straight to the model are not stopped."
          : off ? "Its calls do not go through Halvor, so your team stops the model itself. Confirm it here once someone has checked." : "Its calls do not go through Halvor. Switching it off here records the decision, and your team stops the model itself."}
      </p>
      {off && <p className="mi-soft" style={{ marginTop: 6 }}>Why: {off.reason}{m.fallback && <><br />What happens now: {m.fallback}</>}</p>}
      {routed && (
        <p className="mi-soft" style={{ marginTop: 6 }} role="status">
          {off ? `${count(c.passed?.n || 0, "call")} let through to the model since it was switched off.` : `${count(c.passed?.n || 0, "call")} let through in the last 7 days.`}
          {off && (c.fallback || c.blocked) ? ` Last call ${c.fallback ? "sent to the fallback" : "stopped"}: ${stamp((c.fallback || c.blocked)!.last_at)}.` : ""}
        </p>
      )}
      {(panel === "off" || panel === "on" || panel === "confirm") && <SwitchForm key={panel} d={d} what={panel} onSaved={onSaved} onCancel={() => setPanel(null)} onStale={onStale} />}

      <div className="mi-group">
        <div className="mi-row"><h3 className="mi-h3" style={{ margin: 0 }}>Tests</h3>{idle && <div className="flex gap-2 flex-wrap"><Link href={`/models/drills?model=${m.id}`} className="sp-btn">Run a timed drill</Link><button type="button" className="sp-btn" onClick={() => setPanel("test")}>Record a test</button></div>}</div>
        {panel === "test" && <SwitchTestForm id={m.id} today={d.today} onSaved={onSaved} onCancel={() => setPanel(null)} />}
        {d.tests.length === 0 ? <p className="mi-text" style={{ marginTop: 10 }}>No test on record.</p> : (
          <ul className="mi-hist">
            {d.tests.map((t) => (
              <li key={t.id}><b className={t.result === "Pass" ? "mi-check is-good" : "mi-bad"} style={{ fontWeight: 500 }}>{t.result}</b> on {day(t.tested_on)}, by {t.tested_by}{t.minutes_to_stop !== null ? `, stopped in ${t.minutes_to_stop} min` : ""}
                {[t.how, t.notes, t.stopped === false && "It did not stop.", t.nothing_calls === false && "Something still called it.", t.fallback_worked === false && "The fallback did not work."].filter(Boolean).map((x) => <div key={x as string} className="mi-soft">{x}</div>)}</li>
            ))}
          </ul>
        )}
      </div>

      {!m.builtin && (d.gateway.available || routed) && <GatewayPart d={d} editing={panel === "gateway"} idle={idle && can(d.access, "Admin")} onEdit={() => setPanel("gateway")} onSaved={onSaved} onCancel={() => setPanel(null)} />}
    </section>
    </>
  );
}

function SwitchForm({ d, what, onSaved, onCancel, onStale }: { d: Detail; what: "off" | "on" | "confirm"; onSaved: Saved; onCancel: () => void; onStale: () => void }) {
  // Whoever checked that it stopped is often somebody else, so that name is typed.
  const [by, setBy] = useState(() => (what === "confirm" ? "" : lastName()));
  const [why, setWhy] = useState("");
  const [drill, setDrill] = useState(false);
  const [yn, setYn] = useState<Record<string, boolean | null>>({ stopped: null, nothing_calls: null, fallback_worked: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const checked = ASKS.every(([k]) => yn[k] === true);
  const failed = ASKS.some(([k]) => yn[k] === false);
  const ready = by.trim() && (what === "confirm" ? checked : why.trim());

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { onSaved(await modelsApi.switch(d.model.id, { action: what === "confirm" ? "confirmed" : what, decided_by: by, reason: why, drill, ...(what === "confirm" ? yn : {}) })); } catch (x) {
      setErr((x as Error).message); setBusy(false);
      if ((x as { status?: number }).status === 409) onStale();
    }
  };
  const label = { off: d.gateway.set ? "Switch it off now" : "Record the switch-off", on: "Switch it on", confirm: "Confirm it stopped" }[what];
  return (
    <form onSubmit={save} className="mi-decide">
      <div className="mi-form">
        {what === "confirm" && ASKS.map(([k, ask]) => <YesNo key={k} label={ask} value={yn[k]} onChange={(b) => setYn({ ...yn, [k]: b })} />)}
        <Labelled label={what === "confirm" ? "Who checked" : "Who is deciding"} required hint={what === "off" && d.model.switch_off_by ? `On record as allowed to: ${d.model.switch_off_by}` : undefined}>{(id) => <input id={id} value={by} maxLength={300} autoFocus={what !== "confirm"} onChange={(e) => setBy(e.target.value)} />}</Labelled>
        <Labelled label={what === "confirm" ? "How you checked" : "Why"} required={what !== "confirm"}>{(id) => <textarea id={id} rows={2} value={why} maxLength={4000} onChange={(e) => setWhy(e.target.value)} />}</Labelled>
      </div>
      {what === "off" && <label className="mi-text flex items-center gap-2" style={{ marginTop: 14 }}><input type="checkbox" checked={drill} onChange={(e) => setDrill(e.target.checked)} /> This is a drill. Once confirmed, it counts as a passed test.</label>}
      {what === "confirm" && failed && <p className="mi-error" style={{ marginTop: 12 }}>Then it is not off yet. Leave it unconfirmed until all three are Yes.</p>}
      <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !ready}>{busy ? "Saving…" : label}</button><button type="button" className="sp-btn" onClick={onCancel}>Cancel</button><ErrorLine>{err}</ErrorLine></div>
    </form>
  );
}

function GatewayPart({ d, editing, idle, onEdit, onSaved, onCancel }: { d: Detail; editing: boolean; idle: boolean; onEdit: () => void; onSaved: Saved; onCancel: () => void }) {
  const set = d.gateway.set;
  const [url, setUrl] = useState(set?.url || "");
  const [fall, setFall] = useState(set?.fallback_url || "");
  const [key, setKey] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<Changed & { key?: string | null }>) => {
    setBusy(true); setErr(null);
    try { const { key: made, ...rest } = await fn(); if (made !== undefined) setKey(made); setSure(false); onSaved(rest); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const open = () => { setUrl(set?.url || ""); setFall(set?.fallback_url || ""); setErr(null); onEdit(); };
  return (
    <div className="mi-group">
      <div className="mi-row"><h3 className="mi-h3" style={{ margin: 0 }}>Calls through Halvor</h3>{idle && <button type="button" className="sp-btn" onClick={open}>{set ? "Change" : "Set up"}</button>}</div>
      {!set && !editing && <p className="mi-text" style={{ marginTop: 10 }}>Have the systems that use this model call Halvor instead of the model. Then a switch-off here stops the calls, not only records them.</p>}
      {set && !editing && (
        <dl className="mi-dl" style={{ marginTop: 14 }}>
          <div className="is-wide"><dt>Goes to</dt><dd>{set.url}</dd></div>
          <div className="is-wide"><dt>When switched off</dt><dd>{set.fallback_url || "The call is refused, and the caller is told that the model is off."}</dd></div>
          <div className="is-wide"><dt>Key</dt><dd>Ends in {set.key_hint}</dd></div>
        </dl>
      )}
      {key && (
        <div style={{ marginTop: 14 }} role="status">
          <p className="mi-text" style={{ marginBottom: 8 }}>Copy the key now. Halvor does not keep it and cannot show it again.</p>
          <code className="mi-code">{`POST /api/model-gateway/${d.model.id}\nX-Halvor-Key: ${key}`}</code>
          <p className="mi-soft" style={{ marginTop: 8 }}>Send this to your Halvor server&rsquo;s address, with the same body and Authorization header as you send to the model today. If Halvor cannot be reached or cannot read the state, the call does not go through.</p>
          <button type="button" className="sp-link" style={{ marginTop: 6 }} onClick={() => setKey(null)}>I have copied it</button>
        </div>
      )}
      {editing && (
        <form className="mi-decide" onSubmit={(e) => { e.preventDefault(); run(() => modelsApi.saveGateway(d.model.id, { url, fallback_url: fall })); }}>
          <div className="mi-form">
            <Labelled label="Model address" required wide>{(id) => <input id={id} type="url" value={url} maxLength={2000} placeholder="https://" autoFocus onChange={(e) => setUrl(e.target.value)} />}</Labelled>
            <Labelled label="Fallback address" wide hint="Where calls go while the model is off. Leave it empty to refuse them.">{(id) => <input id={id} type="url" value={fall} maxLength={2000} placeholder="https://" onChange={(e) => setFall(e.target.value)} />}</Labelled>
          </div>
          <div className="mi-buttons">
            <button type="submit" className="sp-go" disabled={busy || !url.trim()}>{busy ? "Saving…" : set ? "Save" : "Save and make a key"}</button>
            <button type="button" className="sp-btn" onClick={onCancel}>Cancel</button>
            {set && <button type="button" className="sp-btn" disabled={busy} onClick={() => run(() => modelsApi.saveGateway(d.model.id, { url: set.url, fallback_url: set.fallback_url || "", new_key: true }))}>Make a new key</button>}
            {set && !sure && <button type="button" className="sp-btn" onClick={() => setSure(true)}>Stop routing</button>}
          </div>
          {sure && <p className="mi-text" style={{ marginTop: 12 }}>Systems that still call Halvor for this model will be refused. <button type="button" className="sp-btn" disabled={busy} onClick={() => run(() => modelsApi.removeGateway(d.model.id))}>Yes, stop routing</button></p>}
        </form>
      )}
      <ErrorLine>{err}</ErrorLine>
    </div>
  );
}
