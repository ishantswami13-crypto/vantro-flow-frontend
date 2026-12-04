import Link from "next/link";
import { preload } from "react-dom";
import StarlaneMark from "@/components/brand/StarlaneMark";
import "@/app/monolith.css";

// The frame for pages on the Monolith identity: header, page, closing band and
// footer. Pages not yet moved over keep the earlier shell (hx/Shell.tsx).

const FONTS = ["hanken-grotesk-normal-latin", "ibm-plex-mono-normal-latin"];

const NAV: Array<[string, string]> = [
  ["/platform", "Platform"],
  ["/solutions", "Solutions"],
  ["/integrations", "Integrations"],
  ["/security", "Security"],
  ["/company", "Company"],
  ["/pricing", "Pricing"],
];

const FOOT: Array<{ h: string; links: Array<[string, string]> }> = [
  { h: "Platform", links: [["/platform", "Overview"], ["/platform/agents", "Agents"], ["/platform/decisions", "Decisions"], ["/platform/memory", "Memory"], ["/platform/command-center", "Command Center"], ["/integrations", "Integrations"]] },
  { h: "Solutions", links: [["/solutions/finance-teams", "Finance teams"], ["/solutions/collections", "Collections"], ["/solutions/global-trade", "Global trade"], ["/solutions/distribution", "Distribution"], ["/solutions/manufacturing", "Manufacturing"], ["/solutions/owners", "Owners"]] },
  { h: "Trust", links: [["/security", "Security"], ["/security#claims", "What we do not claim"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/legal", "Legal"]] },
  { h: "Company", links: [["/company", "About"], ["/pilots", "Pilots"], ["/pricing", "Pricing"], ["/resources", "Resources"], ["/product", "Product guide"], ["/access", "Request a demo"]] },
];

function Header() {
  return (
    <header className="mf-top">
      <div className="mf-w mf-top-in">
        <Link href="/" className="mf-brand" aria-label="Starlane home">
          <StarlaneMark variant="glyph" size={24} />
          <span>Starlane</span>
        </Link>
        <nav className="mf-nav" aria-label="Main">
          {NAV.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>
        <div className="mf-top-cta">
          <Link href="/login" className="mf-link">Sign in</Link>
          <Link href="/access" className="mf-btn sm">Request a demo</Link>
        </div>
        <details className="mf-menu">
          <summary aria-label="Menu"><span /><span /></summary>
          <nav aria-label="Main, small screens">
            {NAV.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            <Link href="/login">Sign in</Link>
            <Link href="/access" className="mf-btn">Request a demo</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

function Footer({ cta }: { cta: string }) {
  return (
    <footer className="mf-foot">
      <div className="mf-w">
        <div className="mf-close">
          <p className="mf-d2">{cta}</p>
          <div className="mf-actions">
            <Link href="/access" className="mf-btn light">Request a demo</Link>
            <Link href="/platform" className="mf-btn ghost-light">Explore the platform</Link>
          </div>
        </div>
        <div className="mf-foot-g">
          <div className="mf-foot-mark">
            <Link href="/" aria-label="Starlane home"><StarlaneMark variant="glyph" size={30} /></Link>
            <p>© {new Date().getFullYear()} Starlane</p>
          </div>
          {FOOT.map((c) => (
            <nav key={c.h} aria-label={c.h} className="mf-foot-col">
              <h2 className="mf-mono">{c.h}</h2>
              {c.links.map(([href, label]) => <Link key={href + label} href={href}>{label}</Link>)}
            </nav>
          ))}
        </div>
        <p className="mf-fine">
          Product names and logos belong to their owners. They are shown only to say which products Starlane reads from today or plans to, and do not imply partnership or endorsement. Product views show sample data on fictional businesses.
        </p>
      </div>
    </footer>
  );
}

export function MonolithShell({ children, cta = "Bring intelligence into the way your organization already works." }: { children: React.ReactNode; cta?: string }) {
  for (const f of FONTS) preload(`/fonts/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <div className="mf">
      <a className="mf-skip" href="#main">Skip to content</a>
      <Header />
      <main id="main">{children}</main>
      <Footer cta={cta} />
    </div>
  );
}

export function StatusPill({ status, children }: { status: "live" | "early" | "soon" | "dev"; children: React.ReactNode }) {
  return <span className={`mf-pill s-${status}`}>{children}</span>;
}
