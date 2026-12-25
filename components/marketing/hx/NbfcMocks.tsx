import StarlaneMark from "@/components/brand/StarlaneMark";

// Model inventory views for the public site, drawn in HTML. The lender,
// Example Finance Limited, is invented; the figures match its sample
// inventory and gap tracker in the product (position on 24 December 2026).

const LENDER = "Example Finance Limited";

type Tone = "risk" | "warn" | "ok" | "info" | "";
const TIER: Record<string, Tone> = { High: "risk", Medium: "warn", Low: "ok" };

const MODELS: Array<[name: string, ref: string, tier: string, owner: string, note: string]> = [
  ["Personal loan application scorecard", "CR-01", "High", "Head of retail credit", "Nothing to fix"],
  ["Credit bureau score", "CR-02", "Medium", "Head of retail credit", "Vendor model"],
  ["Customer help chatbot", "CS-01", "High", "Head of customer service", "3 to fix"],
  ["Expected credit loss model", "FN-01", "High", "Chief financial officer", "Nothing to fix"],
  ["Face match at onboarding", "FR-02", "High", "Head of operations", "3 to fix"],
  ["Cash collection forecast", "OP-02", "Low", "No owner named", "Missing fields"],
];

function Side() {
  return (
    <div className="m-side">
      <div className="m-brand">Halvor <StarlaneMark variant="glyph" size={12} /></div>
      {["Model inventory", "RBI gap tracker", "Settings"].map((i, n) => <span key={i} className={n === 0 ? "on" : ""}>{i}</span>)}
      <em>Show</em>
      <span>High risk</span><span>With points to fix</span><span>With missing fields</span>
      <em>Report</em>
      <span>Board report</span>
    </div>
  );
}

function Rows({ models = MODELS }: { models?: typeof MODELS }) {
  return (
    <div className="m-rows m-models">
      <div><span>Model</span><span>Risk tier</span><span>Owner</span><span>Status</span></div>
      {models.map(([n, r, t, o, s]) => (
        <div key={r}>
          <b>{n}</b>
          <span><span className={`m-chip ${TIER[t]}`}>{t}</span></span>
          <span className={o.startsWith("No ") ? "m-gap" : ""}>{o}</span>
          <span className={/fix$|Missing/.test(s) && s !== "Nothing to fix" ? "m-gap" : ""}>{s}</span>
        </div>
      ))}
    </div>
  );
}

/** The whole inventory, as the hero view. */
export function InventoryMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock lg ${className}`} aria-hidden>
      <div className="m-app">
        <Side />
        <div className="m-main">
          <div className="m-top">
            <p className="m-title">Model inventory</p>
            <div style={{ display: "flex", gap: 6 }}><span className="m-chip">Import a list</span><span className="m-chip solid">Add a model</span></div>
          </div>
          <small style={{ color: "var(--m-3)" }}>{LENDER} · made-up lender</small>
          <div className="m-grid m-kpis">
            {[["Entries", "14"], ["High risk", "5"], ["Tiers waiting", "1"], ["With points to fix", "8"]].map(([l, v]) => (
              <div key={l} className="m-card"><small>{l}</small><p className="m-big">{v}</p></div>
            ))}
          </div>
          <Rows />
        </div>
      </div>
    </div>
  );
}

/** The list on its own, for smaller panels. */
export function ModelListMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock ${className}`} aria-hidden>
      <div className="m-main">
        <div className="m-top"><p className="m-title">Model inventory</p><span className="m-chip">14 entries</span></div>
        <Rows models={MODELS.slice(0, 5)} />
      </div>
    </div>
  );
}

/** A suggested tier, changed by a person who says why. */
export function TierMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock ${className}`} aria-hidden>
      <div className="m-main" style={{ gap: 10 }}>
        <div className="m-top"><p className="m-title">Customer help chatbot</p><span className="m-chip">CS-01</span></div>
        <div className="m-grid">
          <div className="m-card"><small>The score suggests</small><p className="m-big">Medium</p><small>46 of 100</small></div>
          <div className="m-card" style={{ background: "#F7E4DF", borderColor: "transparent" }}><small style={{ color: "#A2412F" }}>A person decided</small><p className="m-big" style={{ color: "#8A2F20" }}>High</p><small style={{ color: "#A2412F" }}>24 Dec 2026</small></div>
        </div>
        <div className="m-card"><small>Changed by Head of model risk</small><b style={{ fontWeight: 500 }}>&ldquo;It talks to customers and has never been validated.&rdquo;</b></div>
        <div className="m-top"><span className="m-chip">History kept</span><span className="m-chip">Review by 20 Sep 2027</span></div>
      </div>
    </div>
  );
}

const DECISIONS: Array<[model: string, what: string, who: string]> = [
  ["Cash collection forecast", "Approved Low", "Model risk manager, 24 Dec 2026"],
  ["Customer help chatbot", "Medium to High", "Head of model risk, 24 Dec 2026"],
  ["Collections call priority", "Approved Medium", "Head of model risk, 9 Jun 2026"],
  ["Expected credit loss model", "Approved High", "Head of model risk, 10 Apr 2026"],
];

/** Tier decisions, newest first, each with who made it. */
export function HistoryMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock ${className}`} aria-hidden>
      <div className="m-main">
        <p className="m-title">Tier decisions</p>
        <div className="m-rows m-gaps m-hist">
          {DECISIONS.map(([m, w, who]) => (
            <div key={m}><span><b>{m}</b><small>{who}</small></span><span className="m-chip">{w}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The check an administrator runs to see that the offline build is offline. */
export function OfflineMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock ${className}`} aria-hidden>
      <div className="m-main">
        <div className="m-top"><p className="m-title">Offline check</p><span className="m-chip">Your server</span></div>
        <div className="m-rows m-gaps m-hist">
          {["No network connection in the container", "Outside addresses cannot be reached", "Outside connections are refused", "No email-sending code in the build"].map((t) => (
            <div key={t}><b>{t}</b><span className="m-chip ok">Pass</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

const GAPS: Array<[para: string, ask: string, owner: string, state: string, tone: Tone]> = [
  ["Para 4", "Confirm that the guidance applies to you", "Company secretary", "Done", "ok"],
  ["Para 7(3)", "Decide what is a model and what is a fixed rule", "Head of model risk", "On time", "info"],
  ["Para 17, 19", "Give every model a tier", "Head of model risk", "On time", "info"],
  ["Para 21", "Record the owner, validator, tier and dates", "Head of model risk", "Overdue", "risk"],
  ["Para 23, 52", "Keep full documents for each model", "No owner", "Not started", ""],
];

/** The RBI guidance as a list of work, paragraph by paragraph. */
export function GapMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock ${className}`} aria-hidden>
      <div className="m-main">
        <div className="m-top"><p className="m-title">RBI gap tracker</p><span className="m-chip">1 of 35 done</span></div>
        <div className="m-rows m-gaps">
          {GAPS.map(([p, a, o, s, t]) => (
            <div key={p}><small>{p}</small><span><b>{a}</b><small className={o === "No owner" ? "m-gap" : ""}>{o}</small></span><span className={`m-chip ${t}`}>{s}</span></div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The first page of the Board report. */
export function BoardMock({ className = "" }: { className?: string }) {
  return (
    <div className={`hx-mock m-paper ${className}`} aria-hidden>
      <div className="m-main">
        <div><small style={{ color: "var(--m-3)" }}>{LENDER}</small><p className="m-title" style={{ marginTop: 4 }}>Model risk report</p><small style={{ color: "var(--m-3)" }}>For the Board committee. Position on 24 Dec 2026.</small></div>
        <div className="m-grid m-kpis">
          {[["Models", "12"], ["High risk", "5"], ["With points to fix", "8"], ["RBI actions overdue", "1"]].map(([l, v]) => (
            <div key={l} className="m-kpi"><p className="m-big">{v}</p><small>{l}</small></div>
          ))}
        </div>
        <div className="m-list">
          <b>What the committee should know</b>
          <span>1 risk tier not yet approved by the risk team.</span>
          <span>2 live models never validated.</span>
          <span>3 live AI models never passed a switch-off test.</span>
          <span>6 entries with missing fields, so the picture is not complete.</span>
        </div>
      </div>
    </div>
  );
}
