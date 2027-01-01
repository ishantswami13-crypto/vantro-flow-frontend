import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { LEGAL, pageMetadata, breadcrumb } from "@/lib/site";
import { JsonLd } from "@/components/marketing/JsonLd";
import { HxShell } from "@/components/marketing/hx/Shell";
import { Hero, IconCards, Controls, Faq, Cards } from "@/components/marketing/hx/Blocks";
import { NBFC_CONTROLS } from "@/components/marketing/hx/nbfc";

export const metadata: Metadata = pageMetadata({
  path: "/security",
  title: "Security and control",
  description:
    "How Halvor protects a lender’s model records: facts about models only, a person behind every decision, a history that stays, and what we do not claim.",
});

export const viewport: Viewport = { themeColor: "#0F0E0D" };

// Controls built into Halvor's model inventory, which is launching soon. Anything
// absent (certifications, a bug bounty) is said plainly, and planned work is
// written as what we will do, never as in place.

const PROTECTION: Array<[string, string, string]> = [
  ["eye", "Facts about models only", "Halvor holds details such as owners, tiers and validation dates. It does not need loan or customer records."],
  ["people", "A person decides", "The score only suggests a risk tier. It counts once someone on your risk team approves it or changes it."],
  ["log", "History that stays", "Tier decisions are added to the record with a name, a date and a reason. Past ones are not edited."],
  ["stop", "No hold on your models", "Halvor does not run your models, change them or make lending decisions."],
  ["lock", "Scoped and hashed", "Every request is limited to the signed-in account. Passwords are hashed with bcrypt and sign-in is rate-limited."],
  ["shield", "Runs inside your network", "The offline version will run on a machine you control and send nothing outside. Launching soon."],
];

const FAQ: Array<[string, string]> = [
  ["Does Halvor connect to our loan system or run our models?", "No. You import a list or type it in. Halvor does not run your models, change them or make lending decisions."],
  ["Is AI used in the scores or reports?", "No. People type, score and approve, and simple arithmetic adds up the score."],
  ["Where will our records be kept?", "With the offline version, on your own machine, along with the backups. You choose the machine and encrypt its disk."],
  ["Who can see our records?", "Every request is limited to your account. We will give each person on your team their own sign-in."],
  ["Will you support single sign-on?", "Yes, we will add it."],
  ["Has Halvor had a security scan?", "We will run one before the platform launches."],
  ["Does Fortheon hold SOC 2 or ISO 27001?", "No. Fortheon, the company behind Halvor, holds no certifications today and does not claim to meet standards it has not been assessed against."],
  ["Does using Halvor make us compliant?", "No software can promise that. Halvor keeps the list, the decisions and the open work in one place. Your people make the judgements."],
  ["Is there a bug bounty?", "No. Please report vulnerabilities privately, as described below."],
];

export default function SecurityPage() {
  return (
    <HxShell>
      <JsonLd data={breadcrumb("/security", "Security and control")} />
      <Hero variant="stack" kicker="Security" title="For the Records Your Board Relies On" lead="Halvor keeps a record of your models and leaves every decision to a person. This page says how it is built, what we will add, and what we do not claim." cta={["#claims", "What We Do Not Claim"]} />

      <section id="controls" className="hx-s pt128 pb128" aria-labelledby="prot-h">
        <div className="hx-w">
          <h2 id="prot-h" className="hx-h2 hx-r">How Halvor Is Built</h2>
          <IconCards items={PROTECTION} />
        </div>
      </section>

      <section id="flow" className="hx-s ink2 grain pt128 pb128" aria-label="Controls">
        <div className="hx-w">
          <Controls
            title="Controls built in, not bolted on"
            body="Halvor suggests and a person decides. Each decision is recorded with a name, a date and a reason."
            href="#disclosure" cta="Report a Vulnerability"
            items={NBFC_CONTROLS}
          />
        </div>
      </section>

      <section id="claims" className="hx-s alt pt128 pb128" aria-label="Questions">
        <div className="hx-w">
          <Faq
            title="Security Is Stated Plainly, Including What Is Absent"
            body="Fortheon, the company behind Halvor, holds no certifications today. The platform is launching soon, and we say here what we will do before it does."
            href="/privacy" cta="Read the Privacy Policy"
            items={FAQ}
          />
        </div>
      </section>

      <section id="disclosure" className="hx-s pt128 pb128" aria-labelledby="disc-h">
        <div className="hx-w">
          <div className="hx-2" style={{ marginBottom: "calc(48px * var(--s))" }}>
            <h2 id="disc-h" className="hx-d3 hx-r">Report a Vulnerability</h2>
            <p className="hx-b1 hx-r">Please report it privately before disclosing it. Write to <a href={`mailto:${LEGAL.email}?subject=Security%20disclosure`} style={{ textDecoration: "underline" }}>{LEGAL.email}</a> with the subject “Security disclosure”. <Link href="/privacy" className="hx-arrow">Privacy policy <i>→</i></Link></p>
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
