import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { SITE, SITE_URL, pageMetadata } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell, Paint } from "@/components/marketing/hx/Shell";
import { Hero, CenterHead, DuoCards, StatRows, Controls } from "@/components/marketing/hx/Blocks";
import { SourceGrid, Accordion, Quotes, Stories, GrowOnScroll } from "@/components/marketing/hx/Interactive";
import { LedgerMock, DecisionMock, MemoryMock, PlanMock } from "@/components/marketing/hx/Mocks";
import { HeroDashboard } from "@/components/marketing/hx/HeroDashboard";
import { CloseWindow, ReviewWindow, DuoPaint, AgentRunView, AccFrame } from "@/components/marketing/hx/DuoViews";
import { IntroducingFilm } from "@/components/marketing/site/CommandCenterVideo";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";
import { ConnectivityGlobe } from "@/components/marketing/hx/ConnectivityGlobe";
import { CATEGORIES } from "@/components/marketing/landing/integrationsData";
import "./ccv.css";

// Starlane, public homepage. Product views are sample data on a fictional
// business. No customer names, logos or results: the proof is what the product
// does and the rules it keeps.

const HOME_DESCRIPTION =
  "Starlane is enterprise intelligence infrastructure for leadership and operating teams: it reads the systems a business already runs, works out what changed, what it puts at risk and what to decide, shows the evidence behind every figure, and nothing reaches a customer or supplier until a person approves it.";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: `${SITE.name} · Enterprise intelligence that shows its work`,
  absoluteTitle: true,
  description: HOME_DESCRIPTION,
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

const STRUCTURED = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE.name, legalName: SITE.legalName, url: SITE_URL, logo: `${SITE_URL}/branding/starlane-icon-light-512.png` },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE.name, description: HOME_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` }, inLanguage: "en" },
    { "@type": "SoftwareApplication", name: SITE.name, url: SITE_URL, applicationCategory: "BusinessApplication", operatingSystem: "Web", description: HOME_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` } },
  ],
};

// The connectivity globe: every connection from integrationsData.ts, with
// its real status. Working today first, then planned. Names, not logos.
const GLOBE_LIVE = CATEGORIES.flatMap((c) => c.items).filter((i) => i.s === "live");
const GLOBE_PLANNED = CATEGORIES.flatMap((c) => c.items).filter((i) => i.s === "planned" && !/^More |, live sync$| on Microsoft 365$/.test(i.n));
const GLOBE_NODES = [
  ...GLOBE_LIVE.map((i) => ({ n: i.n, live: true })),
  ...GLOBE_PLANNED.map((i) => ({ n: i.n.replace(/ \(.*\)$/, ""), live: false })),
];

// The systems Starlane reads, cycling in place: only connections that are
// live today (integrationsData.ts), then the currencies it reads as booked.
const SOURCES = [
  ["TallyPrime", "Bank statements", "Sales orders", "Google Sheets", "CSV", "Stock exports"],
  ["QuickBooks exports", "Xero exports", "Zoho Books exports", "Purchase orders", "Goods receipts", "Supplier bills"],
  ["USD", "EUR", "GBP", "INR", "AED", "SGD"],
];

const ACC = [
  { k: "agents", title: "Agents", body: "Describe the work and Starlane plans it, reads the records, and returns a review-ready result with every figure sourced.", href: "/platform/agents", view: <AgentRunView /> },
  { k: "cc", title: "Command Center", body: "Cash at risk, collections against plan and what the agents did overnight, across every entity and currency.", href: "/platform/command-center", view: <AccFrame id="acc-cc" className="acc-cc"><div className="hx-panel hero hd-host"><HeroDashboard /></div></AccFrame> },
  { k: "dec", title: "Decisions", body: "Every recommendation arrives with its evidence, each figure marked fact, calculation, assumption or estimate.", href: "/platform/decisions", view: <AccFrame id="acc-dc" className="acc-mk"><div className="acc-win"><p className="acc-t">Decisions waiting for you</p><DecisionMock className="fit" /></div></AccFrame> },
  { k: "vault", title: "Vault", body: "Ledgers, bank statements, contracts and policies in one place, read-only, for agents and people to work from.", href: "/platform/vault", view: <AccFrame id="acc-vt" className="acc-vt"><CloseWindow /></AccFrame> },
  { k: "mem", title: "Memory", body: "Starlane learns how each customer pays and how your team works, and shows you what it learned so you can change it.", href: "/platform/memory", view: <AccFrame id="acc-mm" className="acc-mk"><div className="acc-win"><p className="acc-t">What Starlane has learned</p><MemoryMock className="fit" /></div></AccFrame> },
];

// Principles rather than testimonials: Starlane is in private pilots and names
// no customers.
const QUOTES = [
  { text: "If Starlane cannot show where a number came from, it does not show the number.", by: "Evidence before assertion", role: "Starlane operating principle 01", href: "/company", cta: "Our principles", view: <AccFrame id="q-a" className="q-art"><div className="acc-win"><p className="acc-t">Evidence, record by record</p><DecisionMock className="fit" /></div></AccFrame> },
  { text: "Agents prepare the work. A person approves it, and the approval is recorded.", by: "People decide", role: "Starlane operating principle 02", href: "/security", cta: "How approvals work", view: <AccFrame id="q-b" className="q-art"><div className="acc-win"><p className="acc-t">Waiting for your approval</p><PlanMock className="fit" /></div></AccFrame> },
  { text: "Nothing in your books is created, changed or deleted. Connections are read-only.", by: "Read before write", role: "Starlane operating principle 03", href: "/security#controls", cta: "See every control", view: <AccFrame id="q-c" className="q-art"><div className="acc-win"><p className="acc-t">Read-only, as booked</p><LedgerMock className="fit" /></div></AccFrame> },
];

const RAIL = [
  { href: "/product/bridge", tab: "The Bridge", t: "The Bridge: what you are owed, what is overdue and what needs you today.", tone: "night" as const },
  { href: "/product/watch", tab: "Watch", t: "Watch: promises missed and invoices slipping, raised once with evidence.", tone: "umber" as const },
  { href: "/product/missions", tab: "Missions", t: "Missions: one objective with a deadline, planned step by step.", tone: "ink" as const },
  { href: "/product/simulate", tab: "Simulate", t: "Simulate: likely collections, every assumption visible and yours.", tone: "slate" as const },
  { href: "/product/memory", tab: "Memory", t: "Memory: what Starlane learned about how you get paid.", tone: "plum" as const },
];

const FACTS: Array<[string, string, string]> = [
  ["Writes to your books", "0", "Connections are read-only. Nothing in your ledgers is created, changed or deleted."],
  ["Kinds of figure, each labelled", "4", "Fact, calculation, assumption or estimate, with the record it came from."],
  ["Approval for every outbound message", "1", "Each reminder waits for a person and is sent once, exactly as approved."],
  ["Currencies read as booked", "Any", "Foreign invoices keep their currency. The rate behind each converted figure is shown as an assumption."],
  ["Morning brief, before the day starts", "07:42", "What changed overnight, on your phone. Sample time."],
];

const CONTROLS: Array<[string, string, string]> = [
  ["eye", "Read-only connections", "/security#controls"],
  ["check", "Approval queue", "/security#controls"],
  ["once", "Runs at most once", "/security#controls"],
  ["stop", "Hard limits on actions", "/security#controls"],
  ["log", "Append-only audit trail", "/security#controls"],
  ["lock", "Hashed passwords, rate-limited sign-in", "/security#controls"],
  ["key", "Revocable device credentials", "/security#controls"],
  ["shield", "What we do not claim", "/security#claims"],
];

export default function HomePage() {
  return (
    <HxShell>
      <JsonLd data={STRUCTURED} />
      <Hero
        title={<>Enterprise Intelligence That Shows Its Work</>}
        lead="Executives, department leaders and operations teams use Starlane to see what changed, what it puts at risk and what to decide next, with the evidence behind every figure and a person approving every action."
      >
        <div className="hx-panel hero hd-host"><HeroDashboard /></div>
      </Hero>

      <section className="hx-s pt128 pb128" aria-labelledby="src-h">
        <div className="hx-w">
          <h2 id="src-h" className="hx-d3 hx-r" style={{ textAlign: "center" }}>Reads the Systems Your Business Already Runs</h2>
          <SourceGrid sets={SOURCES} className="hx-r fade" />
        </div>
      </section>

      <section className="hx-s ink pt128 pb128" aria-labelledby="globe-h">
        <div className="hx-w">
          <CenterHead
            title={<span id="globe-h">Connected to the Systems Enterprises Run On</span>}
            body={"Starlane links ledgers, orders, stock and signals into one sourced record.\nSolid points work today. Hollow points are planned, not yet available."}
          />
          <div className="hx-globe-wrap hx-r fade">
            <ConnectivityGlobe nodes={GLOBE_NODES} />
            <div className="hx-globe-key">
              <div>
                <p className="hx-globe-k"><i className="is-live" aria-hidden="true" />Working today</p>
                <ul>{GLOBE_LIVE.map((i) => <li key={i.n}>{i.n}<span>{i.via}</span></li>)}</ul>
              </div>
              <div>
                <p className="hx-globe-k"><i aria-hidden="true" />Planned</p>
                <p className="hx-globe-planned">{GLOBE_PLANNED.map((i) => i.n).join(" · ")}</p>
              </div>
              <Link href="/integrations" className="hx-arrow hx-b2">Every connection and its status <i>→</i></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="hx-s pt64" aria-labelledby="one-h">
        <div className="hx-w">
          <CenterHead title={<span id="one-h">One Sourced Record for Leaders and Operating Teams</span>} body={"Executives, finance and operations work from the same evidence. Agents run\nthe repetitive work, and every action waits for a person."} />
          <DuoCards items={[
            { title: "For Finance Teams", body: "Close faster on one record across ledgers, bank and stock, with agents doing the matching and first pass.", href: "/solutions/finance-teams", cta: "Explore Starlane for Finance Teams", tone: "moss", view: <CloseWindow />, paint: <DuoPaint id="dp-a" base="#3A4746" light="#56625F" dark="#141716" /> },
            { title: "For Executives and Owners", body: "Know what changed, which customer orders and cash are at risk, and approve the next step from your phone.", href: "/solutions/owners", cta: "Explore Starlane for Executives", tone: "umber", view: <ReviewWindow />, paint: <DuoPaint id="dp-b" base="#4A4535" light="#625B47" dark="#15130F" /> },
          ]} />
        </div>
      </section>

      <section className="hx-s pt160" aria-labelledby="film-h">
        <div className="hx-w">
          <CenterHead
            pill="New"
            title={<span id="film-h" className="hx-film-h">Introducing <StarlaneWordmark className="hx-film-wm" title="Starlane" /> Agents</span>}
            body="The most capable Starlane yet. Give an agent a piece of finance work and get back a result you can check, figure by figure."
          >
            <Link href="/access" className="hx-btn">Request a Demo</Link>
          </CenterHead>
          <GrowOnScroll className="hx-film" id="film"><IntroducingFilm /></GrowOnScroll>
        </div>
      </section>

      <section className="hx-s pt160 pb128" aria-labelledby="inn-h">
        <div className="hx-w">
          <h2 id="inn-h" className="hx-h2 hx-r">Product Built for the People Who Run the Business</h2>
          <Accordion items={ACC} />
        </div>
      </section>

      <section className="hx-s alt pt128 pb64" aria-label="Principles">
        <div className="hx-w">
          <Quotes items={QUOTES} />
        </div>
      </section>

      <section className="hx-s ink pt160" aria-labelledby="see-h">
        <div className="hx-w">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 24 }}>
            <h2 id="see-h" className="hx-h2 hx-r">See the Work, Step by Step</h2>
            <Link href="/product" className="hx-btn sm line hx-r">See the Product Guide</Link>
          </div>
          <Stories label="Product walkthroughs" items={RAIL.map((r, i) => ({ href: r.href, tab: r.tab, title: r.t, art: <Paint id={`rail-${i}`} tone={r.tone} seed={i * 6 + 3} /> }))} />
        </div>
      </section>

      <section className="hx-s ink pt128 pb128" aria-label="Starlane by design">
        <div className="hx-w">
          <StatRows title="Built to Keep Finance Teams Focused, and Every Figure Checkable" items={FACTS} />
        </div>
      </section>

      <section className="hx-s ink2 grain pt128 pb128" aria-label="Security">
        <div className="hx-w">
          <Controls
            title="Controls Built In, Not Bolted On"
            body="Starlane is built so that agents can prepare work without being able to change your books. Every request is scoped to your account, every decision is logged, and the security page says plainly what Starlane does not claim."
            items={CONTROLS}
          />
        </div>
      </section>
    </HxShell>
  );
}
