import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { MonolithShell, StatusPill } from "@/components/monolith/Shell";
import { Registry } from "@/components/monolith/Registry";
import { CATEGORIES, STATUS_NOTE, countBy } from "@/lib/registry/apps";

export const metadata: Metadata = pageMetadata({
  path: "/integrations",
  title: "Integrations",
  description:
    "Every app Starlane connects to, by category, with how it connects, what it can read and its real status: available today, in early access, or coming soon.",
});

export const viewport: Viewport = { themeColor: "#F4F1EB" };

// The public app registry (lib/registry/apps.ts), checked against the backend
// connector registry. Statuses are never rounded up.

export default function IntegrationsPage() {
  return (
    <MonolithShell cta="Start with the systems you already run.">
      <JsonLd data={breadcrumb("/integrations", "Integrations")} />
      <section className="mf-page-hero" aria-labelledby="int-h">
        <div className="mf-w">
          <p className="mf-mono mf-k mf-eyebrow">Integrations</p>
          <h1 id="int-h" className="mf-d1">Every app, with its real status.</h1>
          <p className="mf-lead">Each entry says how Starlane connects, what it can read and whether it works today. Connections are read-only: Starlane reads your systems and does not change them.</p>
          <div className="mf-actions">
            <Link href="/access" className="mf-btn">Request a demo</Link>
            <a href="#catalogue" className="mf-btn ghost">Browse the registry</a>
          </div>
        </div>
      </section>

      <section className="mf-s tight" aria-label="What each status means">
        <div className="mf-w">
          <div className="mf-status-key">
            <div><strong>{countBy("live")}</strong><StatusPill status="live">Available</StatusPill><p>{STATUS_NOTE.live}</p></div>
            <div><strong>{countBy("early")}</strong><StatusPill status="early">Early access</StatusPill><p>{STATUS_NOTE.early}</p></div>
            <div><strong>{countBy("soon")}</strong><StatusPill status="soon">Coming soon</StatusPill><p>{STATUS_NOTE.soon}</p></div>
          </div>
        </div>
      </section>

      <section id="catalogue" className="mf-s tight" aria-label="All apps" style={{ scrollMarginTop: 80 }}>
        <div className="mf-w"><Registry categories={CATEGORIES} /></div>
      </section>

      <section className="mf-s porcelain2" aria-labelledby="nl-h">
        <div className="mf-w mf-split">
          <p className="mf-mono mf-k">Not listed?</p>
          <div>
            <h2 id="nl-h" className="mf-d2">If it has an API, a database or an export, it can connect.</h2>
            <p className="mf-body">Post to an incoming webhook, point Starlane at a REST endpoint, or import a file, today. For a pilot, a connector for your system can be built on the same framework. Tell us what you run and we confirm what works before anything is connected.</p>
            <p className="mf-body">Product names and logos belong to their owners and are shown only to say which products Starlane reads from or plans to. They do not imply partnership or endorsement.</p>
            <div className="mf-actions"><Link href="/access" className="mf-btn">Tell us what you run</Link><Link href="/security" className="mf-btn ghost">How connections are secured</Link></div>
          </div>
        </div>
      </section>
    </MonolithShell>
  );
}
