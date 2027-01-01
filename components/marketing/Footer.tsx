import { SITE_ONLY } from "@/lib/site";
import Link from "next/link";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";

// Public footer. tone="dark" continues a dark closing section into the footer.
// It ends on the wordmark at full measure, cut by the page edge: the last thing
// a visitor sees is the name.
const COLS: Array<{ h: string; links: Array<[string, string]> }> = [
  { h: "Product", links: [["/platform", "Overview"], ["/solutions/nbfc#inventory", "Model inventory"], ["/solutions/nbfc#tier", "Risk tiers"], ["/solutions/nbfc#gaps", "RBI gap tracker"], ["/solutions/nbfc#board", "Board report"]] },
  { h: "Platform", links: [["/solutions/nbfc", "Halvor for NBFCs"], ["/security", "Security and control"], ["/readiness-pack", "Readiness pack"], ["/pricing", "Pricing"]] },
  { h: "Company", links: [["/company", "About Fortheon"], ["/access", "Talk to us"], ...(SITE_ONLY ? [] : [["/login", "Sign in"] as [string, string]])] },
  { h: "Legal", links: [["/terms", "Terms"], ["/privacy", "Privacy"], ["/security#disclosure", "Report a vulnerability"]] },
];

export function Footer({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <footer className={`sl-foot${tone === "dark" ? " sl-foot-dark" : ""}`}>
      <div className="sl-wrap" style={{ paddingTop: 72, paddingBottom: 28 }}>
        <div className="sl-footer-grid sl-footer-grid-5">
          <div>
            <Link href="/" aria-label="Halvor home" className="sl-wordmark sl-wordmark-lockup"><StarlaneWordmark height={20} title={null} /></Link>
            <p className="sl-p" style={{ marginTop: 18, maxWidth: 280 }}>Model risk for NBFCs: every model listed, every tier decided by a person.</p>
          </div>
          {COLS.map((c) => (
            <div key={c.h} className="sl-footer-col">
              <h2>{c.h}</h2>
              {c.links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            </div>
          ))}
        </div>
        <div className="sl-foot-legal">
          <span>© {new Date().getFullYear()} Fortheon</span>
          <span>Product figures on this site are illustrative, on a fictional company.</span>
        </div>
      </div>
      <div className="sl-foot-sign" aria-hidden>
        <div className="sl-wrap"><StarlaneWordmark fluid title={null} className="sl-foot-sign-mark" /></div>
      </div>
    </footer>
  );
}
