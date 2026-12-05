import Link from "next/link";
import StarlaneMark from "@/components/brand/StarlaneMark";
import { AppTile } from "./AppTile";
import { iconForName } from "@/lib/registry/appIcons";

// How Starlane works with the apps a business already runs, as one picture:
// the apps on the left, Starlane in the middle, the prepared work on the right,
// joined by lines that carry light from left to right. Four numbered steps
// below say the same thing in words. Pure CSS motion; it holds still under
// reduced motion and stacks vertically on small screens.

const APPS = [
  "TallyPrime", "QuickBooks Online", "Xero", "Zoho Books",
  "Google Sheets", "Gmail", "WhatsApp Business", "Razorpay",
  "Stripe", "Shopify", "HubSpot", "SAP Business One",
];

const DOES: Array<[string, string]> = [
  ["Reads", "read-only"],
  ["Matches", "invoices, payments, bank"],
  ["Labels", "every figure"],
];

const STEPS: Array<[string, string]> = [
  ["Connect your apps", "Starlane reads from the software you already use. Connections are read-only, so nothing in your books is created, changed or deleted."],
  ["One record, every figure sourced", "Invoices, payments, promises and bank lines are matched into one record. Each figure is labelled fact, calculation, assumption or estimate."],
  ["Agents prepare the work", "Who to call first, which reminder to send and what to hold, each with the evidence behind it."],
  ["You approve, it runs once", "Nothing goes out until a person approves it. Each approved step runs at most once and is recorded."],
];

export function HowItWorks() {
  return (
    <div className="mo-how">
      <div className="mo-how-stage">
        <div className="mo-how-col mo-how-apps">
          <p className="mo-how-cap">Your apps</p>
          <ul>
            {APPS.map((n, i) => (
              <li key={n} style={{ "--i": i } as React.CSSProperties}>
                <AppTile name={n} icon={iconForName(n)} size={52} />
                <span>{n.replace(" Online", "").replace(" Business One", " B1").replace(" Business", "")}</span>
              </li>
            ))}
          </ul>
        </div>

        <svg className="mo-how-wire l" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
          {[40, 100, 150, 200, 260].map((y, i) => (
            <g key={y}>
              <path d={`M0 ${y} C 50 ${y}, 50 150, 100 150`} className="w" />
              <path d={`M0 ${y} C 50 ${y}, 50 150, 100 150`} className="f" style={{ animationDelay: `${i * -0.7}s` }} />
            </g>
          ))}
        </svg>

        <div className="mo-how-col mo-how-core">
          <div className="mo-how-disc"><StarlaneMark variant="glyph" size={58} /></div>
          <p className="mo-how-name">Starlane</p>
          <ul>
            {DOES.map(([a, b]) => <li key={a}><b>{a}</b> {b}</li>)}
          </ul>
        </div>

        <svg className="mo-how-wire r" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">
          {[60, 150, 240].map((y, i) => (
            <g key={y}>
              <path d={`M0 150 C 50 150, 50 ${y}, 100 ${y}`} className="w" />
              <path d={`M0 150 C 50 150, 50 ${y}, 100 ${y}`} className="f" style={{ animationDelay: `${i * -0.9 - 0.4}s` }} />
            </g>
          ))}
        </svg>

        <div className="mo-how-col mo-how-out">
          <p className="mo-how-cap">What you see</p>
          <div className="mo-how-card">
            <small>Who to call first</small>
            <ol><li><span>Meridian GmbH</span><b>€48,200</b></li><li><span>Arlo Freight</span><b>$31,900</b></li></ol>
          </div>
          <div className="mo-how-card">
            <small>Reminder ready</small>
            <p>Second reminder to Arlo Freight, 21 days overdue</p>
            <span className="mo-how-btns"><i className="on">Approve</i><i>Review</i></span>
          </div>
          <div className="mo-how-card">
            <small>Cash at risk</small>
            <p className="mo-how-v">$212,400</p>
            <span className="mo-how-bar"><i /></span>
          </div>
        </div>
      </div>

      <ol className="mo-how-steps">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="hx-r">
            <em>{String(i + 1).padStart(2, "0")}</em>
            <b>{t}</b>
            <p>{d}</p>
          </li>
        ))}
      </ol>
      <p className="mo-how-note">Sample data on a fictional business. Some apps connect today and others are planned: <Link href="/integrations">see each one&rsquo;s status</Link>.</p>
    </div>
  );
}
