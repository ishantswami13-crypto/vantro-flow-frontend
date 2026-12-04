"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { decisionsApi, money, daysUntil, shortDate, relTime, type DailyBrief as Brief } from "@/lib/decisions";

// The daily brief on Home. One read (GET /api/decisions/brief) answers, in
// order: what changed since the last look, what is at stake, what needs a
// decision and what evidence backs it, what is prepared and waiting, and
// whether earlier actions worked. Everything comes from the ledger and the
// decision records; nothing is estimated here. Amounts stay in their own
// currency. A block with nothing real in it is left out.

// The last look is kept in this browser only: it decides what counts as new.
const LAST_LOOK_KEY = "starlane.brief.lastLook";

const RESULT_LABEL: Record<string, { text: string; tone: "good" | "bad" | "neutral" }> = {
  MET: { text: "Worked", tone: "good" },
  ON_TRACK: { text: "On track", tone: "good" },
  NOT_MET: { text: "Did not work", tone: "bad" },
  OFF_TRACK: { text: "Off track", tone: "bad" },
  ABORTED: { text: "Stopped", tone: "neutral" },
  UNKNOWN: { text: "Unclear", tone: "neutral" },
};

function readLastLook(): string | null {
  try { return window.localStorage.getItem(LAST_LOOK_KEY); } catch { return null; }
}

function perCurrency(map: Record<string, number> | null | undefined): string {
  const entries = Object.entries(map || {}).filter(([, v]) => v > 0);
  if (!entries.length) return "—";
  return entries.map(([cur, v]) => money(v, cur)).join(" · ");
}

export function DailyBrief() {
  // Read the last look once, before the first request, then move it to now
  // after the brief has loaded, so the next visit starts from here.
  const [since] = useState<string | null>(() => (typeof window === "undefined" ? null : readLastLook()));
  const marked = useRef(false);
  const q = useQuery({ queryKey: ["decisions", "brief", since], queryFn: () => decisionsApi.brief(since), staleTime: 15_000 });

  useEffect(() => {
    if (!q.data || marked.current) return;
    marked.current = true;
    try { window.localStorage.setItem(LAST_LOOK_KEY, q.data.asOf); } catch { /* private mode: the brief falls back to 24 hours */ }
  }, [q.data]);

  const b: Brief | undefined = q.data;
  if (!b) return null;

  const overdue: Record<string, number> = {};
  for (const [cur, t] of Object.entries(b.exposure.receivablesByCurrency || {})) overdue[cur] = t.overdue;
  const changes = b.changed.items;
  const nothingYet = !b.attentionTotal && !b.prepared.pending && !b.results.length && !changes.length && !b.underWatch;

  return (
    <section className="hw-sec db" aria-labelledby="db-h">
      <div className="hw-head">
        <div>
          <h2 id="db-h" className="hw-h">Daily brief</h2>
          <p className="hw-sub">{b.headline}{b.sinceSource === "reader" ? ` Last look ${relTime(b.since)}.` : ""}</p>
        </div>
        <span className={`db-mode ${b.pilotMode === "SHADOW" ? "is-shadow" : ""}`} title={b.externalSendEnabled ? "Messages can be sent after approval" : "Nothing is sent to anyone"}>
          {b.pilotMode === "SHADOW" ? "Shadow mode: nothing is sent" : b.externalSendEnabled ? "Live: sends after approval" : "Live: sending is off"}
        </span>
      </div>

      <dl className="db-stats">
        <div><dt>Needs your decision</dt><dd className="tabular-nums">{b.attentionTotal}</dd></div>
        <div><dt>Unpaid in 90 days if ignored</dt><dd className="tabular-nums">{perCurrency(b.exposure.atStakeByCurrency)}</dd></div>
        <div><dt>Overdue receivables</dt><dd className="tabular-nums">{perCurrency(overdue)}</dd></div>
        <div><dt>Prepared, waiting for approval</dt><dd className="tabular-nums">{b.prepared.pending}</dd></div>
      </dl>

      {nothingYet && (
        <p className="db-empty">No decisions yet. Import your receivables or open orders and Starlane raises the first ones from your own records.</p>
      )}

      {changes.length > 0 && (
        <div className="db-block">
          <h3 className="db-h3">What changed</h3>
          <ul className="hw-list">
            {changes.map((c) => (
              <li key={`${c.decisionId}-${c.group}`}>
                <Link href={`/decisions/${c.decisionId}`} className="hw-row db-row">
                  <span className={`hw-dot db-dot-${c.group}`} aria-hidden="true" />
                  <span className="hw-row-t">{c.title || "Decision"}</span>
                  <span className="hw-row-m">{c.label}</span>
                  <span className="hw-row-d">{relTime(c.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {b.attention.length > 0 && (
        <div className="db-block">
          <div className="hw-head db-head">
            <h3 className="db-h3">Needs your decision</h3>
            <Link href="/decisions" className="hw-link">All decisions</Link>
          </div>
          <ul className="hw-list">
            {b.attention.map((d) => {
              const left = daysUntil(d.deadline);
              return (
                <li key={d.id}>
                  <Link href={`/decisions/${d.id}`} className="hw-row db-row">
                    <span className="hw-dot" aria-hidden="true" />
                    <span className="db-two">
                      <span className="hw-row-t">{d.title}</span>
                      <span className="db-why">
                        {d.recommendation ? `Recommended: ${d.recommendation.label}. ` : ""}
                        {d.evidenceCount} source{d.evidenceCount === 1 ? "" : "s"} of evidence{d.unknownCount ? `, ${d.unknownCount} open question${d.unknownCount === 1 ? "" : "s"}` : ""}
                      </span>
                    </span>
                    <span className="hw-row-m tabular-nums">{d.stake != null ? money(d.stake, d.currency) : ""}</span>
                    <span className={`hw-row-d ${left != null && left <= 7 ? "is-soon" : ""}`}>
                      {left == null ? "" : left < 0 ? "Window closed" : left === 0 ? "Decide today" : `By ${shortDate(d.deadline)}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {b.prepared.pending > 0 && (
        <div className="db-block">
          <div className="hw-head db-head">
            <h3 className="db-h3">Prepared and waiting for you</h3>
            <Link href="/control/approvals" className="hw-link">Open approvals</Link>
          </div>
          <ul className="hw-list">
            {b.prepared.items.map((a) => (
              <li key={a.id}>
                <Link href={a.decisionId ? `/decisions/${a.decisionId}` : "/control/approvals"} className="hw-row db-row">
                  <span className="hw-dot" aria-hidden="true" />
                  <span className="hw-row-t">{a.title}</span>
                  <span className="hw-row-m">{a.decisionTitle ? "From a decision" : ""}</span>
                  <span className="hw-row-d">{relTime(a.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(b.results.length > 0 || b.awaitingFirstCheck > 0) && (
        <div className="db-block">
          <h3 className="db-h3">Did earlier actions work?</h3>
          {b.results.length > 0 ? (
            <ul className="hw-list">
              {b.results.map((r) => {
                const l = RESULT_LABEL[r.status] || { text: r.status, tone: "neutral" as const };
                return (
                  <li key={r.decisionId}>
                    <Link href={`/decisions/${r.decisionId}`} className="hw-row db-row">
                      <span className={`hw-dot db-dot-${l.tone}`} aria-hidden="true" />
                      <span className="db-two">
                        <span className="hw-row-t">{r.title}</span>
                        <span className="db-why">{r.reason}{r.mode === "SHADOW" && !/shadow/i.test(r.reason || "") ? " Shadow mode: no action was taken, so this is not credited to Starlane." : ""}</span>
                      </span>
                      <span className={`hw-row-m db-tone-${l.tone}`}>{l.text}</span>
                      <span className="hw-row-d">{r.checkedAt ? shortDate(r.checkedAt) : ""}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {b.awaitingFirstCheck > 0 && (
            <p className="db-note">{b.awaitingFirstCheck} earlier decision{b.awaitingFirstCheck === 1 ? " is" : "s are"} waiting for the first outcome check against the ledger.</p>
          )}
        </div>
      )}
    </section>
  );
}
