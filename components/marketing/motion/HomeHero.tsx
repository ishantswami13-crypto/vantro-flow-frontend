import Link from "next/link";
import { Silk } from "./Silk";
import StarlaneMark from "@/components/brand/StarlaneMark";
import StarlaneWordmark from "@/components/brand/StarlaneWordmark";
import { HeroDashboard } from "@/components/marketing/hx/HeroDashboard";

// The homepage hero: the headline over a flowing silk light field, with the
// Command Center rising from below in a glass frame. On load the field
// unfurls, the headline settles word by word, then the dashboard rises.

// Enterprise facts, each a control that exists today (see /security).
const ENT: Array<[string, string]> = [
  ["Read-only by design", "Nothing in your ledgers is created, changed or deleted"],
  ["A person approves", "Every outbound action waits for approval and runs once"],
  ["Append-only audit trail", "Who decided, when, and the values before and after"],
  ["Every figure sourced", "Labelled fact, calculation, assumption or estimate"],
];

const WORDS = ["Run", "Finance", "on", "Agents", "That", "Show", "Their", "Work"];

export function HomeHero() {
  return (
    <section className="hx-s mo-hh" data-nav-theme="light" aria-labelledby="hh-h">
      <div className="mo-hh-bg" aria-hidden="true"><Silk /><span className="mo-hh-grain" /></div>
      <div className="hx-w mo-hh-in">
       <div className="mo-hh-slab">
        <div className="mo-hh-logo">
          <span className="mo-hh-glass"><StarlaneMark variant="chrome" size={44} /><i /></span>
          <StarlaneWordmark height={34} title="Starlane" className="mo-hh-wm" />
        </div>
        <h1 id="hh-h" className="mo-hh-h">
          {WORDS.map((w, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{w}</span>).flatMap((el, i) => (i ? [" ", el] : [el]))}
        </h1>
        <p className="mo-hh-lead">Finance teams and owners use Starlane to see what changed overnight, what it puts at risk and what to do, with the evidence behind every figure.</p>
        <div className="mo-hh-acts">
          <Link href="/access" className="mo-hh-btn solid">Request a Demo</Link>
          <a href="#how-h" className="mo-hh-btn glass">See how it works</a>
        </div>
       </div>
        <div className="mo-hh-ent">
          <p className="mo-hh-ent-h">Built for enterprise finance</p>
          <ul>
            {ENT.map(([b, t]) => <li key={b}><b>{b}</b><span>{t}</span></li>)}
          </ul>
        </div>
      </div>
      <div className="hx-w mo-hh-media">
        <div className="mo-hh-frame">
          <div className="hx-panel hero hd-host"><HeroDashboard /></div>
        </div>
      </div>
    </section>
  );
}
