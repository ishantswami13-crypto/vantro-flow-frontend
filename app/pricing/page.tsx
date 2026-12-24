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
    "How a model risk pilot for an NBFC would run, what it includes, what is not built yet, and how pricing is agreed.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Pricing is agreed directly with each lender. The model inventory is a draft
// no NBFC uses yet, so this page says how a pilot would run and what is not
// built yet.

const STEPS = [
  ["Apply", "Three short steps: your company, where your models are kept, and what you need. A person reads every application."],
  ["See the sample", "We walk your team through a made-up NBFC with 14 entries, from the import to the Board report."],
  ["Bring your list", "Import your models from Excel or CSV, or add them by hand. Your risk team scores them and approves each tier."],
  ["Review and choose", "Take a Board report from your own records. Then decide whether to continue, and on what terms."],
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
  ["What does a pilot need from us?", "A list of your models, however rough, and a person on the risk side who will approve or change each tier."],
  ["Is there an RBI deadline we have to meet?", "The guidance of 3 December 2026 gives no start date. You set your own due date for each requirement."],
  ["Do you need our customer data?", "No. The inventory holds facts about your models, such as owners and validation dates. It does not need loan or customer records."],
  ["Is any of it done by AI?", "No. People type, score and approve, and the code adds up."],
];

const HERO_PLATES: Plate[] = [
  { k: "Step 1", title: "Apply", lines: 2 },
  { k: "Step 2", title: "Bring your list", lines: 2 },
  { k: "Step 3", title: "Decide the tiers", lines: 2 },
  { k: "Step 4", title: "Choose", kind: "top", lines: 2 },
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
        visual={<Stack3D plates={HERO_PLATES} variant="stairs" label="Four steps rising: apply, bring your list, decide the tiers, then choose." />}
        title={<>Start with a pilot, <em>on your own model list.</em></>}
        lead="We are looking for the first Non-Banking Financial Companies (NBFCs) to try model risk in Halvor. It is a draft, tested with a made-up lender. We agree pricing with each lender directly, once you have seen it."
        index={[["#pilot", "How a pilot would run"], ["#included", "What is included"], ["#faq", "Questions"]]}
      >
        <div className="f-actions">
          <Link href="/access" className="sl-btn sl-btn-solid">Request a pilot</Link>
          <Link href="/solutions/nbfc" className="f-link">Halvor for NBFCs<span aria-hidden>→</span></Link>
        </div>
      </PageHero>

      <section id="pilot" className="f f-light" aria-labelledby="pr1-h">
        <div className="f-wrap">
          <div className="f-head f-head-split">
            <div>
              <Index n="01" k="How a pilot would run" />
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
            <Index n="02" k="What is included" />
            <h2 id="pr2-h" className="f-h2">All four parts, on your list.</h2>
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
            <Index n="03" k="Questions" />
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
