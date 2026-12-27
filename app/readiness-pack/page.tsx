import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell, Paint } from "@/components/marketing/hx/Shell";
import { CenterHead, StatRows } from "@/components/marketing/hx/Blocks";
import { SourceGrid } from "@/components/marketing/hx/Interactive";
import { MODEL_KINDS } from "@/components/marketing/hx/nbfc";

export const metadata: Metadata = pageMetadata({
  path: "/readiness-pack",
  title: "Readiness pack",
  description:
    "A one-time model risk readiness pack for NBFCs at ₹75,000: the model list, the gap report against the RBI guidance of 3 December 2026, and the switch-off plan.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// The first thing a lender can buy. It names no customers and shows no results,
// and promises only the three parts that are sold.

const PARTS: Array<[string, string, "moss" | "slate" | "clay"]> = [
  ["The model list", "Every model you use, built or bought, with who owns it, what it is used for, a suggested risk tier and any detail we could not find.", "moss"],
  ["The gap report", "The RBI guidance of 3 December 2026, paragraph by paragraph: what you have in place, what is missing and what to do first.", "slate"],
  ["The switch-off plan", "For the models that need one: who may switch it off, what takes over, and how to test it.", "clay"],
];

const STEPS: Array<[string, string, string]> = [
  ["First", "Talk", "You tell us which models you use and what your risk committee needs."],
  ["Then", "List", "You send the list you have. A rough spreadsheet is enough."],
  ["Next", "Check", "We go through it against the guidance and come back to you with questions."],
  ["At the end", "Pack", "You get the three documents, ready for your risk committee."],
];

export default function ReadinessPackPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/readiness-pack", "Readiness pack")} />
      <section className="hx-s pt64" aria-labelledby="rp-h">
        <div className="hx-w">
          <CenterHead as="h1" size="hx-d2" title={<span id="rp-h">Know Where Your Models Stand</span>} body={"The readiness pack for Non-Banking Financial Companies (NBFCs). ₹75,000, one-time.\nA founding price for the first two lenders."}>
            <Link href="/access" className="hx-btn">Ask for the Pack</Link>
          </CenterHead>
          <SourceGrid sets={MODEL_KINDS} label="Kinds of model on the list" className="row hx-r fade" />
          <div className="hx-stories" id="parts">
            {PARTS.map(([t, b, tone], i) => (
              <Link key={t} href="/pricing" className="hx-story hx-r" style={{ "--d": i } as React.CSSProperties}>
                <Paint id={`part-${i}`} tone={tone} seed={i * 7 + 2} />
                <small>{t}</small>
                <p>{b}</p>
                <span>See the price <i aria-hidden>→</i></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="hx-s pt128 pb128" aria-label="How it works">
        <div className="hx-w">
          <div className="hx-2"><div /><h2 className="hx-h2 hx-r">Four steps, from your own model list.</h2></div>
          <ul className="hx-stats" style={{ marginTop: "calc(64px * var(--s))" }}>
            {STEPS.map(([when, h, b], i) => (
              <li key={h} className="hx-r" style={{ "--d": i } as React.CSSProperties}>
                <span>{when}<small>{b}</small></span>
                <p className="hx-num sm">{h}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="hx-s ink pt128 pb128" aria-label="What to know">
        <div className="hx-w">
          <StatRows title="What to Know Before You Start" items={[
            ["It counts toward the platform", "₹75,000", "The full amount is credited to a later yearly contract. The platform is launching soon."],
            ["We do not need customer data", "None", "We need facts about your models, such as owners and validation dates, not loan or customer records."],
            ["Your people make the judgements", "You", "The pack is our reading of the guidance. It is not legal advice, an RBI approval or an independent validation."],
          ]} />
          <div className="hx-acts hx-r" style={{ marginTop: 48 }}>
            <Link href="/access" className="hx-btn">Ask for the Pack</Link>
            <Link href="/pricing" className="hx-btn line">See All Three Prices</Link>
          </div>
        </div>
      </section>
    </HxShell>
  );
}
