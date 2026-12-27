import type { Metadata, Viewport } from "next";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import "../landing.css";
import "../start.css";
import "../site.css";
import Link from "next/link";
import { SiteShell, PageHero, Index, CloseBand } from "@/components/marketing/site/Site";
import { Stack3D, type Plate } from "@/components/marketing/site/Stack3D";
import { Glyph } from "@/components/marketing/home/Glyph";

export const metadata: Metadata = pageMetadata({
  path: "/pricing",
  title: "Pricing and pilots",
  description:
    "Three prices for NBFC model risk: a readiness pack at ₹75,000 one-time, a full review from ₹3 lakh, and the yearly platform from ₹12 lakh a year.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Three published prices. The model inventory is a draft no NBFC uses yet, so
// each price says where that work stands, and the page says what is not built.

const PRICES: Array<{ name: string; from?: string; price: string; per: string; body: string; gets: string[]; now: string }> = [
  {
    name: "Readiness pack",
    price: "₹75,000",
    per: "one-time",
    body: "See where your models stand against the RBI’s guidance, on paper you can take to your risk committee.",
    gets: ["The model list", "The gap report", "The switch-off plan"],
    now: "Founding customer price, for the first two lenders. Our sample is for a made-up company, and no lender has taken a pack yet.",
  },
  {
    name: "Full model risk review",
    from: "from",
    price: "₹3 lakh",
    per: "per review",
    body: "A deeper check of every model against the RBI’s guidance.",
    gets: ["Every model on your list, one by one", "What is on record for each, and what is missing"],
    now: "The final price is agreed before work starts. It is not an RBI approval or a certificate.",
  },
  {
    name: "Yearly platform",
    from: "from",
    price: "₹12 lakh",
    per: "a year",
    body: "Halvor runs inside your company and keeps the model list and its checks up to date.",
    gets: ["Model inventory and risk tiers", "RBI gap tracker and Board report", "Runs on your own machines"],
    now: "Still being finished. It runs today as a draft, tested with a made-up lender, and no NBFC uses it yet.",
  },
];

const STEPS = [
  ["Apply", "Three short steps: your company, where your models are kept, and what you need. A person reads every application."],
  ["See the sample", "We walk your team through a made-up NBFC with 14 entries, from the import to the Board report."],
  ["Bring your list", "Import your models from Excel or CSV, or add them by hand. Your risk team scores them and approves each tier."],
  ["Review and choose", "Take a Board report from your own records. Then decide whether to continue."],
];

const INCLUDED: Array<[string, string, string]> = [
  ["system", "Model inventory", "Every model, with its people, dates and links, and each missing field named."],
  ["gate", "Risk tiers", "A scorecard your team can adjust, and a person’s approval on every tier."],
  ["readonly", "RBI gap tracker", "35 requirements from the guidance of 3 December 2026, by paragraph, with owners and dates."],
  ["external", "Board report", "One PDF for the Board committee, from the same records."],
];

const OFF: Array<[string, string]> = [
  ["Loan system connections", "Models reach Halvor by import or by hand. There is no link to loan systems."],
  ["Several people on one account", "An account has one sign-in today. The name of the person deciding is typed beside it."],
  ["Single sign-on", "Not supported yet."],
];

const FAQ: Array<[string, string]> = [
  ["Who gets the ₹75,000 price?", "The first two lenders who take the readiness pack. It is paid once, not every year."],
  ["Why do two prices say “from”?", "They are starting prices. The work depends on your list of models, and we agree the final price with you before any work starts."],
  ["Are taxes included?", "No. Taxes such as GST are added where they apply."],
  ["What does a pilot need from us?", "A list of your models, however rough, and a person on the risk side who will approve or change each tier."],
  ["Is there an RBI deadline we have to meet?", "The guidance of 3 December 2026 gives no start date. You set your own due date for each requirement."],
  ["Do you need our customer data?", "No. The inventory holds facts about your models, such as owners and validation dates. It does not need loan or customer records."],
  ["Is any of it done by AI?", "No. People type, score and approve, and the code adds up."],
];

const HERO_PLATES: Plate[] = [
  { k: "₹75,000 one-time", title: "Readiness pack", lines: 2 },
  { k: "From ₹3 lakh", title: "Full review", lines: 2 },
  { k: "From ₹12 lakh a year", title: "Yearly platform", kind: "top", lines: 2 },
];

export default function PricingPage() {
  return (
    <SiteShell>
      <JsonLd data={[breadcrumb("/pricing", "Pricing and pilots"), {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      }]} />
      <PageHero
        tone="clay"
        kicker="Pricing and pilots"
        visual={<Stack3D plates={HERO_PLATES} variant="stairs" label="Three plates rising: readiness pack at ₹75,000 one-time, full review from ₹3 lakh, yearly platform from ₹12 lakh a year." />}
        title={<>Three prices, <em>said up front.</em></>}
        lead="We are looking for the first Non-Banking Financial Companies (NBFCs) to try model risk in Halvor. The software is a draft, tested with a made-up lender, so each price below says what is ready and what is still being built."
        index={[["#prices", "Prices"], ["#pilot", "How a pilot would run"], ["#included", "What is included"], ["#faq", "Questions"]]}
      >
        <div className="f-actions">
          <Link href="/access" className="sl-btn sl-btn-solid">Request a pilot</Link>
          <Link href="/solutions/nbfc" className="f-link">Halvor for NBFCs<span aria-hidden>→</span></Link>
        </div>
      </PageHero>

      <section id="prices" className="f f-light" aria-labelledby="pr0-h">
        <div className="f-wrap">
          <div className="f-head f-head-split">
            <div>
              <Index n="01" k="Prices" />
              <h2 id="pr0-h" className="f-h2">Start small, or run it all year.</h2>
            </div>
            <p className="f-body">Prices are in Indian rupees. Taxes such as GST are added where they apply.</p>
          </div>
          <ul className="pr-plans">
            {PRICES.map((p) => (
              <li key={p.name}>
                <h3>{p.name}</h3>
                <p className="pr-amt">{p.from && <span>{p.from} </span>}<b>{p.price}</b> <span>{p.per}</span></p>
                <p>{p.body}</p>
                <ul>{p.gets.map((g) => <li key={g}>{g}</li>)}</ul>
                <p className="pr-now">{p.now}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="pilot" className="f f-light" aria-labelledby="pr1-h">
        <div className="f-wrap">
          <div className="f-head f-head-split">
            <div>
              <Index n="02" k="How a pilot would run" />
              <h2 id="pr1-h" className="f-h2">Four steps, nothing connected to your systems.</h2>
            </div>
            <p className="f-body">You decide at the end whether Halvor earned a place, on your own list rather than a demo.</p>
          </div>
          <ol className="f-steps pr-steps">
            {STEPS.map(([k, b], i) => (
              <li key={k}><span>{String(i + 1).padStart(2, "0")}</span><b>{k}</b><p>{b}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section id="included" className="f f-dark f-room" aria-labelledby="pr2-h">
        <div className="f-wrap f-grid">
          <div className="f-side">
            <Index n="03" k="What is included" />
            <h2 id="pr2-h" className="f-h2">What a pilot covers.</h2>
            <p className="f-body">A pilot is not a cut-down trial. What is not built yet is said here, not discovered later.</p>
          </div>
          <div className="f-main">
            <ul className="c9">
              {INCLUDED.map(([g, k, b]) => <li key={k}><Glyph name={g} size={20} /><h3>{k}</h3><p>{b}</p></li>)}
            </ul>
            <h3 className="sg-k pr-off-k">Not built yet</h3>
            <ul className="pz-list">
              {OFF.map(([k, v]) => <li key={k}><h4 className="pz-h">{k}</h4><p>{v}</p></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section id="faq" className="f f-light" aria-labelledby="pr3-h">
        <div className="f-wrap f-grid">
          <div className="f-side">
            <Index n="04" k="Questions" />
            <h2 id="pr3-h" className="f-h2">Before you apply.</h2>
          </div>
          <div className="f-main">
            <div className="qa">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary><span>{q}</span><i aria-hidden /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CloseBand title="Apply in three short steps." secondary={["/platform", "See the product"]} />
    </SiteShell>
  );
}
