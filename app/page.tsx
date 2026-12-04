import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE, SITE_URL, pageMetadata } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { MonolithShell, StatusPill } from "@/components/monolith/Shell";
import { IntelligenceField } from "@/components/monolith/IntelligenceField";
import { FieldStill } from "@/components/monolith/FieldStill";
import { AppChip } from "@/components/monolith/AppMark";
import { IntroducingFilm } from "@/components/marketing/site/CommandCenterVideo";
import { CATEGORIES, FIELD_APPS, countBy, iconFor } from "@/lib/registry/apps";
import "./ccv.css";

// Starlane, public homepage (Project Monolith).
// Every capability is labelled with its real state. "Available" means it is in
// the deployed product today; "In development" means it is being built or is in
// review and cannot be used yet. Product views show sample data on fictional
// businesses; Starlane names no customers.

const HOME_DESCRIPTION =
  "Starlane is an intelligence platform for the enterprise. Connect your systems through governed, read-only connections, understand your organization from one sourced record, and put agents and workflows to work, with a person approving every action.";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: `${SITE.name} · Intelligence, built into the enterprise`,
  absoluteTitle: true,
  description: HOME_DESCRIPTION,
});

export const viewport: Viewport = { themeColor: "#F4F1EB" };

const STRUCTURED = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE.name, legalName: SITE.legalName, url: SITE_URL, logo: `${SITE_URL}/branding/starlane-icon-light-512.png` },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE.name, description: HOME_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` }, inLanguage: "en" },
    { "@type": "SoftwareApplication", name: SITE.name, url: SITE_URL, applicationCategory: "BusinessApplication", operatingSystem: "Web", description: HOME_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` } },
  ],
};

type Layer = { n: string; name: string; line: string; now: string[]; next?: string[]; href: string };

const LAYERS: Layer[] = [
  {
    n: "01", name: "Connect", href: "/integrations",
    line: "Governed connections to the systems you already run. Starlane reads; it does not write to your systems of record.",
    now: [`${countBy("live")} connections available, including Gmail, TallyPrime, Google Sheets and Slack`, `${countBy("early")} more built and in early access: Salesforce, HubSpot, Stripe and others`, "Webhooks and REST polling for anything else"],
    next: [`${countBy("soon")} further apps across ten categories`],
  },
  {
    n: "02", name: "Understand", href: "/platform/memory",
    line: "One sourced record of customers, invoices, orders, payments and messages, across companies and currencies.",
    now: ["Several companies under one account", "Invoices kept in their own currency, with the rate shown", "Memory of how each customer behaves, visible and editable"],
    next: ["Search and answers across documents, with sources"],
  },
  {
    n: "03", name: "Reason", href: "/platform/agents",
    line: "Agents take a piece of work, plan it, read the records and return a result you can check line by line.",
    now: ["Give an agent work and watch each step", "Every figure marked fact, calculation, assumption or estimate", "Decisions arrive with the records behind them"],
    next: ["Agent Studio, to design your own agents"],
  },
  {
    n: "04", name: "Act", href: "/platform/decisions",
    line: "Workflows prepare the action. A person approves it. It runs once, exactly as approved.",
    now: ["Approval queue for every outbound message", "Runs at most once, with hard limits on actions", "Workflows started by an incoming webhook"],
  },
  {
    n: "05", name: "Govern", href: "/security",
    line: "Controls that are in the product today, and a plain list of what is not.",
    now: ["Read-only connections and tenant-scoped requests", "Append-only audit trail of every decision", "Hashed passwords, rate-limited sign-in, revocable device keys"],
    next: ["Single sign-on (SAML and OIDC), MFA and passkeys", "Organization roles and finance permissions"],
  },
];

const TEAMS: Array<{ t: string; s: "live" | "early" | "dev"; label: string; b: string; href: string; cta: string }> = [
  { t: "Finance", s: "live", label: "Available", b: "Collections with evidence, bank matching, supplier payment runs and multi-currency receivables. Where Starlane is proven first.", href: "/solutions/finance-teams", cta: "Starlane for finance" },
  { t: "Operations and supply chain", s: "dev", label: "In pilot development", b: "When a supplier slips, see which customer orders are at risk and prepare the updates for approval.", href: "/solutions/distribution", cta: "Starlane for operations" },
  { t: "Revenue and customers", s: "early", label: "Early access", b: "Accounts and contacts from Salesforce, HubSpot, Pipedrive and Zoho CRM, joined to what each customer owes and has promised.", href: "/integrations#enterprise", cta: "See CRM connections" },
  { t: "Technology and engineering", s: "dev", label: "In development", b: "Engineering and infrastructure systems join the same governed record. GitHub, Jira, AWS and others are on the roadmap.", href: "/integrations#engineering", cta: "See the roadmap" },
];

const AUDIENCE: Array<[string, string, string, string]> = [
  ["CIOs and CTOs", "One governed layer over the systems you run, instead of another silo.", "/platform", "The platform"],
  ["CISOs", "Read-only by design, every action approved and logged, and a security page that lists what is absent.", "/security", "Security"],
  ["Enterprise architects", "How each connection authenticates, what it reads and how to revoke it, app by app.", "/integrations", "Integrations"],
  ["AI transformation leaders", "Agents that show their sources and wait for a person, so adoption does not outrun trust.", "/platform/agents", "Agents"],
  ["Developers", "Webhooks and REST polling today. A developer platform is in development.", "/integrations#open", "Open connections"],
  ["Business operations", "What changed, what it puts at risk and what to do, every morning.", "/platform/command-center", "Command Center"],
  ["Implementation partners", "Work with us on pilots and connectors for your clients.", "/access", "Talk to us"],
];

const PREVIEW_IDS = ["communication", "knowledge", "enterprise", "finance", "engineering", "data"];

export default function HomePage() {
  const tiles = FIELD_APPS.map((a) => {
    const icon = iconFor(a);
    return { id: a.id, name: a.name, hex: icon?.hex, path: icon?.path };
  });
  return (
    <MonolithShell>
      <JsonLd data={STRUCTURED} />

      <IntelligenceField tiles={tiles} still={<FieldStill apps={FIELD_APPS} className="mf-still-svg" />}>
        <p className="mf-eyebrow mf-mono">The intelligence platform for the enterprise</p>
        <h1 id="mf-hero-h" className="mf-d1">Intelligence, built into the enterprise.</h1>
        <div className="mf-hero-side">
          <p className="mf-lead">Connect your systems. Understand your organization. Put agents and workflows to work on one governed platform, with a person approving every action.</p>
          <div className="mf-actions">
            <Link href="/access" className="mf-btn">Request a demo</Link>
            <Link href="/platform" className="mf-btn ghost">Explore the platform</Link>
          </div>
        </div>
      </IntelligenceField>

      <section className="mf-s" aria-labelledby="pos-h">
        <div className="mf-w mf-split">
          <p className="mf-mono mf-k">Why Starlane</p>
          <div>
            <h2 id="pos-h" className="mf-d2">Enterprises do not lack data. They lack a record they can trust and act on.</h2>
            <p className="mf-body">Facts sit in mail, ledgers, CRMs and spreadsheets, each correct on its own and disconnected from the rest. Starlane reads them in place, joins them into one model of the organization, and lets agents do the preparation, while people keep the decisions. It started with finance, where every figure has to be checkable, and that discipline now runs through the whole platform.</p>
          </div>
        </div>
      </section>

      <section className="mf-s tight" aria-labelledby="layers-h">
        <div className="mf-w">
          <div className="mf-head">
            <p className="mf-mono mf-k">The platform</p>
            <h2 id="layers-h" className="mf-d2">Five layers, one governed system.</h2>
            <p className="mf-legend"><StatusPill status="live">Available</StatusPill> in the product today <StatusPill status="dev">In development</StatusPill> being built, not usable yet</p>
          </div>
          <ol className="mf-layers">
            {LAYERS.map((l) => (
              <li key={l.n} className="mf-layer">
                <div className="mf-layer-h">
                  <span className="mf-mono">{l.n}</span>
                  <h3>{l.name}</h3>
                </div>
                <p className="mf-layer-l">{l.line}</p>
                <ul className="mf-ticks">
                  {l.now.map((x) => <li key={x}><StatusPill status="live">Available</StatusPill>{x}</li>)}
                  {l.next?.map((x) => <li key={x} className="next"><StatusPill status="dev">In development</StatusPill>{x}</li>)}
                </ul>
                <Link href={l.href} className="mf-more">Learn more<span aria-hidden="true"> →</span></Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mf-s graphite" aria-labelledby="film-h">
        <div className="mf-w">
          <div className="mf-head light">
            <p className="mf-mono mf-k">Proven first in finance</p>
            <h2 id="film-h" className="mf-d2">Give an agent the month-end close. Check every figure.</h2>
            <p className="mf-body">A 62 second film of Starlane agents at work on a fictional fourteen-entity group: the records read, the evidence found, and one letter approved and sent once.</p>
          </div>
          <div className="mf-film"><IntroducingFilm /></div>
        </div>
      </section>

      <section className="mf-s" aria-labelledby="teams-h">
        <div className="mf-w">
          <div className="mf-head">
            <p className="mf-mono mf-k">Across the organization</p>
            <h2 id="teams-h" className="mf-d2">Where it works today, and where it goes next.</h2>
          </div>
          <div className="mf-teams">
            {TEAMS.map((t) => (
              <article key={t.t} className="mf-team">
                <StatusPill status={t.s}>{t.label}</StatusPill>
                <h3>{t.t}</h3>
                <p>{t.b}</p>
                <Link href={t.href} className="mf-more">{t.cta}<span aria-hidden="true"> →</span></Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mf-s porcelain2" aria-labelledby="eco-h">
        <div className="mf-w">
          <div className="mf-head row">
            <div>
              <p className="mf-mono mf-k">Ecosystem</p>
              <h2 id="eco-h" className="mf-d2">Every app, with its real status.</h2>
            </div>
            <div className="mf-counts">
              <p><strong>{countBy("live")}</strong><StatusPill status="live">Available</StatusPill></p>
              <p><strong>{countBy("early")}</strong><StatusPill status="early">Early access</StatusPill></p>
              <p><strong>{countBy("soon")}</strong><StatusPill status="soon">Coming soon</StatusPill></p>
            </div>
          </div>
          <div className="mf-eco">
            {CATEGORIES.filter((c) => PREVIEW_IDS.includes(c.id)).map((c) => (
              <div key={c.id} className="mf-eco-c">
                <h3 className="mf-mono">{c.name}</h3>
                <ul>{c.apps.slice(0, 5).map((a) => <AppChip key={a.id} app={a} />)}</ul>
              </div>
            ))}
          </div>
          <Link href="/integrations" className="mf-btn ghost">See all {CATEGORIES.reduce((n, c) => n + c.apps.length, 0)} apps</Link>
        </div>
      </section>

      <section className="mf-s graphite" aria-labelledby="gov-h">
        <div className="mf-w mf-split">
          <p className="mf-mono mf-k">Governance</p>
          <div>
            <h2 id="gov-h" className="mf-d2">Agents prepare. People decide. Everything is recorded.</h2>
            <dl className="mf-facts">
              <div><dt>0</dt><dd>Writes to your systems of record. Connections are read-only.</dd></div>
              <div><dt>1</dt><dd>Approval for every outbound action, which then runs once, exactly as approved.</dd></div>
              <div><dt>4</dt><dd>Kinds of figure, each labelled: fact, calculation, assumption or estimate.</dd></div>
            </dl>
            <p className="mf-body">Starlane holds no security certifications yet, and single sign-on is in development. The security page says so plainly.</p>
            <Link href="/security#claims" className="mf-btn ghost-light">Read what we do not claim</Link>
          </div>
        </div>
      </section>

      <section className="mf-s" aria-labelledby="who-h">
        <div className="mf-w">
          <div className="mf-head">
            <p className="mf-mono mf-k">For every role</p>
            <h2 id="who-h" className="mf-d2">Built for the people who answer for the system.</h2>
          </div>
          <ul className="mf-who">
            {AUDIENCE.map(([t, b, href, cta]) => (
              <li key={t}>
                <h3>{t}</h3>
                <p>{b}</p>
                <Link href={href} className="mf-more">{cta}<span aria-hidden="true"> →</span></Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </MonolithShell>
  );
}
