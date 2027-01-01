import type { Metadata, Viewport } from "next";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell } from "@/components/marketing/hx/Shell";
import { Hero, Panel, Tiles, StackStats, AltRows, ToolLists, Controls, SplitHead } from "@/components/marketing/hx/Blocks";
import { InventoryMock, GapMock, ModelListMock, TierMock } from "@/components/marketing/hx/NbfcMocks";
import { NBFC_CONTROLS, NBFC_CONTROLS_BODY, NBFC_FEATS, FeatureGrid, OfflineSection, StatusLine } from "@/components/marketing/hx/nbfc";

export const metadata: Metadata = pageMetadata({
  path: "/platform",
  title: "Platform",
  description:
    "The Halvor platform for model risk at NBFCs: a model inventory, risk tiers a person approves, a tracker for the RBI guidance of 3 December 2026, and a Board report.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

export default function PlatformPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/platform", "Platform")} />
      <Hero kicker="Platform Overview" title={<>One Record<br />for Model Risk</>} lead="For Non-Banking Financial Companies (NBFCs). The inventory, the risk tiers, the RBI gaps and the Board report all draw on the same entries, so the numbers agree.">
        <Panel id="plat-hero" tone="stone" seed={6} kind="hero"><InventoryMock /></Panel>
      </Hero>

      <section className="hx-s pt64" aria-label="Status"><div className="hx-w"><StatusLine /></div></section>

      <section className="hx-s pt128 pb128" aria-labelledby="why-h">
        <div className="hx-w">
          <h2 id="why-h" className="hx-h2 hx-r" style={{ maxWidth: "calc(520px * var(--s))" }}>What Changes for a Risk Team</h2>
          <Tiles items={[
            { title: "You can say how many", body: "Every model has an entry, including the ones you bought and the ones you retired.", tone: "moss", view: <ModelListMock /> },
            { title: "You can say who decided", body: "Each tier carries a name, a date and a reason, and the history stays.", tone: "clay", view: <TierMock /> },
            { title: "You can say what is left", body: "Open RBI requirements are listed with their paragraph, owner and due date.", tone: "slate", view: <GapMock /> },
          ]} />
        </div>
      </section>

      <FeatureGrid />

      <section className="hx-s alt pt128 pb64" aria-label="By design">
        <div className="hx-w">
          <StackStats title="Built for checking, not trusting" items={[["35", "RBI requirements, each with its paragraph number"], ["11", "questions behind each suggested tier"], ["0", "tiers set without a person"]]} />
        </div>
      </section>

      <section className="hx-s ink pt160 pb128" aria-label="The four parts">
        <div className="hx-w">
          <SplitHead strong="Four parts, one record." soft="Change an entry once, and the tracker and the Board report follow." className="hx-mute" />
          <AltRows items={NBFC_FEATS.map((f) => ({ title: f.title, body: f.lead, href: `/solutions/nbfc#${f.id}`, tone: f.tone, view: f.view }))} />
        </div>
      </section>

      <OfflineSection />

      <section className="hx-s ink pt96 pb160" aria-label="What goes in and comes out">
        <div className="hx-w">
          <ToolLists title="What goes in, and what comes out" lists={[
            { h: "Goes in:", items: [["Your model list", "Excel or CSV"], ["Models added by hand", "Web app"], ["Your limits and weights", "Settings"], ["Loan system connections", "Coming later"]] },
            { h: "Comes out:", items: [["Missing fields for each entry", "On screen"], ["Risk tier decisions", "On screen"], ["RBI gaps, by paragraph", "On screen"], ["Board report", "PDF"]] },
          ]} />
        </div>
      </section>

      <section className="hx-s ink2 grain pt128 pb128" aria-label="Security">
        <div className="hx-w"><Controls title="A Record You Can Stand Behind" body={NBFC_CONTROLS_BODY} items={NBFC_CONTROLS} /></div>
      </section>
    </HxShell>
  );
}
