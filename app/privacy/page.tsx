import type { Metadata, Viewport } from "next";
import "../landing.css";
import "../start.css";
import "../site.css";
import Link from "next/link";
import { SiteShell, PageHero } from "@/components/marketing/site/Site";
import { LEGAL, pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/privacy",
  title: "Privacy policy",
  description: "What Fortheon collects through this website, its work for lenders and Halvor, why, and your choices.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Entity, address and contact come from LEGAL in lib/site.ts.
export default function PrivacyPage() {
  return (
    <SiteShell>
      <PageHero
        kicker="Legal"
        title={<>Privacy <em>policy.</em></>}
        lead={<>What we collect, why, and the choices you have.<span className="lg-meta">Last updated {LEGAL.lastUpdated}</span></>}
      />
      <section className="f f-light lg" aria-label="Privacy policy">
        <div className="f-wrap">
          <div className="lg-body">
            <h2>Who we are</h2>
            <p>Halvor is made by <strong>{LEGAL.entityName}</strong>{LEGAL.address ? `, ${LEGAL.address}` : null}. This policy covers this website, the readiness packs and model risk reviews we prepare for lenders, and the Halvor software.</p>

            <h2>What we collect</h2>
            <p><strong>When you write to us:</strong> your name, email address, company, role and what you tell us in the message.</p>
            <p><strong>When we work for you:</strong> facts about your models, such as their names, owners, vendors, risk tiers and validation dates, and the documents you choose to send. We ask you not to send loan or customer records.</p>
            <p><strong>When you use Halvor online:</strong> your account details and the records you add. When you run the offline version, those records stay on your own machine and do not reach us.</p>
            <p><strong>When you visit this website:</strong> our hosting provider receives your IP address and browser type, as any website does, to deliver the pages and keep them secure.</p>

            <h2>How we use it</h2>
            <ul>
              <li>To answer you and to agree the work</li>
              <li>To prepare your readiness pack or review</li>
              <li>To run your Halvor account, if you have one, and keep it secure</li>
              <li>To send invoices and messages about the work</li>
            </ul>
            <p>We do not sell or rent your data, and we do not use your records to train AI models.</p>

            <h2>Who else handles it</h2>
            <p>Companies that provide our email, hosting and database handle data for us so that we can do the work. Ask us for the current list. We may also have to share data where the law requires it.</p>

            <h2>How long we keep it</h2>
            <p>We keep your messages and records while we work with you. When you ask us to delete them we do so within 90 days, except for records the law says we must keep, such as tax and accounting records.</p>

            <h2>Your rights</h2>
            <p>You can ask us to show you the personal data we hold about you, correct it, delete it, or stop using it for something you had agreed to. You can also complain to your data protection authority.</p>
            <p>Email <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. We respond within 30 days.</p>

            <h2>Changes to this policy</h2>
            <p>We will post changes here with a new date, and email the lenders we work with before a change that matters to them.</p>

            <h2>Contact</h2>
            <div className="lg-notice">
              <strong>{LEGAL.entityName}</strong><br/>
              {LEGAL.address && <>{LEGAL.address}<br/></>}
              <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
