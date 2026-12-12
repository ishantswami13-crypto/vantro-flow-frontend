"use client";

// The Starlane intelligence area: one product shell, one navigation, one set
// of boundaries. Every page under /company-intelligence uses it.

import Link from "next/link";
import { usePathname } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { V, PageHeader, ErrorBanner } from "@/components/v32/ui";

export const INTEL_TABS = [
  { href: "/company-intelligence/overview", label: "Executive intelligence" },
  { href: "/company-intelligence/supplier-commitments", label: "Supplier commitments" },
  { href: "/company-intelligence", label: "Bridge: set up and review" },
  { href: "/company-intelligence/deep-core", label: "Deep Core" },
  { href: "/company-intelligence/vault", label: "Vault" },
  { href: "/company-intelligence/spaces", label: "Spaces" },
  { href: "/company-intelligence#agent", label: "Agents" },
  { href: "/company-intelligence#app", label: "Apps" },
  { href: "/company-intelligence#mission", label: "Missions" },
];

export function Boundary() {
  return (
    <div data-testid="boundaries" style={{ fontSize: 12.5, color: V.secondary, background: "#F6F4EF", border: "1px solid #E6E1D6", borderRadius: 8, padding: "10px 12px", marginBottom: 14, lineHeight: 1.6 }}>
      <b>Boundaries.</b> Synthetic company (Veyra Motion Controls, fixed seed); no customer data. Figures are computed deterministically by Starlane; no language model writes a number. Agent runs use a labelled <b>deterministic planner, not a language model</b>. Switched on by a server flag that is off by default. Nothing is sent to anyone; proposals execute nothing.
    </div>
  );
}

export function IntelShell({ title, subtitle, err, children }: { title: string; subtitle?: string; err?: string | null; children: React.ReactNode }) {
  const path = usePathname();
  return (
    <DashboardLayout>
      <PageHeader title={title} subtitle={subtitle} />
      <nav aria-label="Intelligence" data-testid="intel-nav" style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 12 }}>
        {INTEL_TABS.map((t) => {
          const active = t.href === path;
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} style={{ fontSize: 12.5, padding: "5px 10px", borderRadius: 999, textDecoration: "none", color: active ? "#fff" : V.secondary, background: active ? V.ink : "transparent", border: `1px solid ${active ? V.ink : V.divider}` }}>{t.label}</Link>
          );
        })}
      </nav>
      <Boundary />
      {err && <div role="alert" style={{ position: "sticky", top: 8, zIndex: 20, background: "#fff", borderRadius: 8, marginBottom: 10 }}><ErrorBanner>{err}</ErrorBanner></div>}
      {children}
    </DashboardLayout>
  );
}
