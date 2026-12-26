"use client";

// What the lender has bought, who stands behind it and what happens to the
// records. Anything not settled yet points to the order form (lib/licence.ts).

import Link from "next/link";
import { ModelsShell } from "@/components/models/ui";
import { LICENCE as L } from "@/lib/licence";
import { OFFLINE } from "@/lib/offline";

export default function LicencePage() {
  const all: [string, string | null, string][] = [
    ["Company", L.registeredName && [L.registeredName, L.gstin && `GSTIN ${L.gstin}`].filter(Boolean).join(", "), "the registered company"],
    ["Fee", L.fee, "the fee"],
    ["How long it lasts", L.term, "how long it lasts"],
    ["Who to ask for help", L.supportContact, "who to ask for help"],
    ["How fast they answer", L.supportPromise, "how fast they answer"],
  ];
  const terms = all.filter((t) => t[1]), rest = all.filter((t) => !t[1]).map((t) => t[2]);
  return (
    <ModelsShell title="Your licence and support" note="What you have, who stands behind it, and what happens to your records.">
      <div className="mi-col" style={{ maxWidth: 820 }}>
        <section className="mi-card" aria-labelledby="lic-terms">
          <h2 id="lic-terms" className="mi-h2">The agreement</h2>
          <p className="mi-text" style={{ marginTop: 10 }}>Halvor is made and sold by {L.seller}.{rest.length > 0 && ` Your signed order form names ${rest.length > 1 ? `${rest.slice(0, -1).join(", ")} and ${rest.at(-1)}` : rest[0]}.`}</p>
          {terms.length > 0 && <dl className="mi-dl" style={{ marginTop: 16 }}>{terms.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          <p className="mi-soft" style={{ marginTop: 16 }}>If this page and your signed order form differ, the order form counts.</p>
        </section>
        <section className="mi-card" aria-labelledby="lic-in">
          <h2 id="lic-in" className="mi-h2">What is included</h2>
          <ul className="mi-hist">
            <li>One list of every model and fixed rule, with a risk tier that a person approves.</li>
            <li>Validations, findings, changes, incidents, performance and fairness checks, and switch-off tests for each model.</li>
            <li>A tracker for each requirement in the RBI guidance of 3 December 2026, tied to what your records show.</li>
            <li>Papers for your committee, your Board and an inspection, as PDF, Word and Excel files.</li>
            <li>Import from your own Excel or CSV list, and <Link href="/models/team" className="sp-link" style={{ fontSize: "inherit" }}>accounts with their own access</Link> for your team.</li>
          </ul>
        </section>
        <section className="mi-card" aria-labelledby="lic-out">
          <h2 id="lic-out" className="mi-h2">What is not included</h2>
          <ul className="mi-hist">
            <li>Legal advice. Filling in Halvor does not by itself make a lender compliant.</li>
            <li>Validating your models. Halvor records and checks the work, and your validators do it.</li>
            <li>Single sign-on with your company account. A sign-in code from an authenticator app is included.</li>
          </ul>
        </section>
        <section className="mi-card" aria-labelledby="lic-data">
          <h2 id="lic-data" className="mi-h2">Your records</h2>
          <ul className="mi-hist">
            {OFFLINE && <li>They stay on the computer that Halvor runs on. This version needs no internet, and Fortheon cannot see them.</li>}
            {OFFLINE && <li>Backing them up is your job. Your IT team can make a copy with one command, which is in the installation guide.</li>}
            <li>You can take a complete copy at any time, or erase everything and keep a record that you did, from <Link href="/models/team" className="sp-link" style={{ fontSize: "inherit" }}>Team and security</Link>.</li>
          </ul>
        </section>
      </div>
    </ModelsShell>
  );
}
