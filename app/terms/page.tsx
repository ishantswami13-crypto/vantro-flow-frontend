import type { Metadata, Viewport } from "next";
import "../landing.css";
import "../start.css";
import "../site.css";
import { SiteShell, PageHero } from "@/components/marketing/site/Site";
import { LEGAL, pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/terms",
  title: "Terms of service",
  description: "The terms for Fortheon’s work with lenders, this website and Halvor.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Entity, address, governing law and contact come from LEGAL in lib/site.ts.
export default function TermsPage() {
  return (
    <SiteShell>
      <PageHero
        kicker="Legal"
        title={<>Terms of <em>service.</em></>}
        lead={<>The terms for our work with lenders, this website and Halvor.<span className="lg-meta">Last updated {LEGAL.lastUpdated}</span></>}
      />
      <section className="f f-light lg" aria-label="Terms of service">
        <div className="f-wrap">
          <div className="lg-body">
            <h2>What these terms cover</h2>
            <p>These terms apply to this website, to the readiness packs and model risk reviews we prepare, and to the Halvor software. Halvor is made by <strong>{LEGAL.entityName}</strong>{LEGAL.address ? `, ${LEGAL.address}` : null}. If you sign an order with us and it says something different, the order comes first.</p>
            <p>If you act for a company, you confirm that you may agree to these terms for it.</p>

            <h2>What we do, and what we do not</h2>
            <p>We help lenders list their models, compare them with the RBI guidance of 3 December 2026 and plan what to do next. <strong>Our work is not legal advice, an RBI approval, a certificate or an independent validation of a model.</strong> You remain responsible for your models, your decisions and your duties to the regulator.</p>

            <h2>Prices and payment</h2>
            <p>Current prices are on our <a href="/pricing">Pricing page</a>. A price that starts with &ldquo;from&rdquo; is a starting price, and we agree the final one with you before work starts. Prices are in Indian rupees. Taxes such as GST are added where they apply.</p>
            <p>The founding price of the readiness pack is for the first two lenders who take it. The amount you pay for the pack is credited to a later yearly contract for the platform.</p>

            <h2>The platform</h2>
            <p>The yearly platform is launching soon. What we say it will do is our plan, and your order will say exactly what you get and when.</p>

            <h2>Your data</h2>
            <p>You own the records you give us. We use your records only to do the work and to run Halvor for you. Please do not send loan or customer records. Our <a href="/privacy">privacy policy</a> says more.</p>

            <h2>Using Halvor</h2>
            <p>If you have an account, keep your sign-in details safe and tell us at once at <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> if you think someone else has used it. Do not:</p>
            <ul>
              <li>copy, resell or take apart the software</li>
              <li>use it for anything unlawful</li>
              <li>add malware, or try to break or overload it</li>
            </ul>

            <h2>Our work and our software</h2>
            <p>The Halvor software, its design and its name belong to {LEGAL.entityName}. You may use them for your own company while your order lasts.</p>

            <h2>Limits</h2>
            <p>We take care over our work, but we do not promise that the website or the software will be free of errors or always available. As far as the law allows, our total liability for a claim is limited to what you paid us in the 3 months before it.</p>

            <h2>Ending</h2>
            <p>Either of us can end the arrangement as your order says. We then delete your records within 90 days, except for what the law says we must keep.</p>

            <h2>Changes to these terms</h2>
            <p>We will post changes here with a new date, and email the lenders we work with at least 14 days before a change that matters to them.</p>

            <h2>Disputes</h2>
            <p>{LEGAL.governingLaw && LEGAL.venue
              ? <>These terms are governed by the laws of {LEGAL.governingLaw}, and the courts of {LEGAL.venue} decide disputes. </>
              : <>Your order will name the governing law and the courts. </>}Before bringing a claim, email <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>, and we will respond within 10 business days.</p>

            <div className="lg-notice">
              <strong>{LEGAL.entityName}</strong><br/>
              {LEGAL.address && <>{LEGAL.address} &middot; </>}<a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
