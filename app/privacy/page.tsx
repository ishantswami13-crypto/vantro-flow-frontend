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
  description: "How Fortheon collects, uses and protects your business data, and the rights you have over it.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// The legal text is unchanged; it now sits in the public site's frame.
export default function PrivacyPage() {
  return (
    <SiteShell>
      <PageHero
        kicker="Legal"
        title={<>Privacy <em>policy.</em></>}
        lead={<>How Fortheon collects, uses and protects your business data, and the rights you have over it.<span className="lg-meta">Last updated {LEGAL.lastUpdated} · Draft, to be reviewed by a qualified legal professional before paid public launch</span></>}
      />
      <section className="f f-light lg" aria-label="Privacy policy">
        <div className="f-wrap">
          <div className="lg-body">
            <h2>Who we are</h2>
            <p><strong>Fortheon</strong> is an AI-powered collections, cashflow and inventory management app for businesses, operated by {LEGAL.entityName}{LEGAL.address ? `, ${LEGAL.address}` : null}. {LEGAL.entityName} is the controller of account data and processes business data on your behalf.</p>
            <p>This policy explains what data we collect, how we use it, and what rights you have. It applies to all users of the Fortheon app.</p>

            <h2>What we collect</h2>
            <p><strong>Account information:</strong> Your name, email address, phone number and business name when you sign up.</p>
            <p><strong>Business data:</strong> Invoices, customer records, payment history, bank transaction data, and inventory levels — imported from your accounting system, spreadsheets, bank statements or entered directly. This data belongs to you.</p>
            <p><strong>Integration data:</strong> When you connect accounting, payment, messaging or other tools, we receive the minimum data necessary to run those integrations on your behalf.</p>
            <p><strong>Usage data:</strong> Pages visited, features used, session duration, and error logs. We use this to fix bugs and improve Fortheon.</p>
            <p><strong>Device data:</strong> IP address, browser type, and device identifiers — standard for any web application.</p>

            <h2>How we use your data</h2>
            <ul>
              <li>To operate Fortheon and deliver the features you&apos;ve subscribed to</li>
              <li>To send reminders to your customers on your behalf, by email or messaging (only when you enable this and approve each message)</li>
              <li>To generate your daily AI briefing and action list</li>
              <li>To detect fraud and ensure account security</li>
              <li>To send you product updates, invoices and support messages</li>
              <li>To improve Fortheon&apos;s AI models, using anonymised and aggregated data only</li>
            </ul>
            <p>We will never use your customer data to market to your customers directly. We will never sell or rent your data to any third party.</p>

            <h2>Data storage and security</h2>
            <p>Data is stored with our cloud infrastructure providers{LEGAL.dataLocation ? <>, on servers located in {LEGAL.dataLocation}</> : null}. Where data is transferred across borders, we use appropriate safeguards such as standard contractual clauses. Data is encrypted in transit using TLS 1.3 and at rest using AES-256. Full details are on our <Link href="/security">Security page</Link>.</p>

            <h2>Third-party integrations</h2>
            <p>When you connect third-party services (accounting systems, payment processors, messaging providers and others), we share only the data necessary to operate those integrations. Sub-processors include our cloud hosting and database providers, our payment processor, and messaging providers. A current list is available on request. We maintain data processing agreements with each.</p>

            <h2>Your rights</h2>
            <p>Depending on where you live, privacy laws (for example the EU and UK GDPR, or US state privacy laws such as the CCPA) give you rights over your personal data. Wherever you are, you can:</p>
            <ul>
              <li><strong>Access</strong> the personal data we hold about you</li>
              <li><strong>Correct</strong> inaccurate data</li>
              <li><strong>Delete</strong> your account and data (purged within 90 days)</li>
              <li><strong>Export</strong> your business data as CSV at any time from Fortheon settings</li>
              <li><strong>Withdraw consent</strong> for specific processing activities</li>
              <li><strong>Complain</strong> to your local data protection authority</li>
            </ul>
            <p>To exercise any of these rights, email <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. We respond within 30 days.</p>

            <h2>Data retention</h2>
            <p>We keep your data for as long as your account is active. After deletion, all personal data is purged within 90 days, except where we are legally required to retain it (for example tax and accounting records, for the period the law sets).</p>

            <h2>Children&apos;s data</h2>
            <p>Fortheon is a business tool and not intended for anyone under 18. We do not knowingly collect data from minors.</p>

            <h2>Changes to this policy</h2>
            <p>We&apos;ll notify you by email and in-app before material changes take effect. Continued use after notice constitutes acceptance.</p>

            <h2>Contact</h2>
            <div className="lg-notice">
              <strong>{LEGAL.entityName}</strong><br/>
              {LEGAL.address && <>{LEGAL.address}<br/></>}
              Legal and privacy: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a><br/>
              Response time: within 30 days
            </div>
            <p className="lg-note">This is a draft template and should be reviewed by a qualified legal professional before paid public launch.</p>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
