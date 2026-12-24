import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { PRODUCT, SITE, SITE_URL, pageMetadata } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell } from "@/components/marketing/hx/Shell";
import { Hero, Panel, CenterHead, Controls, Faq, Features, StatRows } from "@/components/marketing/hx/Blocks";
import { GrowOnScroll, SourceGrid, Quotes } from "@/components/marketing/hx/Interactive";
import { InventoryMock } from "@/components/marketing/hx/NbfcMocks";
import { FeatureGrid, MODEL_KINDS, NBFC_CONTROLS, NBFC_CONTROLS_BODY, NBFC_FACTS, NBFC_FAQ, NBFC_FEATS, NBFC_PRINCIPLES, OfflineSection, RBI_URL, StatusLine } from "@/components/marketing/hx/nbfc";
import { ModelRiskFilm } from "@/components/marketing/site/CommandCenterVideo";
import { Intro } from "@/components/marketing/motion/Intro";
import "./ccv.css";
import "./motion.css";
import "./intro.css";

// Halvor, public homepage. It leads with model risk for NBFCs (owner's
// decision, 24 December 2026). Product views show a made-up lender, the page
// says the feature is a draft, and it states no RBI deadline because the
// guidance gives none. No customer names, logos or results.

const HOME_DESCRIPTION =
  "Halvor, from Fortheon, helps Non-Banking Financial Companies (NBFCs) manage model risk: one list of every model, a risk tier a person decides, a tracker for the RBI guidance of 3 December 2026, and a report for the Board.";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: `${PRODUCT.byline} · Model risk for NBFCs`,
  absoluteTitle: true,
  description: HOME_DESCRIPTION,
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

const STRUCTURED = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Fortheon", legalName: SITE.legalName, url: SITE_URL, logo: `${SITE_URL}/branding/fortheon-icon-light-512.png` },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE.name, description: HOME_DESCRIPTION, publisher: { "@id": `${SITE_URL}/#organization` }, inLanguage: "en" },
    { "@type": "SoftwareApplication", name: PRODUCT.name, url: SITE_URL, applicationCategory: "BusinessApplication", operatingSystem: "Web", description: HOME_DESCRIPTION, author: { "@id": `${SITE_URL}/#organization` }, publisher: { "@id": `${SITE_URL}/#organization` } },
    { "@type": "FAQPage", mainEntity: NBFC_FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
};

const STEPS: Array<[string, string]> = [
  ["See the sample lender", "Walk through a made-up NBFC with 14 entries, from the first import to the Board report. You share nothing."],
  ["Bring your list", "Import a spreadsheet or type models in. Halvor shows every change before it saves, and names what is missing."],
  ["Decide the tiers", "Your risk team answers eleven questions for each model, then approves the suggested tier or changes it."],
  ["Work through the guidance", "Give each RBI requirement an owner and a date, then take the position to your Board committee."],
];

export default function HomePage() {
  return (
    <HxShell>
      <Intro />
      <JsonLd data={STRUCTURED} />
      <Hero
        kicker="Model risk for Non-Banking Financial Companies (NBFCs)"
        title={<>Know Every Model<br />You Lend On</>}
        lead="Halvor gives NBFCs one list of every model they use, a risk tier a person decides, a tracker for the RBI guidance of 3 December 2026 and a report for the Board."
        second={["/#how", "See How It Works"]}
      >
        <Panel id="home-hero" tone="moss" seed={5} kind="hero"><InventoryMock /></Panel>
      </Hero>

      <section className="hx-s pt64" aria-label="Status">
        <div className="hx-w"><StatusLine /></div>
      </section>

      <section className="hx-s pt128 pb128" aria-labelledby="src-h">
        <div className="hx-w">
          <h2 id="src-h" className="hx-d3 hx-r" style={{ textAlign: "center" }}>Built In-House, Bought or Forgotten. All on One List.</h2>
          <SourceGrid sets={MODEL_KINDS} label="Kinds of model on the list" className="hx-r fade" />
        </div>
      </section>

      <section id="how" className="hx-s pt64 pb64" aria-labelledby="how-h">
        <div className="hx-w">
          <CenterHead title={<span id="how-h">From a Scattered List to a Board Report</span>} body={"Four parts that work from the same records.\nPeople make every judgement."} />
          <Features items={NBFC_FEATS} />
        </div>
      </section>

      <section className="hx-s pt64 pb128" aria-labelledby="film-h">
        <div className="hx-w">
          <CenterHead title={<span id="film-h">One Model Nobody Listed</span>} body="What it can set off, and how a list, a decision and a report stop it. 47 seconds, with sound.">
            <Link href="/access" className="hx-btn">Request a Demo</Link>
          </CenterHead>
          <GrowOnScroll className="hx-film" id="film"><ModelRiskFilm /></GrowOnScroll>
        </div>
      </section>

      <FeatureGrid />

      <section className="hx-s alt pt128 pb64" aria-label="Principles">
        <div className="hx-w"><Quotes items={NBFC_PRINCIPLES} /></div>
      </section>

      <section className="hx-s ink pt128 pb128" aria-label="Halvor by design">
        <div className="hx-w">
          <StatRows title="Simple Enough to Check by Hand" items={NBFC_FACTS} />
        </div>
      </section>

      <OfflineSection />

      <section className="hx-s ink2 grain pt128 pb128" aria-label="Controls">
        <div className="hx-w"><Controls title="A Record You Can Stand Behind" body={NBFC_CONTROLS_BODY} items={NBFC_CONTROLS} /></div>
      </section>

      <section className="hx-s pt160 pb128" aria-labelledby="roll-h">
        <div className="hx-w">
          <CenterHead title={<span id="roll-h">How a Pilot Would Run</span>} body={"Start with the sample lender. Bring your own list\nonly when you have seen enough."} />
          <ol className="mo-roll">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="hx-r"><em>Step {String(i + 1).padStart(2, "0")}</em><b>{t}</b><p>{d}</p></li>
            ))}
          </ol>
          <p className="mo-roll-note hx-r">Fortheon, the company behind Halvor, does not yet hold SOC 2 or ISO 27001 and does not support SSO. <Link href="/security#claims">Read what we do not claim</Link>.</p>
        </div>
      </section>

      <section id="faq" className="hx-s alt pt128 pb128" aria-label="Questions">
        <div className="hx-w">
          <Faq title="Questions Risk Teams Ask" body="Answers about the guidance are our reading of it, not legal advice. The RBI’s own text is the authority." href={RBI_URL} cta="Read the RBI Guidance" items={NBFC_FAQ} />
        </div>
      </section>
    </HxShell>
  );
}
