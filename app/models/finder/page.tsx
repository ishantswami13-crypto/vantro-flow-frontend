"use client";

// The AI finder: IT runs a script inside the lender's own network, and a person
// ticks what is right in its result. Each one becomes a draft to confirm.

import { useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { DownloadButton, ErrorLine, ModelsShell } from "@/components/models/ui";
import { can, count, day, modelsApi, useOverview, type FoundAi, type Found } from "@/lib/modelInventory";

const RUN = "python3 ai_finder.py --code /path/to/code --logs /path/to/logs";
const LIMITS = ["Models inside software that you buy. Ask each vendor.", "Credit bureau scores, and other scores you receive as a number.", "Models in spreadsheets, and scorecards written as plain rules.", "Anything outside the folders and logs you give it."];

export default function FinderPage() {
  const qc = useQueryClient();
  const access = useOverview().data?.access, editor = !access || can(access, "Editor");
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [r, setR] = useState<Found | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false), [over, setOver] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const read = async (f: File | undefined) => {
    if (!f || busy) return;
    setBusy(true); setErr(null); setR(null); setPicked(new Set()); setFile(f);
    try { setR(await modelsApi.readFound(f)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true); setErr(null);
    try {
      setDone((await modelsApi.addFound(file, [...picked])).added);
      qc.invalidateQueries({ queryKey: ["model-inventory"] }); qc.invalidateQueries({ queryKey: ["model-inventory-vendors"] }); qc.invalidateQueries({ queryKey: ["model-inventory-points"] });
      window.scrollTo(0, 0);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });
  const likely = r?.found.filter((f) => f.sure === "Likely" && !f.model_id && !f.removed_before) || [];
  const groups = r ? ([["Likely", "Code calls it, a model file was seen, or your network called it."], ["Possible", "A weaker sign, such as a setting, a dependency or a blocked call."]] as const).map(([sure, say]) => ({ sure, say, list: r.found.filter((f) => f.sure === sure) })).filter((g) => g.list.length) : [];

  return (
    <ModelsShell title="Find AI" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="A script looks through your own code and network logs for signs of AI models and agents. It gives you a list to check, not a full inventory.">
      {done !== null ? (
        <section className="mi-card" role="status" style={{ maxWidth: 860 }}>
          <h2 className="mi-h2">{count(done, "draft")} added</h2>
          <p className="mi-text" style={{ marginTop: 8 }}>Each one is marked &quot;To confirm&quot;, with its evidence in its history. Next, open it, decide if it is a model, and name its owner.</p>
          <div className="mi-buttons"><Link href="/models?status=To+confirm" className="sp-go">See what to confirm</Link><button type="button" className="sp-btn" onClick={() => { setDone(null); setR(null); setFile(null); }}>Open another result</button></div>
        </section>
      ) : (
        <>
          {!r && (
            <section className="mi-card" style={{ maxWidth: 860 }}>
              <h2 className="mi-h2">1. Your IT team runs the script</h2>
              <p className="mi-text" style={{ margin: "6px 0 12px" }}>It needs Python 3.6 or later and nothing else. It only reads, and it has no code that can connect to a network. Your IT team can read the script before running it.</p>
              <DownloadButton what="finder" primary onError={setErr}>Download the script</DownloadButton>
              <p className="mi-soft" style={{ marginTop: 14 }}>Give it folders of code and settings, and exported proxy, firewall or DNS logs. Keep exports of customer data out of those folders.</p>
              <pre className="mi-code" style={{ marginTop: 10 }} tabIndex={0} aria-label="How to run it">{RUN}</pre>
              <h3 className="mi-h2" style={{ fontSize: 14, marginTop: 18 }}>What it cannot find</h3>
              <ul className="mi-hist" style={{ marginTop: 8 }}>{LIMITS.map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
          )}
          {editor && (
            <div style={{ maxWidth: 860 }} className={`mi-drop ${over ? "is-over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
              {!r && <h2 className="mi-h2">2. Open its result here</h2>}
              <p className="mi-text" role="status">{busy && !r ? "Reading the file…" : r && file ? file.name : "Drop the file ai-finder-result.json here"}</p>
              <button type="button" className={r ? "sp-btn" : "sp-go"} disabled={busy} onClick={() => input.current?.click()}>{r ? "Choose another file" : "Choose the file"}</button>
              <input ref={input} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Result of the AI finder" onChange={(e) => read(e.target.files?.[0])} />
            </div>
          )}
          {!r && <ErrorLine>{err}</ErrorLine>}
          {r && (
            <form className="mi-card" style={{ maxWidth: 860 }} onSubmit={save}>
              <h2 className="mi-h2">{r.found.length ? `${count(r.found.length, "sign")} of AI to check` : "No signs of AI were found"}</h2>
              <p className="mi-text" style={{ marginTop: 6 }}>
                {r.made_on ? `Made on ${day(r.made_on)}. ` : ""}It read {count(r.looked_at.files, "code or settings file")} and {count(r.looked_at.logs, "log")}{r.looked_at.not_read ? `, and could not read ${r.looked_at.not_read}` : ""}. {r.found.length ? "Tick what you want on your list. Nothing is saved yet." : "That does not mean you have none. See what it cannot find, below."}
              </p>
              {r.problems.length > 0 && <ul className="mi-hist">{r.problems.map((x) => <li key={x} className="mi-bad">{x}</li>)}</ul>}
              {likely.length > 0 && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setPicked(new Set([...picked, ...likely.map((f) => f.id)]))}>Tick all likely ones ({likely.length})</button></div>}
              {groups.map((g) => (
                <fieldset key={g.sure} className="mi-factor" style={{ marginTop: 14 }}>
                  <legend>{g.sure} ({g.list.length})<span className="mi-soft" style={{ display: "block", fontWeight: 400 }}>{g.say}</span></legend>
                  <div style={{ clear: "both" }}>{g.list.map((f) => <Row key={f.id} f={f} on={picked.has(f.id)} toggle={() => toggle(f.id)} />)}</div>
                </fieldset>
              ))}
              <details className="mi-factor"><summary className="sp-link">What it cannot find</summary><ul className="mi-hist">{(r.cannot.length ? r.cannot : LIMITS).map((x) => <li key={x}>{x}</li>)}</ul></details>
              {r.found.length > 0 && <div className="mi-scorebar"><span className="mi-soft" role="status">{picked.size ? `${picked.size} chosen` : "Nothing chosen yet"}</span><ErrorLine>{err}</ErrorLine><button type="submit" className="sp-go" disabled={!picked.size || busy}>{busy ? "Adding…" : "Add as drafts"}</button></div>}
            </form>
          )}
        </>
      )}
    </ModelsShell>
  );
}

function Row({ f, on, toggle }: { f: FoundAi; on: boolean; toggle: () => void }) {
  return (
    <div className="mi-pick">
      <label>
        <input type="checkbox" checked={on || !!f.model_id} disabled={!!f.model_id} onChange={toggle} />
        <span className="min-w-0" style={{ overflowWrap: "anywhere" }}>
          <b>{f.name}</b>
          <span className="mi-soft" style={{ display: "block" }}>{[f.type, f.models.join(", ")].filter(Boolean).join(" · ")}</span>
          <span className="mi-soft" style={{ display: "block" }}>{f.model_id ? "Already on your list." : f.removed_before ? `Someone deleted this from your list before. ${f.why}` : f.why}</span>
        </span>
      </label>
      {f.evidence.length > 0 && (
        <details className="mi-evidence"><summary className="sp-link" aria-label={`Evidence for ${f.name}`}>Evidence ({f.evidence.length + f.more})</summary>
          <ul>{f.evidence.map((e, i) => <li key={i}><code>{e.where}</code> {e.what}</li>)}{f.more > 0 && <li>and {f.more} more</li>}</ul>
        </details>
      )}
    </div>
  );
}
