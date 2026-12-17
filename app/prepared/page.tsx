"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useQuery } from "@tanstack/react-query";
import { AutomationProposals, ReminderApprovals } from "@/components/os/PreparedPanels";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { DecisionTable } from "@/components/decisions/DecisionTable";
import { Stat } from "@/components/decisions/ui";
import { decisionsApi, money, relTime } from "@/lib/decisions";
import { OutreachSummary } from "@/components/outreach/OutreachPanels";
import { api, getUser, type PreparedCard, type PreparedResponse } from "@/lib/api";
import { PageHeader, EmptyLine, ErrorBanner, SkeletonRows } from "@/components/v32/ui";

// Prepared — STARLANE_FRONTEND_HANDOFF.md §1/§4/§5/§14/§16, Priority 6.
//
// This is real, read-only curation over primitives that now exist and are
// real: pending ai_actions (Control), triggered watches (Watch), real
// BOUNDED_OPPORTUNITY chains (Opportunity Engine), and forecast risk from
// the persisted predictions table (Forecast V2). It is deliberately NOT a
// "trigger generates a draft work product" pipeline — that capability was
// re-confirmed absent from this codebase during this priority and remains
// out of scope. See lib/routes/prepared.js on the backend for the full
// honesty rationale and exactly which real source backs each tab.
//
// needs_you = real pending ai_actions awaiting a decision.
// for_you = real triggered watches + real opportunities + real forecast risk.
// completed = real decided ai_actions (status='approved').
// dismissed = real decided ai_actions (status='rejected').
// upcoming = honest empty — no real backing exists for "work scheduled
//   ahead of a known future event" anywhere in this codebase.
//
// No fabricated preparedness score, no fabricated reasoning: every
// summary/evidence field on a card traces to a real DB row or a real
// deterministic computation already used by another connected page.

type TabKey = "for_you" | "needs_you" | "upcoming" | "completed" | "dismissed";

const TABS: { key: TabKey; label: string }[] = [
  { key: "for_you", label: "For you" },
  { key: "needs_you", label: "Needs you" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "dismissed", label: "Dismissed" },
];

const EMPTY_COPY: Record<TabKey, { title: string; body: string }> = {
  for_you: {
    title: "Nothing Northmore has flagged for you right now",
    body: "Triggered watches, detected opportunities and forecast risk for your business appear here. There isn't any right now.",
  },
  needs_you: {
    title: "Nothing is waiting on a decision",
    body: "Prepared actions waiting for your approval appear here, the same queue Control tracks. There are none right now.",
  },
  upcoming: {
    title: "Nothing scheduled to be prepared",
    body: "Work Northmore prepares ahead of a known date will appear here.",
  },
  completed: {
    title: "No completed items",
    body: "Actions you approve appear here. None have been approved yet.",
  },
  dismissed: {
    title: "Nothing dismissed",
    body: "Actions you dismiss appear here. None have been rejected yet.",
  },
};

function formatTimestamp(ts: string | null): string {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return ts;
  }
}

// Only ai_actions-backed cards have a real decide pathway (PATCH
// /api/ai-actions/:id, the same one Bridge's Lens drawer and
// Control/Approvals already use). Cards from watches, predictions, or the
// opportunity engine have no real approve/reject/dismiss endpoint behind
// them — their primary action can only honestly be "open the real page
// that explains them," and they get no dismiss button at all rather than
// one that pretends to dismiss something the backend can't persist.
const SOURCE_LABEL: Record<string, string> = {
  ai_actions: "Prepared action",
  watches: "From a watch",
  predictions: "From the cash forecast",
  opportunityPropagation: "From an opportunity",
};

function targetPathForCard(card: PreparedCard): string {
  // Opens Approvals with this action already selected.
  if (card.source === "ai_actions") return `/control/approvals?id=${encodeURIComponent(card.id)}`;
  if (card.source === "watches") return "/watch";
  if (card.source === "predictions") return "/simulate";
  if (card.source === "opportunityPropagation") return "/discover";
  return "/control/approvals";
}

function PreparedCardView({
  card, busy, onApprove, onReject, onOpen,
}: {
  card: PreparedCard;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onOpen: () => void;
}) {
  const isAiAction = card.source === "ai_actions";
  const isPending = card.status === "pending" || !card.status;
  const primaryIsApprove = isAiAction && isPending;
  const secondaryEnabled = isAiAction && isPending;
  const when = formatTimestamp(card.timestamp);

  return (
    <div className="card-in hover-lift" style={{ boxSizing: "border-box", background: "#FFFFFF", border: "1px solid rgba(25,25,23,0.08)", borderRadius: 12, boxShadow: "0 1px 2px rgba(15,14,13,0.03)", padding: "20px 22px" }}>
      <div className="meta" style={{ fontSize: 10, color: "#6E6E69", marginBottom: 8 }}>
        {card.trigger.replace(/_/g, " ")}{when ? `, ${when}` : ""}
      </div>
      <div style={{ fontSize: 15, fontWeight: 500, color: "#191917", marginBottom: 8, lineHeight: 1.45 }}>{card.summary}</div>
      {card.detail ? <div style={{ fontSize: 12.5, color: "#63635F", marginBottom: 6 }}>{card.detail}</div> : null}
      <div style={{ fontSize: 12.5, color: "#63635F", marginBottom: 14 }}>Source: {SOURCE_LABEL[card.source] || "Northmore"}</div>
      {primaryIsApprove && card.approve_does && <div style={{ fontSize: 12, color: "#63635F", marginBottom: 12 }}>{card.approve_does}</div>}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          className={primaryIsApprove ? "btn-primary-v32" : "btn-secondary-v32"}
          onClick={primaryIsApprove ? onApprove : onOpen}
          disabled={busy}
          style={{ padding: "8px 14px", borderRadius: 6, fontSize: 12.5, opacity: busy ? 0.4 : 1 }}
          title={card.approve_does}
        >
          {primaryIsApprove ? (busy ? "Approving…" : "Approve") : "Open"}
        </button>
        {primaryIsApprove && (
          <button type="button" className="btn-secondary-v32" onClick={onOpen} style={{ padding: "8px 14px", borderRadius: 6, fontSize: 12.5 }}>
            Review
          </button>
        )}
        {secondaryEnabled && (
          <button type="button" className="hover-dim" onClick={onReject} disabled={busy} style={{ padding: "8px 10px", border: "none", background: "none", color: "#63635F", fontSize: 12.5, marginLeft: "auto", cursor: "pointer" }}>
            {card.secondary}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PreparedPage() {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("needs_you");
  const [data, setData] = useState<PreparedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Decisions waiting on the owner are listed under "Needs you" too, so the
  // tab count and the empty line must include them.
  const decisionList = useQuery({ queryKey: ["decisions", "active"], queryFn: () => decisionsApi.list("active"), staleTime: 15_000 });
  const today = useQuery({ queryKey: ["decisions-today"], queryFn: decisionsApi.today, staleTime: 15_000 });
  const waiting = (decisionList.data?.decisions || []).filter((d) => ["OPEN", "NEEDS_INFORMATION", "SELECTED", "APPROVED"].includes(d.status));
  const waitingDecisions = waiting.length;

  const emptyResponse = (): PreparedResponse => ({
    for_you: [], needs_you: [], upcoming: [], completed: [], dismissed: [],
    counts: { for_you: 0, needs_you: 0, upcoming: 0, completed: 0, dismissed: 0 },
    generatedAt: "", sourcesChecked: {},
  });

  const load = () => {
    const user = getUser();
    if (!user?.id) {
      setData(emptyResponse());
      return;
    }
    return api.intelligence.prepared(user.id)
      .then((res) => { setData(res); setError(null); })
      .catch(() => {
        setError("Couldn't reach Northmore's intelligence backend.");
        setData(emptyResponse());
      });
  };

  useEffect(() => {
    let cancelled = false;
    const user = getUser();
    if (!user?.id) {
      setData(emptyResponse());
      return;
    }
    api.intelligence.prepared(user.id)
      .then((res) => { if (!cancelled) setData(res); })
      .catch(() => {
        if (cancelled) return;
        setError("Couldn't reach Northmore's intelligence backend.");
        setData(emptyResponse());
      });
    return () => { cancelled = true; };
  }, []);

  async function decide(card: PreparedCard, status: "approved" | "rejected") {
    setActionError(null);
    setBusyId(card.id);
    try {
      await api.aiActions.updateStatus(card.id, status);
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : `Couldn't ${status === "approved" ? "approve" : "reject"} this — try again.`);
    } finally {
      setBusyId(null);
    }
  }

  const baseCounts = data?.counts ?? { for_you: 0, needs_you: 0, upcoming: 0, completed: 0, dismissed: 0 };
  const counts = { ...baseCounts, needs_you: baseCounts.needs_you + waitingDecisions };
  const cards: PreparedCard[] = data ? data[tab] : [];
  const copy = EMPTY_COPY[tab];

  return (
    <DashboardLayout pageTitle="Approvals">
      <PageHeader
        title="Approvals"
        subtitle="Decisions waiting on you, with what is at stake"
        right={
          /* Control › Approvals lists every decision waiting on the owner;
             this page only shows the prepared subset. */
          <Link href="/control/approvals" className="hover-dim" style={{ fontSize: 12.5, color: "#63635F" }}>All approvals</Link>
        }
      />

      <div role="tablist" aria-label="Prepared" className="hv-tabs flex items-center overflow-x-auto" style={{ gap: 4 }}>
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className="hv-tab"
              style={{ fontSize: 13, fontWeight: 500, padding: "5px 11px", borderRadius: 6, color: on ? "#0F0E0D" : "#6E6A63", whiteSpace: "nowrap", background: on ? "#FFFFFF" : "transparent", boxShadow: on ? "inset 0 0 0 1px #E2DFD8" : "none" }}
            >
              {t.label}{data ? <span style={{ fontSize: 12, fontWeight: 500, color: on ? "#3F3D39" : "#8F8A81", marginLeft: 5 }}>({counts[t.key]})</span> : null}
            </button>
          );
        })}
      </div>

      {tab === "needs_you" && (
        <ReviewSummary
          reviewedAt={today.data?.lastDiscovery?.at ?? null}
          overdue={today.data ? Object.values(today.data.receivables.totalsByCurrency).reduce((n, t) => n + (t.overdueCount || 0), 0) : null}
          waiting={waitingDecisions}
          prepared={baseCounts.needs_you}
          deadlines={today.data?.command.deadlinesThisWeek ?? null}
          atStake={today.data ? Object.entries(today.data.command.expectedUncollectedIfIgnored) : null}
        />
      )}

      {tab === "needs_you" && waiting.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <DecisionTable decisions={waiting} onOpen={(d) => router.push(`/decisions/${d.id}`)} />
        </section>
      )}

      {actionError && <ErrorBanner>{actionError}</ErrorBanner>}

      {error ? (
        <ErrorBanner>{error}</ErrorBanner>
      ) : data === null ? (
        <SkeletonRows rows={3} />
      ) : cards.length === 0 ? (
        tab === "needs_you" && waitingDecisions > 0 ? null : <EmptyLine title={copy.title} body={copy.body} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {cards.map((card) => (
            <PreparedCardView
              key={card.id}
              card={card}
              busy={busyId === card.id}
              onApprove={() => decide(card, "approved")}
              onReject={() => decide(card, "rejected")}
              onOpen={() => router.push(targetPathForCard(card))}
            />
          ))}
        </div>
      )}

      {/* The decision, reminder and workflow queues that live with Prepared,
          shown under the tab they belong to. */}
      {tab === "needs_you" && (
        <>
          <ReminderApprovals />
        </>
      )}
      {tab === "for_you" && (
        <>
          <AutomationProposals />
          <OutreachSummary context="prepared" />
        </>
      )}
    </DashboardLayout>
  );
}

// The top of "Needs you", as on the public site's receivables review: one
// line on what Northmore reviewed, then light tiles. Every figure comes from
// the same decisions summary the Decisions page shows.
function ReviewSummary({ reviewedAt, overdue, waiting, prepared, deadlines, atStake }: {
  reviewedAt: string | null;
  overdue: number | null;
  waiting: number;
  prepared: number;
  deadlines: number | null;
  atStake: [string, number][] | null;
}) {
  return (
    <section style={{ margin: "6px 0 22px" }}>
      <p className="ds-line">
        <span className="cc-banner-mark"><StarlaneMark variant="glyph" size={10} /></span>
        <b>{overdue != null && overdue > 0 ? `Northmore reviewed ${overdue} overdue invoice${overdue === 1 ? "" : "s"} for you` : "Northmore reviewed your ledger"}</b>
        {reviewedAt ? <span>&nbsp;{relTime(reviewedAt)}</span> : null}
      </p>
      <div className="ds-tiles">
        <div className="ds-tile"><Stat label="Need your decision" value={waiting} /></div>
        <div className="ds-tile"><Stat label="Prepared actions to approve" value={prepared} /></div>
        <div className="ds-tile"><Stat label="Deadline this week" value={deadlines ?? "—"} tone={deadlines ? "warn" : undefined} /></div>
        <div className="ds-tile"><Stat label="At stake if ignored, next 90 days" value={atStake ? (atStake.length ? atStake.map(([cur, v]) => money(v, cur)).join(" + ") : money(0)) : "—"} /></div>
      </div>
    </section>
  );
}
