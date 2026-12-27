"use client";

// Rows of a list that look like an entry that is already here: a name spelled
// another way, or a new ID. Halvor says why it thinks so. A person says if it is
// the same one, because a wrong guess here either doubles a model or loses one.

import { count, type RowLook } from "@/lib/modelInventory";

export function SameAs({ looks, busy, go }: { looks: RowLook[]; busy: boolean; go: (said: Record<string, string>) => void }) {
  const said: Record<string, string> = Object.fromEntries(looks.filter((l) => l.said).map((l) => [l.at, l.said!])), open = looks.filter((l) => !l.said);
  const taken = (id: string, at: string) => Object.entries(said).some(([k, v]) => v === id && k !== at);
  return (
    <section className="mi-card" aria-labelledby="mi-same-h">
      <h2 id="mi-same-h" className="mi-h2">{looks.length === 1 ? "Do you have this one already?" : `Do you have these ${looks.length} already?`}</h2>
      <p className="mi-text" style={{ marginTop: 6 }}>{looks.length === 1 ? "This row looks" : "These rows look"} like an entry in your inventory. If it is the same one, the row updates that entry. If not, it comes in as a new one.</p>
      {open.length > 1 && <div className="mi-buttons" style={{ marginTop: 12 }}><button type="button" className="sp-btn" disabled={busy} onClick={() => go({ ...Object.fromEntries(open.map((l) => [l.at, "new"])), ...said })}>All {open.length} without an answer are new</button></div>}
      <ul className="mi-say">
        {looks.map((l) => (
          <li key={l.at}>
            <span className="min-w-0"><span className="mi-name">{l.name}</span><span className="mi-soft" style={{ display: "block" }}>{[l.sheet, `Row ${l.line}`, l.model_ref && `ID ${l.model_ref}`].filter(Boolean).join(", ")}</span><span className="mi-soft" style={{ display: "block", overflowWrap: "anywhere" }}>{l.like[0].because}</span></span>
            <span className="mi-say-set">
              <label className="mi-field" style={{ width: 300, maxWidth: "100%" }}><span>This row is</span>
                <select value={l.said || ""} disabled={busy} aria-label={`This row is, ${l.name}`} onChange={(e) => go({ ...said, [l.at]: e.target.value })}>
                  <option value="" disabled>Choose</option>
                  {l.like.map((x) => <option key={x.id} value={x.id} disabled={taken(x.id, l.at)}>The same as {x.model_ref}, {x.name}</option>)}
                  <option value="new">A new entry</option>
                </select></label>
            </span>
          </li>
        ))}
      </ul>
      <p className="mi-soft" role="status" style={{ marginTop: 10 }}>{open.length ? `${count(open.length, "row")} still to answer. Nothing can be saved before that.` : "All answered."}</p>
    </section>
  );
}
