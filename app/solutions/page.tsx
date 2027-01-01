import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell } from "@/components/marketing/hx/Shell";
import { Hero, Panel, Controls } from "@/components/marketing/hx/Blocks";
import { GapMock } from "@/components/marketing/hx/NbfcMocks";
import { NBFC_CONTROLS, NBFC_CONTROLS_BODY, StatusLine } from "@/components/marketing/hx/nbfc";

export const metadata: Metadata = pageMetadata({
  path: "/solutions",
  title: "Solutions",
  description:
    "Model risk for NBFCs: what the RBI guidance of 3 December 2026 covers, the kinds of model that belong on the list, and what each role does in Halvor.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Model risk for NBFCs, by role, by what the guidance asks and by kind of
// model. The section ids are the anchors the top bar links to.

type Row = [id: string, title: string, body: string, href?: string];

const ROLES: Row[] = [
  ["risk", "Chief Risk Officer and Model Risk", "Keep the inventory, approve each risk tier and see which validations are late.", "/solutions/nbfc#tier"],
  ["compliance", "Compliance", "Track each RBI requirement by paragraph, with an owner, a due date and evidence.", "/solutions/nbfc#gaps"],
  ["owners", "Business Heads Who Own Models", "See the entries that carry your name, and the points to fix on each one.", "/solutions/nbfc#inventory"],
  ["committee", "The Board Committee", "Read one PDF: the limits passed, the high-risk models and the open work.", "/solutions/nbfc#board"],
];
const GUIDANCE: Row[] = [
  ["g-tier", "Risk tiers", "Paragraphs 17 and 19 ask for a tier for every model, based on materiality, complexity and other relevant factors.", "/solutions/nbfc#tier"],
  ["g-list", "A full inventory", "Paragraphs 20 to 22 ask for every active and retired model, and name what to record for each.", "/solutions/nbfc#inventory"],
  ["g-validate", "Independent validation", "Paragraphs 28 to 32 cover who validates, when, and where the findings go."],
  ["g-vendor", "Vendor models", "Paragraphs 43 to 47 cover models you buy, including those a vendor will not explain."],
  ["g-ai", "AI models", "Paragraphs 48 to 59 cover explainability, bias, telling customers, and a way to switch each model off."],
];
const KINDS: Row[] = [
  ["k-credit", "Credit", "Application scorecards, credit bureau scores and loan pricing."],
  ["k-fraud", "Fraud and onboarding", "Application fraud scores and face match."],
  ["k-collect", "Collections and service", "Call priority, reminder writers and help chatbots."],
  ["k-finance", "Finance", "Expected credit loss models and cash forecasts."],
];

function Group({ id, title, lead, rows, alt }: { id: string; title: string; lead: string; rows: Row[]; alt?: boolean }) {
  return (
    <section id={id} className={`hx-s pt128 pb128${alt ? " alt" : ""}`} aria-labelledby={`${id}-h`}>
      <div className="hx-w hx-stack">
        <div className="hx-r">
          <h2 id={`${id}-h`} className="hx-h2">{title}</h2>
          <p className="hx-b1" style={{ marginTop: 16, maxWidth: "calc(440px * var(--s))" }}>{lead}</p>
        </div>
        <ul>
          {rows.map(([rid, h, b, href], i) => (
            <li key={rid} id={rid} className="hx-r" style={{ "--d": i } as React.CSSProperties}>
              <b>{h}</b><p>{b}</p>
              {href && <Link href={href} className="hx-arrow hx-b2">Learn more <i>→</i></Link>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function SolutionsPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/solutions", "Solutions")} />
      <Hero kicker="Solutions" title={<>Model Risk,<br />for Every NBFC Layer</>} lead="The RBI guidance of 3 December 2026 covers Non-Banking Financial Companies (NBFCs) in the Base, Middle, Upper and Top layers. Halvor gives each person in it their part of the work.">
        <Panel id="sols-hero" tone="moss" seed={4} kind="hero"><GapMock /></Panel>
      </Hero>
      <section className="hx-s pt64" aria-label="Status"><div className="hx-w"><StatusLine /></div></section>
      <Group id="roles" title="Each person sees their part" lead="The same entries, arranged for the job in front of each role." rows={ROLES} />
      <Group id="guidance" title="What the RBI guidance asks" lead="A short summary in our words. The guidance gives no start date, and its own text is the authority." rows={GUIDANCE} alt />
      <Group id="kinds" title="Kinds of model on the list" lead="Built in-house, bought or already retired. If it scores, predicts or decides, ask whether it belongs." rows={KINDS} />
      <section className="hx-s ink2 grain pt128 pb128" aria-label="Security">
        <div className="hx-w"><Controls title="A Record You Can Stand Behind" body={NBFC_CONTROLS_BODY} items={NBFC_CONTROLS} /></div>
      </section>
    </HxShell>
  );
}
