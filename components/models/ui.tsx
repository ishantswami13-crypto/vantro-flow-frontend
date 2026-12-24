"use client";

// Pieces shared by the model inventory pages: the page frame with its tabs,
// the tier tag, form fields and the error line.

import React, { useId, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { modelsApi, type AnyTier, type Field } from "@/lib/modelInventory";
import "@/app/models/models.css";

const TABS = [
  { href: "/models", label: "Inventory" },
  { href: "/models/gaps", label: "RBI gap tracker" },
  { href: "/models/settings", label: "Settings" },
];

export function ModelsShell({ title, note, actions, back, tabs = true, children }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string }; tabs?: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <DashboardLayout pageTitle={title}>
      <div className="mi flex flex-col" style={{ gap: 20 }}>
        <div>
          {back && <Link href={back.href} className="mi-back">← {back.label}</Link>}
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="min-w-0" style={{ maxWidth: 760 }}>
              <h1 className="mi-title">{title}</h1>
              {note && <div className="mi-lead">{note}</div>}
            </div>
            {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
          </div>
          {tabs && (
            <nav className="mi-tabs" aria-label="Model inventory">
              {TABS.map((t) => <Link key={t.href} href={t.href} aria-current={pathname === t.href ? "page" : undefined} className={`mi-tab ${pathname === t.href ? "is-on" : ""}`}>{t.label}</Link>)}
            </nav>
          )}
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
  return children ? <p role="alert" className="mi-error">{children}</p> : null;
}

export function LoadProblem({ error, retry }: { error: unknown; retry: () => void }) {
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
        <input {...common} type={field.type === "date" ? "date" : "text"} maxLength={field.type === "date" ? undefined : field.max} onChange={(e) => onChange(e.target.value)} />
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
export function DownloadButton({ what, children, primary = false, onError }: { what: "report" | "template"; children: React.ReactNode; primary?: boolean; onError: (m: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); onError(null);
    try { await (what === "report" ? modelsApi.downloadReport() : modelsApi.downloadTemplate()); } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  return <button type="button" className={primary ? "sp-go" : "sp-btn"} disabled={busy} onClick={go}>{busy ? "Preparing…" : children}</button>;
}
