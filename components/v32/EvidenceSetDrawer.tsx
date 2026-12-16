"use client";

// The Evidence drawer (handoff §10) for the backend's EvidenceSet shape:
// Source → Values → Why → Confidence, each figure labelled with what kind
// of figure it is (fact, calculated, estimate…). Display only.

import React from "react";
import { Drawer } from "@/components/ui/Drawer";
import type { EvidenceSet, EvidenceItem } from "../../packages/contracts/src/features";
import { formatMoney, formatNumber } from "@/lib/locale";

const KIND: Record<string, string> = { fact: "Fact", calculated: "Calculated", assumption: "Assumption", estimate: "Estimate", model: "Model" };
const SOURCE: Record<string, string> = { invoices: "Invoices in Northmore", payments: "Payments", tally: "Tally", your_books: "Your books" };

export function showValue(v: unknown, unit?: string): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return unit && /^[A-Z]{3}$/.test(unit) ? formatMoney(v, { currency: unit }) : formatNumber(v);
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}

function Row({ label, value, mono, note }: { label: string; value: React.ReactNode; mono?: boolean; note?: string }) {
  return (
    <div style={{ padding: "7px 0", borderBottom: "1px solid #EBEAE6" }}>
      <div className="flex items-baseline justify-between gap-4">
        <span style={{ fontSize: 12.5, color: "#63635F" }}>{label}</span>
        <span className="text-right" style={{ fontSize: 13, color: "#191917", fontFamily: mono ? "'Inter', system-ui, sans-serif" : undefined }}>{value}</span>
      </div>
      {note && <div style={{ fontSize: 11.5, color: "#6E6E69", marginTop: 2 }}>{note}</div>}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ fontSize: 11, letterSpacing: 0, color: "#63635F", marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  );
}

export function EvidenceSetDrawer({ title, record, evidence, onClose, children }: {
  title: string;
  record?: string;
  evidence: EvidenceSet | null | undefined;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const facts: EvidenceItem[] = evidence?.facts || [];
  const when = evidence?.computedAt ? new Date(evidence.computedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <Drawer
      titleId="evidence-set-drawer-title"
      title={title}
      onClose={onClose}
      eyebrow="Evidence"
      titleSize={19}
      subtitle={record ? <span style={{ fontSize: 12.5 }}>{record}</span> : undefined}
      footer="Conclusion → analysis → evidence → source record. Every figure in Northmore can be traced back to here."
    >
      <Section label="Source">
        <Row label="System" value={(evidence?.sources || []).map((s) => SOURCE[s] || s).join(", ") || "—"} />
        {when && <Row label="Computed" value={when} />}
        {evidence?.method && <Row label="Method" value={evidence.method} />}
      </Section>
      {facts.length > 0 && (
        <Section label="Values">
          {facts.map((f, i) => (
            <Row key={`${f.label}-${i}`} label={f.label} value={showValue(f.value, f.unit)} mono={typeof f.value === "number"} note={[KIND[f.kind] || f.kind, f.note].filter(Boolean).join(" · ")} />
          ))}
        </Section>
      )}
      {evidence?.summary && (
        <Section label="Why this supports the conclusion">
          <p style={{ fontSize: 13, color: "#43433F", lineHeight: 1.6 }}>{evidence.summary}</p>
        </Section>
      )}
      {children}
    </Drawer>
  );
}
