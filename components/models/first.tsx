"use client";

// What to do first: the open points of the whole record in one order, the most
// urgent on top, and one page of the same for the managing director.

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { day, modelsApi, todayIST, type NextStep } from "@/lib/modelInventory";

const FIRST = 3;
/** Which models it is about, unless the line names them already. */
const about = (s: NextStep) => (s.models.length ? `${s.models.map((m) => m.name).join(", ")}${s.more ? ` and ${s.more} more` : ""}` : "");

export function FirstSteps({ onError }: { onError: (m: string | null) => void }) {
  const q = useQuery({ queryKey: ["model-inventory", "waiting", "first"], queryFn: modelsApi.nextSteps, staleTime: 15_000, retry: 1 });
  const [all, setAll] = useState(false), [busy, setBusy] = useState(false);
  const d = q.data;
  if (!d) return null;
  const page = async () => { setBusy(true); onError(null); try { await modelsApi.downloadStanding(); } catch (e) { onError((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mi-card" aria-labelledby="mi-first-h">
      <div className="mi-row"><h2 id="mi-first-h" className="mi-h2">{d.steps.length ? "Do this first" : "Nothing is open"}</h2><button type="button" className="sp-btn" disabled={busy} onClick={page}>{busy ? "Preparing…" : "One page for your CEO (PDF)"}</button></div>
      {!d.steps.length && <p className="mi-text" style={{ marginTop: 6 }}>No open point on any model or requirement today.</p>}
      <ol className="mi-first">
        {(all ? d.steps : d.steps.slice(0, FIRST)).map((s) => (
          <li key={s.key}><Link href={s.href}>
            <span className="min-w-0"><span className="mi-name">{s.what}</span><span className="mi-soft" style={{ display: "block" }}>{s.why}</span>{about(s) && <span className="mi-soft" style={{ display: "block" }}>{about(s)}</span>}</span>
            <span className="mi-soft mi-who">{s.who}{s.due && <span className={s.due < todayIST() ? "mi-bad" : undefined} style={{ display: "block" }}>{s.due < todayIST() ? `was due ${day(s.due)}` : `by ${day(s.due)}`}{s.due_from === "gap" ? ", the date of the RBI requirement" : ""}</span>}</span>
          </Link></li>
        ))}
      </ol>
      {d.steps.length > FIRST && <button type="button" className="sp-link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show ${d.steps.length - FIRST} more`}</button>}
      {all && d.more > 0 && <p className="mi-soft" style={{ marginTop: 8 }}>{d.more} more after these. They come up when these are done.</p>}
    </section>
  );
}
