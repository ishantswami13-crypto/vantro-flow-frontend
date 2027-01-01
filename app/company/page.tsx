import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell, Paint } from "@/components/marketing/hx/Shell";
import { Hero, Panel } from "@/components/marketing/hx/Blocks";
import { Gallery } from "@/components/marketing/hx/Interactive";
import { BoardMock, GapMock, HistoryMock, ModelListMock, TierMock } from "@/components/marketing/hx/NbfcMocks";

export const metadata: Metadata = pageMetadata({
  path: "/company",
  title: "Company",
  description:
    "Why Fortheon exists, the principles it is built on, and where it is today.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Company. No team, funding, customer or location claims: only why the product
// exists, the principles visible in how it is built, and where it stands.

const PRINCIPLES: Array<[string, string, React.ReactNode, "moss" | "slate" | "clay" | "plum" | "umber" | "stone"]> = [
  ["People decide", "The score suggests a tier. A person approves it or changes it, and writes down why.", <TierMock key="a" />, "clay"],
  ["Say what is absent", "Missing fields are named and counted. Halvor does not fill them in for you.", <ModelListMock key="b" />, "moss"],
  ["Evidence before assertion", "Each requirement carries its paragraph in the RBI guidance, so you can check us.", <GapMock key="c" />, "slate"],
  ["Keep the history", "Decisions are added to the record, never edited out of it.", <HistoryMock key="d" />, "stone"],
  ["Write for the reader", "A Board report should be readable by a Board. Short lines, plain words, gaps included.", <BoardMock key="e" />, "umber"],
  ["Keep it simple to check", "People type, score and approve. The code adds up. No AI sets a tier.", <TierMock key="f" />, "plum"],
];

const SLIDES: Array<[string, "night" | "umber" | "slate" | "plum"]> = [
  ["A lender runs on models.", "night"],
  ["Some are in spreadsheets. Some are with vendors.", "umber"],
  ["Halvor puts them on one list.", "slate"],
  ["And leaves the decision to a person.", "plum"],
];

export default function CompanyPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/company", "Company")} />
      <Hero variant="stack" kicker="Company" title={<>We’re helping lenders answer for every model they use</>} lead="Fortheon is the company. Halvor is our first product. It gives Non-Banking Financial Companies (NBFCs) one list of their models, and leaves each judgement to a person." cta={null} />

      <section className="hx-s pt64" aria-label="Halvor at a glance">
        <div className="hx-w">
          <ul className="hx-tri">
            {[["Listed", "Every model, with its gaps shown"], ["Decided", "Every risk tier, by a person"], ["Traceable", "Every requirement, to its paragraph"]].map(([n, l], i) => (
              <li key={n} className="hx-r" style={{ "--d": i } as React.CSSProperties}><p className="hx-num sm">{n}</p><p>{l}</p></li>
            ))}
          </ul>
        </div>
        <Gallery slides={SLIDES.map(([t, tone], i) => <Fragment key={t}><Paint id={`gal-${i}`} tone={tone} seed={i * 5 + 3} /><p>{t}</p></Fragment>)} />
      </section>

      <section className="hx-s pt128 pb128" aria-labelledby="why-h">
        <div className="hx-w hx-2">
          <h2 id="why-h" className="hx-h2 hx-r">Why Fortheon</h2>
          <div className="hx-r" style={{ display: "grid", gap: 16 }}>
            <p className="hx-lead" style={{ color: "var(--fg)" }}>A lender’s models are spread across teams, spreadsheets and vendors. Someone still has to answer for each one.</p>
            <p className="hx-b1" style={{ fontSize: "calc(18px * var(--s))" }}>A scorecard decides who gets a loan. A bureau score sets the price. A chatbot answers a worried customer. Each one may have an owner, a validation date and a way to switch it off, or it may not, and often nobody can say which. The RBI guidance of 3 December 2026 asks NBFCs to know. Halvor keeps that record in one place, shows what is missing, and leaves the judgement to the people who carry it.</p>
          </div>
        </div>
        <div className="hx-w hx-tiles" style={{ marginTop: "calc(96px * var(--s))" }}>
          {PRINCIPLES.map(([h, b, view, tone], i) => (
            <article key={h} className="hx-tile hx-r" style={{ "--d": i % 3 } as React.CSSProperties}>
              <Panel id={`pr-${i}`} tone={tone} seed={i * 3 + 1} kind="">{view}</Panel>
              <h3 className="hx-h4">{h}</h3>
              <p>{b}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="hx-s pt64 pb128" aria-label="A line we hold to">
        <div className="hx-w hx-pull hx-r">
          <blockquote>“If a field is empty, Halvor says it is empty.”</blockquote>
          <p>The rule every screen in Halvor is built to</p>
        </div>
      </section>

      <section className="hx-s alt pt128 pb128" aria-labelledby="now-h">
        <div className="hx-w hx-stack">
          <h2 id="now-h" className="hx-h2 hx-r">Where We Are</h2>
          <ul>
            <li className="hx-r"><small>Status</small><b>Launching soon</b><p>The readiness pack is open now, at a founding price for the first two lenders. The platform is launching soon. We will name a customer here only with their permission.</p><Link href="/readiness-pack" className="hx-arrow hx-b2">See the readiness pack <i>→</i></Link></li>
            <li className="hx-r"><small>Product</small><b>Product views show sample data</b><p>Example Finance Limited is a lender we invented, so no real company’s records appear here.</p><Link href="/platform" className="hx-arrow hx-b2">See the platform <i>→</i></Link></li>
            <li className="hx-r"><small>Contact</small><b>One team behind Fortheon</b><p>Questions about the readiness pack, the platform or security all come to the same team.</p><Link href="/security#disclosure" className="hx-arrow hx-b2">Report a vulnerability <i>→</i></Link></li>
          </ul>
        </div>
      </section>

      <section className="hx-s pt128 pb128" aria-labelledby="talk-h">
        <div className="hx-w">
          <h2 id="talk-h" className="hx-split-h hx-r">Talk to us. <span>Tell us which models you use, and we will show you where to start.</span></h2>
          <div className="hx-acts hx-r" style={{ marginTop: 32 }}>
            <Link href="/access" className="hx-btn">Talk to Us</Link>
            <Link href="/pricing" className="hx-btn line">See the Prices</Link>
          </div>
        </div>
      </section>
    </HxShell>
  );
}
