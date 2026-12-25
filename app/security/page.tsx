import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell } from "@/components/marketing/hx/Shell";
import { Hero, IconCards, Controls, Faq, Cards } from "@/components/marketing/hx/Blocks";
import { CONTROLS } from "@/components/marketing/hx/data";

export const metadata: Metadata = pageMetadata({
  path: "/security",
  title: "Security and control",
  description:
    "The controls Halvor has today, stated plainly: read-only connections, an approval queue, actions that run at most once, an append-only audit trail, and what it does not claim.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Only controls that exist in the product and backend today. Anything not yet
// achieved (certifications, audits, uptime commitments) is said to be absent,
// not implied.

const PROTECTION: Array<[string, string, string]> = [
  ["eye", "Read-only by design", "TallyPrime is read through export only. Each desktop bridge device has its own credential, which you can revoke. Nothing in your books is created, changed or deleted."],
  ["check", "A person decides", "Proposed actions wait in an approval queue. Opening an approval link changes nothing; you confirm with a button on the page, and higher-risk action types always need approval."],
  ["stop", "Hard limits", "Halvor is blocked from marking payments received, changing amounts or deleting records, whatever it is asked."],
  ["once", "Runs at most once", "Each approved action is claimed atomically and runs at most once. The message text you approve is the text that is sent."],
  ["log", "Append-only audit trail", "Who decided, when, and the values before and after, in a log that is only ever added to."],
  ["lock", "Scoped and hashed", "Every request is scoped to the signed-in account; one account is one business. Passwords are hashed with bcrypt and sign-in is rate-limited."],
];

const FAQ: Array<[string, string]> = [
  ["Is the model inventory for NBFCs live?", "Not yet. It is a draft, tested with a made-up lender. In it, tier decisions and history can be added to but not edited, and every request is limited to your account."],
  ["Does Halvor connect to our loan system or run our models?", "No. You import a list or type it in. Halvor does not run your models, change them or make lending decisions."],
  ["Does Halvor change anything in my accounting system?", "No. Connections are read-only. TallyPrime is read through export only, and each bridge device has its own credential, which you can revoke."],
  ["Will Halvor message my customers or suppliers?", "Not unless outbound messaging is enabled for your account, and then only with text a person has approved, sent once."],
  ["Are the figures made up by AI?", "No language model produces the figures. They come from your records, simple calculations and simulations you can inspect, each labelled fact, calculation, assumption or estimate."],
  ["Who can see my data?", "Every request is scoped to your account, and one account is one business."],
  ["How is the site and app protected in transit?", "HTTPS with HTTP Strict Transport Security, standard security headers, and a content security policy on the web app."],
  ["Does Halvor hold SOC 2 or ISO 27001?", "No. Fortheon, the company behind Halvor, does not hold third-party certifications and does not claim compliance with frameworks it has not been assessed against."],
  ["Do you support SSO and multi-user organisations?", "Not yet. Multi-user organisations and single sign-on are not supported today."],
  ["Is there a bug bounty?", "There is no bug bounty programme. Please report vulnerabilities privately, as described below."],
];

export default function SecurityPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/security", "Security and control")} />
      <Hero variant="stack" kicker="Security" title="For the Records Your Board Relies On" lead="Halvor keeps a record of your models and leaves every decision to a person. This page lists the controls that exist, and the ones that do not." cta={["#claims", "What We Do Not Claim"]} />

      <section id="controls" className="hx-s pt128 pb128" aria-labelledby="prot-h">
        <div className="hx-w">
          <h2 id="prot-h" className="hx-h2 hx-r">Protection in Place Today</h2>
          <IconCards items={PROTECTION} />
        </div>
      </section>

      <section id="flow" className="hx-s ink2 grain pt128 pb128" aria-label="Controls">
        <div className="hx-w">
          <Controls
            title="Controls built in, not bolted on"
            body="Halvor recommends and a person decides. Each proposed action passes a policy check, waits for approval, runs once and is recorded, in that order."
            href="#disclosure" cta="Report a Vulnerability"
            items={CONTROLS}
          />
        </div>
      </section>

      <section id="claims" className="hx-s alt pt128 pb128" aria-label="Questions">
        <div className="hx-w">
          <Faq
            title="Security Is Stated Plainly, Including What Is Absent"
            body="We would rather lose a deal than imply something exists. Fortheon, the company behind Halvor, does not hold certifications, does not support SSO yet and has no bug bounty programme. The model inventory is a draft; the other controls listed on this page are in the product today."
            href="/privacy" cta="Read the Privacy Policy"
            items={FAQ}
          />
        </div>
      </section>

      <section id="disclosure" className="hx-s pt128 pb128" aria-labelledby="disc-h">
        <div className="hx-w">
          <div className="hx-2" style={{ marginBottom: "calc(48px * var(--s))" }}>
            <h2 id="disc-h" className="hx-d3 hx-r">Report a Vulnerability</h2>
            <p className="hx-b1 hx-r">Please report it privately before disclosing it. Write to <a href="mailto:ishantswami13@gmail.com?subject=Security%20disclosure" style={{ textDecoration: "underline" }}>ishantswami13@gmail.com</a> with the subject “Security disclosure”. <Link href="/privacy" className="hx-arrow">Privacy policy <i>→</i></Link></p>
          </div>
          <Cards items={[
            { href: "/company", title: "Software that shows its work: the five rules Halvor is built on", meta: "Company", tone: "night", art: "Five rules the product is built on", tag: "Principles" },
            { href: "/solutions/nbfc", title: "Model risk for NBFCs: the list, the tiers, the RBI gaps and the Board report", meta: "NBFCs", tone: "moss", art: "Every model on one list", tag: "NBFCs" },
          ]} />
        </div>
      </section>
    </HxShell>
  );
}
