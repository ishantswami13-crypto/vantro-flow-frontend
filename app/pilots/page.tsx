import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell, Paint } from "@/components/marketing/hx/Shell";
import { CenterHead, StatRows } from "@/components/marketing/hx/Blocks";
import { SourceGrid } from "@/components/marketing/hx/Interactive";
import { MODEL_KINDS, NBFC_FEATS } from "@/components/marketing/hx/nbfc";

export const metadata: Metadata = pageMetadata({
  path: "/pilots",
  title: "Pilots",
  description:
    "Halvor is looking for its first NBFC pilots in model risk. Who a pilot is for, how one would run, and why there are no customer logos here yet.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Pilots. No NBFC uses the model inventory yet, so this page names no customers
// and shows no results. The cards are the four parts a pilot would try.

const STEPS: Array<[string, string, string]> = [
  ["First", "Look", "We walk your team through the made-up lender, from the import to the Board report. You share nothing."],
  ["Then", "List", "You bring the model list you have, in Excel or CSV. Halvor shows what is missing."],
  ["With your risk team", "Decide", "You score each model and approve or change its tier, with a reason."],
  ["At the end", "Report", "You take a Board report from your own records, and tell us whether it earned its place."],
];

export default function PilotsPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/pilots", "Pilots")} />
      <section className="hx-s pt64" aria-labelledby="cu-h">
        <div className="hx-w">
          <CenterHead as="h1" size="hx-d2" title={<span id="cu-h">Be the First NBFC to Try It</span>} body="The model inventory is a draft, tested with a made-up lender. We are looking for the first Non-Banking Financial Companies (NBFCs) to try it with, so there are no logos or results here yet." />
          <SourceGrid sets={MODEL_KINDS} label="Kinds of model on the list" className="row hx-r fade" />
          <div className="hx-stories four" id="fit">
            {NBFC_FEATS.map((s, i) => (
              <Link key={s.id} href={`/solutions/nbfc#${s.id}`} className="hx-story hx-r" style={{ "--d": i % 3 } as React.CSSProperties}>
                <Paint id={`story-${i}`} tone={s.tone} seed={i * 7 + 2} />
                <small>{s.title}</small>
                <p>{s.lead}</p>
                <span>See how it works <i aria-hidden>→</i></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="hx-s pt128 pb128" aria-label="How a pilot would run">
        <div className="hx-w">
          <div className="hx-2"><div /><h2 className="hx-h2 hx-r">Four steps, on your own model list.</h2></div>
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

      <section className="hx-s ink pt128 pb128" aria-label="A good fit">
        <div className="hx-w">
          <StatRows title="A Good Fit for a Pilot" items={[
            ["You are an NBFC", "Any layer", "The RBI guidance covers the Base, Middle, Upper and Top layers."],
            ["You use models, built or bought", "1+", "Scorecards, bureau scores, fraud scores, chatbots or forecasts. A rough list in a spreadsheet is enough to start."],
            ["Someone will decide", "1", "A person on the risk side who will approve or change each tier and say why."],
          ]} />
          <div className="hx-acts hx-r" style={{ marginTop: 48 }}>
            <Link href="/access" className="hx-btn">Request a Pilot</Link>
            <Link href="/pricing" className="hx-btn line">Pricing and Pilots</Link>
          </div>
        </div>
      </section>
    </HxShell>
  );
}
