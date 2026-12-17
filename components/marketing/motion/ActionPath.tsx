// The path every action takes through Northmore, as a rail of six stages seen in
// depth. A sample reminder travels the rail and each stage lights as it passes,
// while the audit record beside it fills in line by line. Pure CSS motion; under
// reduced motion every stage is lit and the record is shown whole.
//
// Every stage describes a control that exists today (see /security#controls).

const STAGES: Array<[string, string, string]> = [
  ["Read", "Records come from your systems through read-only connections. Nothing is written back.", "Read-only"],
  ["Prepare", "An agent drafts the step, with every figure labelled fact, calculation, assumption or estimate.", "Sourced"],
  ["Check", "A policy check blocks what Northmore may never do: mark payments received, change amounts or delete records.", "Hard limits"],
  ["Approve", "A person confirms on the page. Opening an approval link changes nothing.", "Human decision"],
  ["Run once", "The approved action is claimed atomically and runs at most once, with the exact text approved.", "Idempotent"],
  ["Record", "Who decided, when, and the values before and after, in a log that is only ever added to.", "Append-only"],
];

const LOG: Array<[string, string, string]> = [
  ["09:12", "Read", "14 open invoices from the TallyPrime export"],
  ["09:13", "Prepare", "Second reminder to Arlo Freight, invoice 21 days overdue (fact)"],
  ["09:13", "Check", "Reminder allowed. No amount, status or record changed"],
  ["09:41", "Approve", "Approved by the owner on mobile"],
  ["09:41", "Run once", "Sent once, text identical to the approved draft"],
  ["09:41", "Record", "Before and after written to the audit trail"],
];

export function ActionPath() {
  return (
    <div className="mo-path">
      <div className="mo-rail-wrap" aria-hidden="true">
        <div className="mo-rail">
          <span className="mo-rail-line" />
          <span className="mo-packet"><b>Reminder</b><small>Arlo Freight · $31,900</small></span>
          {STAGES.map(([n, , tag], i) => (
            <span key={n} className="mo-node" style={{ "--i": i } as React.CSSProperties}>
              <em>{String(i + 1).padStart(2, "0")}</em>
              <b>{n}</b>
              <small>{tag}</small>
            </span>
          ))}
        </div>
      </div>

      <div className="mo-path-body">
        <ol className="mo-stages">
          {STAGES.map(([n, d], i) => (
            <li key={n} className="hx-r" style={{ "--i": i } as React.CSSProperties}>
              <span className="mo-stage-n">{String(i + 1).padStart(2, "0")}</span>
              <div><b>{n}</b><p>{d}</p></div>
            </li>
          ))}
        </ol>

        <figure className="mo-log hx-r">
          <figcaption><span>Audit record</span><small>Sample data</small></figcaption>
          <ul>
            {LOG.map(([t, s, d], i) => (
              <li key={i} style={{ "--i": i } as React.CSSProperties}>
                <time>{t}</time><b>{s}</b><span>{d}</span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </div>
  );
}
