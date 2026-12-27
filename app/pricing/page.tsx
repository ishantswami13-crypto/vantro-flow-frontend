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
  title: "Pricing",
  description:
    "Three prices for NBFC model risk: a readiness pack at ₹75,000 one-time, a full review from ₹3 lakh, and the yearly platform from ₹12 lakh a year.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Three published prices. The platform is launching soon, so its price and the
// list under it say what is coming and never that lenders use it today.

const PRICES: Array<{ name: string; from?: string; price: string; per: string; body: string; gets: string[]; now: string }> = [
  {
    name: "Readiness pack",
    price: "₹75,000",
    per: "one-time",
    body: "See where your models stand against the RBI’s guidance, on paper you can take to your risk committee.",
    gets: ["The model list", "The gap report", "The switch-off plan"],
    now: "Founding price for the first two lenders. The full amount is credited to a later yearly contract.",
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
    body: "Halvor will run inside your company and keep the model list and its checks up to date.",
    gets: ["Model inventory and risk tiers", "RBI gap tracker and Board report", "Runs on your own machines"],
    now: "Launching soon. Ask us for a demo on sample data.",
  },
];

const STEPS = [
  ["Talk to us", "Tell us which models you use and what your risk committee needs."],
  ["Send your list", "A rough spreadsheet is enough. We do not need loan or customer records."],
  ["Get the pack", "The model list, the gap report and the switch-off plan."],
  ["Choose what is next", "Take the full review, or move to the yearly platform when it launches."],
];

const INCLUDED: Array<[string, string, string]> = [
  ["system", "Model inventory", "Every model, with its people, dates and links, and each missing field named."],
  ["gate", "Risk tiers", "A scorecard your team can adjust, and a person’s approval on every tier."],
  ["readonly", "RBI gap tracker", "35 requirements from the guidance of 3 December 2026, by paragraph, with owners and dates."],
  ["external", "Board report", "One PDF for the Board committee, from the same records."],
];

const OFF: Array<[string, string]> = [
  ["A sign-in for each person", "We will give everyone on your risk team their own sign-in."],
  ["Single sign-on", "We will add it, so your team can use the sign-in they already have."],
  ["Loan system connections", "We will add these after launch. At launch, models come in from Excel or CSV, or by hand."],
];

const FAQ: Array<[string, string]> = [
  ["Who gets the ₹75,000 price?", "The first two lenders who take the readiness pack. It is paid once, not every year."],
  ["Do we lose the ₹75,000 if we take the platform later?", "No. The full amount is credited to a later yearly contract."],
  ["When does the platform launch?", "Soon. Write to us and we will show it to you on sample data and tell you when it opens."],
  ["Why do two prices say “from”?", "They are starting prices. The work depends on your list of models, and we agree the final price with you before any work starts."],
  ["Are taxes included?", "No. Taxes such as GST are added where they apply."],
  ["What do you need from us?", "A list of your models, however rough, and a person on the risk side who can answer questions about them."],
  ["Is there an RBI deadline we have to meet?", "The guidance of 3 December 2026 gives no start date. You set your own due date for each requirement."],
  ["Do you need our customer data?", "No. We need facts about your models, such as owners and validation dates, not loan or customer records."],
  ["Does AI score our models in Halvor?", "No. People type, score and approve, and the code adds up."],
];

const HERO_PLATES: Plate[] = [
  { k: "₹75,000 one-time", title: "Readiness pack", lines: 2 },
  { k: "From ₹3 lakh", title: "Full review", lines: 2 },
  { k: "From ₹12 lakh a year", title: "Yearly platform", kind: "top", lines: 2 },
];

export default function PricingPage() {
  return (
    <SiteShell>
      <JsonLd data={[breadcrumb("/pricing", "Pricing"), {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      }]} />
      <PageHero
        tone="clay"
        kicker="Pricing"
        visual={<Stack3D plates={HERO_PLATES} variant="stairs" label="Three plates rising: readiness pack at ₹75,000 one-time, full review from ₹3 lakh, yearly platform from ₹12 lakh a year." />}
        title={<>Three prices, <em>said up front.</em></>}
        lead="Model risk work for Non-Banking Financial Companies (NBFCs). Start with a one-time readiness pack or a full review. The yearly platform is launching soon."
        index={[["#prices", "Prices"], ["#start", "How it starts"], ["#included", "The platform"], ["#faq", "Questions"]]}
      >
        <div className="f-actions">
          <Link href="/access" className="sl-btn sl-btn-solid">Talk to us</Link>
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

      <section id="start" className="f f-light" aria-labelledby="pr1-h">
        <div className="f-wrap">
          <div className="f-head f-head-split">
            <div>
              <Index n="02" k="How it starts" />
              <h2 id="pr1-h" className="f-h2">Four steps, nothing connected to your systems.</h2>
            </div>
            <p className="f-body">You begin with your own list and decide on the platform later.</p>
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
            <Index n="03" k="The platform" />
            <h2 id="pr2-h" className="f-h2">Launching soon.</h2>
            <p className="f-body">What the yearly platform will do, and what we will add next.</p>
          </div>
          <div className="f-main">
            <ul className="c9">
              {INCLUDED.map(([g, k, b]) => <li key={k}><Glyph name={g} size={20} /><h3>{k}</h3><p>{b}</p></li>)}
            </ul>
            <h3 className="sg-k pr-off-k">Coming next</h3>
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
            <h2 id="pr3-h" className="f-h2">Before you start.</h2>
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

      <CloseBand title="Start with your model list." secondary={["/platform", "See the product"]} />
    </SiteShell>
  );
}
