"use client";

// Pieces shared by the model inventory pages: the page frame with its tabs,
// the tier tag, form fields and the error line.

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { TwoStepCard } from "@/components/auth/TwoStepCard";
import { DemoBar } from "@/components/models/demo";
import { OwnPassword } from "@/components/models/ownPassword";
import { FormerMember } from "@/components/models/former";
import { UnsavedGuard } from "@/components/models/unsaved";
import { day, modelsApi, todayIST, useOverview, useShortMenu, useWaitingCount, type AnyTier, type Field, type Model } from "@/lib/modelInventory";
import { arrive, partInAddress } from "@/lib/arrive";
import { MODEL_SECTIONS, MODEL_VIEWS, modelSection } from "@/lib/navigation";
import "@/app/models/models.css";

export function ModelsShell({ title, note, actions, back, tabs = true, children }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string }; tabs?: boolean; children: React.ReactNode }) {
  // The list as it was left: with its search, its filters and its order.
  const [list, setList] = useState("/models");
  useEffect(() => { try { setList(`/models${sessionStorage.getItem("halvor_model_list") || ""}`); } catch { /* private window */ } }, []);
  const pathname = usePathname(), { short } = useShortMenu(), waits = useWaitingCount(true);
  // A link to one part of a page, such as #mi-live-h, whose content is still on its way.
  useEffect(() => { arrive(partInAddress()); }, [pathname]);
  // Ten open tabs, and a screen reader, tell pages apart by this.
  // Next puts its own title back once its part of the head arrives, so this stays on watch.
  useEffect(() => {
    const own = `${title} · Halvor`, set = () => { if (document.title !== own) document.title = own; }, watch = new MutationObserver(set);
    set(); watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [title, pathname]);
  // On a phone the tabs run off the side, so the one in use is brought into view.
  useEffect(() => { const t = document.querySelector<HTMLElement>(".mi-tabs[aria-label='Model inventory'] .mi-tab.is-on"); if (t?.parentElement) t.parentElement.scrollLeft = t.offsetLeft - t.parentElement.offsetLeft - (t.parentElement.clientWidth - t.offsetWidth) / 2; }, [pathname]);
  return (
    <DashboardLayout pageTitle={title}>
      <div className="mi flex flex-col" style={{ gap: 20 }}>
        <UnsavedGuard />
        <DemoBar />
        <div>
          {back && <Link href={back.href === "/models" ? list : back.href} className="mi-back">← {back.label}</Link>}
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0" style={{ maxWidth: 760 }}>
              <h1 className="mi-title">{title}</h1>
              {note && <div className="mi-lead">{note}</div>}
            </div>
            {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
          </div>
          {tabs && (
            <nav className={`mi-tabs ${short ? "is-in-rail" : ""}`} aria-label="Model inventory">
              {MODEL_SECTIONS.map((t) => <Link key={t.href} href={t.href} aria-current={modelSection(pathname) === t.href ? "page" : undefined} className={`mi-tab ${modelSection(pathname) === t.href ? "is-on" : ""}`}>{t.label}{t.href === "/models/waiting" && waits > 0 && <span className="mi-count">{waits}</span>}</Link>)}
            </nav>
          )}
          {MODEL_VIEWS.filter((v) => v.pages.some((t) => t.href === pathname)).map((v) => (
            <nav key={v.name} className="mi-views" aria-label={v.name}>{v.pages.map((t) => <Link key={t.href} href={t.href} aria-current={pathname === t.href ? "page" : undefined}>{t.label}</Link>)}</nav>
          ))}
        </div>
        {children}
      </div>
    </DashboardLayout>
  );
}

export function TierTag({ tier, approved, big = false }: { tier: AnyTier; approved?: boolean; big?: boolean }) {
  const cls = { High: "is-high", Medium: "is-medium", Low: "is-low", "Not scored": "is-none", "Not needed": "is-none" }[tier];
  const pending = approved === false && (tier === "High" || tier === "Medium" || tier === "Low");
  return <span className={`mi-tier ${cls} ${big ? "is-big" : ""} ${pending ? "is-pending" : ""}`}>{tier}{pending && !big && <span className="sr-only">, not approved</span>}</span>;
}

export function ErrorLine({ children }: { children: React.ReactNode }) {
  // A refusal already says what to do. Only an unexpected failure needs the ID to look it up.
  if (typeof children === "string" && /failed to fetch|networkerror|load failed/i.test(children)) children = "Halvor could not be reached. Nothing was saved, and what you typed is still here. Check that Halvor is running and that you are connected, then try again.";
  const text = typeof children === "string" && !/went wrong|failed/i.test(children) ? children.replace(/\s*\(Error ID:[^)]*\)\s*$/, "") : children;
  return text ? <p role="alert" className="mi-error">{text}</p> : null;
}

export function LoadProblem({ error, retry }: { error: unknown; retry: () => void }) {
  if ((error as { code?: string })?.code === "NEEDS_TWO_STEP") return <div style={{ maxWidth: 820 }}><TwoStepCard needed onOn={retry} /></div>;
  if ((error as { code?: string })?.code === "NEEDS_OWN_PASSWORD") return <OwnPassword message={(error as Error).message} onDone={retry} />;
  if ((error as { code?: string })?.code === "FORMER_MEMBER") return <FormerMember message={(error as Error).message} />;
  return (
    <div className="mi-card" role="alert">
      <p className="mi-text">{(error as Error)?.message?.replace(/\s*\(ref.*$/i, "") || "This page could not load."}</p>
      <button type="button" className="sp-btn" style={{ marginTop: 12 }} onClick={retry}>Try again</button>
    </div>
  );
}

export function Labelled({ label, hint, required, wide, children }: { label: string; hint?: string; required?: boolean; wide?: boolean; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className={`mi-field ${wide ? "is-wide" : ""}`}>
      <label htmlFor={id}>{label}{required && <span className="mi-req"> (needed)</span>}</label>
      {children(id)}
      {hint && <span className="mi-hint">{hint}</span>}
    </div>
  );
}

/** A state's own holidays, picked one at a time. The server already leaves out weekends and the three national holidays. */
export function DaysOff({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [next, setNext] = useState("");
  return (
    <Labelled label="Days off" hint="Weekends, 26 January, 15 August and 2 October are already left out. Add any other public holiday." wide>{(id) => (
      <div className="mi-filters" style={{ margin: 0 }}>
        <input id={id} type="date" style={{ maxWidth: 200 }} value={next} onChange={(e) => setNext(e.target.value)} />
        <button type="button" className="sp-btn" disabled={!next || value.length >= 30} onClick={() => { onChange([...new Set([...value, next])].sort()); setNext(""); }}>Add the day</button>
        {value.map((d) => <button key={d} type="button" className="sp-link" aria-label={`Remove ${day(d)}`} onClick={() => onChange(value.filter((x) => x !== d))}>{day(d)} ×</button>)}
      </div>
    )}</Labelled>
  );
}

const SAVED: Partial<Record<Field["key"], string>> = { owner: "mi-people", developer: "mi-people", validator: "mi-people", approver: "mi-people", switch_off_by: "mi-people", vendor: "mi-vendors", business_area: "mi-areas" };
/** Names already on record, offered while typing, so one person or vendor is not written in three ways. */
export function SavedNames() {
  const models = useOverview().data?.models || [];
  const lists = { "mi-people": ["owner", "developer", "validator", "approver", "switch_off_by"], "mi-vendors": ["vendor"], "mi-areas": ["business_area"] } as const;
  return <>{Object.entries(lists).map(([id, keys]) => <datalist key={id} id={id}>{[...new Set(models.flatMap((m) => keys.map((k) => m[k]).filter((x): x is string => !!x && x !== "Not public")))].sort().map((x) => <option key={x} value={x} />)}</datalist>)}</>;
}

/** One inventory field, drawn from the server's own list of fields. */
export function FieldInput({ field, value, onChange, idPrefix = "mi-f-" }: { field: Field; value: string; onChange: (v: string) => void; idPrefix?: string }) {
  const id = `${idPrefix}${field.key}`;
  const common = { id, value, "aria-required": field.required || undefined };
  return (
    <div className={`mi-field ${field.type === "long" ? "is-wide" : ""}`}>
      <label htmlFor={id}>{field.label}{field.required && <span className="mi-req"> (needed)</span>}</label>
      {field.type === "choice" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          {!field.required && <option value="">Not set</option>}
          {field.options!.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : field.type === "long" ? (
        <textarea {...common} rows={2} maxLength={field.max} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} type={field.type === "date" ? "date" : "text"} list={SAVED[field.key]} max={field.past ? todayIST() : undefined} maxLength={field.type === "date" ? undefined : field.max} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function groupBy<T>(list: T[], key: (t: T) => string): [string, T[]][] {
  const m = new Map<string, T[]>();
  for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k)!.push(x); }
  return [...m];
}

/** A button for a download that takes a moment. */
export function DownloadButton({ what, arg, children, primary = false, plain = false, onError }: { what: "report" | "template" | "evidence" | "pack" | "partner" | "plan"; /** For the partner summary: only the models used for this. */ arg?: string; children: React.ReactNode; primary?: boolean; /** Looks like a link. */ plain?: boolean; onError: (m: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); onError(null);
    try { await { report: modelsApi.downloadReport, evidence: modelsApi.downloadEvidence, pack: modelsApi.downloadEvidencePack, partner: () => modelsApi.downloadPartner(arg), plan: modelsApi.downloadSwitchPlan, template: modelsApi.downloadTemplate }[what](); } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  return <button type="button" className={plain ? "sp-link" : primary ? "sp-go" : "sp-btn"} disabled={busy} onClick={go}>{busy ? "Preparing…" : children}</button>;
}

export function ModelRowHead() {
  return <div className="mi-tr mi-th" aria-hidden="true"><span>Model</span><span className="mi-c-type">Type</span><span>Risk tier</span><span>Status</span><span className="mi-c-owner">Owner</span><span>To do</span></div>;
}

/** The heading of a column, said before the value. Sighted people read it at the top. */
const Says = ({ children }: { children: string }) => <span className="sr-only">, {children}: </span>;

/** One line of the inventory. Without `link` it is a plain line, as on a past date. */
export function ModelRow({ m, link = true }: { m: Model; link?: boolean }) {
  const todo = [m.missing.length ? `${m.missing.length} missing` : "", m.attention.length ? `${m.attention.length} to fix` : ""].filter(Boolean);
  const cells = (
    <>
      <span className="min-w-0"><span className="mi-name">{m.name}</span><span className="mi-sub">{[m.model_ref, m.business_area].filter(Boolean).join(" · ")}</span></span>
      <span className="mi-c-type"><Says>Type</Says>{m.kind === "Rule" ? "Fixed rule" : m.model_type || "Not set"}</span>
      <span><Says>Risk tier</Says><TierTag tier={m.tier} approved={m.tier_approved} /></span>
      <span className="mi-c-status"><Says>Status</Says>{m.status}{m.switch && <span className="mi-bad" style={{ display: "block" }}>Switched off</span>}</span>
      <span className="mi-c-owner"><Says>Owner</Says>{m.owner || <span className="mi-bad">Not named</span>}</span>
      <span className="mi-c-todo"><Says>To do</Says>{todo.length ? todo.map((t) => <span key={t} style={{ display: "block" }}>{t}</span>) : <span className="mi-check is-good">Complete</span>}</span>
    </>
  );
  return link ? <Link href={`/models/${m.id}`} className="mi-tr">{cells}</Link> : <div className="mi-tr">{cells}</div>;
}
