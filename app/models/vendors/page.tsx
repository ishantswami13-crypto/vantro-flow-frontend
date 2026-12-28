"use client";

// Vendors and partners: the companies behind the models, what each one still
// has to send, and a Word file with the questions for it.

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine, Labelled, LoadProblem, ModelsShell, TierTag } from "@/components/models/ui";
import { can, count, day, modelsApi, useOverview, type Vendor, type Vendors } from "@/lib/modelInventory";

const KEY = ["model-inventory-vendors"];

export default function VendorsPage() {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.vendors, retry: 1 });
  const editor = can(useOverview().data?.access, "Editor");
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const d = q.data;
  const put = (r: Vendors) => { qc.setQueryData(KEY, r); qc.invalidateQueries({ queryKey: ["model-inventory"], exact: true }); };
  return (
    <ModelsShell title="Vendors and partners" note="You answer for the models you buy, too. See what each company has sent you, and ask for the rest."
      actions={editor && d && !adding ? <button type="button" className="sp-btn" onClick={() => setAdding(true)}>Add a company</button> : undefined}>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {d && adding && (
        <section className="mi-card" aria-label="Add a company">
          <h2 className="mi-h2">Add a company</h2>
          <QuickForm submit="Add" fields={[{ key: "name", label: "Name", required: true, length: 200 }, { key: "role", label: "What it is", type: "choice", options: d.roles, required: true }]} onCancel={() => setAdding(false)}
            onSubmit={async (v) => { const r = await modelsApi.addVendor(v); put(r); setAdding(false); setOpen(r.id); }} />
        </section>
      )}
      {d && d.vendors.length === 0 && !adding && <section className="mi-card"><p className="mi-text">No vendor is named in your inventory yet. Fill in &quot;Vendor and underlying model&quot; on a model that you bought, and the company appears here.</p></section>}
      {d && d.vendors.length > 0 && (
        <div className="mi-table">
          {d.vendors.map((v) => <Row key={v.key} v={v} d={d} editor={editor} open={open === v.key} onToggle={() => setOpen(open === v.key ? null : v.key)} put={put} onKept={setOpen} />)}
        </div>
      )}
    </ModelsShell>
  );
}

function Row({ v, d, editor, open, onToggle, put, onKept }: { v: Vendor; d: Vendors; editor: boolean; open: boolean; onToggle: () => void; put: (r: Vendors) => void; onKept: (id: string | null) => void }) {
  const over = v.share > d.limit + 1e-9;
  return (
    <div className="mi-gap">
      <button type="button" className="mi-vendor" aria-expanded={open} onClick={onToggle}>
        <span className="min-w-0"><span className="mi-name">{v.name}</span><span className="mi-sub">{[v.role, count(v.models.length, "model")].filter(Boolean).join(" · ")}</span></span>
        <span className={over ? "mi-bad" : undefined}>{Math.round(v.share * 100)}% of live models</span>
        <span>{v.received} of {d.items.length} received</span>
      </button>
      {open && <Open v={v} d={d} editor={editor} put={put} onKept={onKept} />}
    </div>
  );
}

function Open({ v, d, editor, put, onKept }: { v: Vendor; d: Vendors; editor: boolean; put: (r: Vendors) => void; onKept: (id: string | null) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const keep = () => run(async () => { const r = await modelsApi.addVendor({ name: v.name, covers: v.covers }); put(r); onKept(r.id); });
  // Another way of writing the same company: only names without a record of their own.
  const same = d.vendors.filter((x) => !x.id && x.key !== v.key);
  return (
    <div className="mi-vendor-open">
      {v.points.length > 0 && <><h3 className="mi-h3" style={{ marginBottom: 4 }}>What to do</h3><ul className="mi-todo">{v.points.map((x) => <li key={x}><span>{x}</span></li>)}</ul></>}
      <h3 className="mi-h3" style={{ margin: "16px 0 8px" }}>Models</h3>
      {v.models.length === 0 && <p className="mi-soft">No model names this company yet.</p>}
      {v.models.map((m) => <p key={m.id} className="mi-row" style={{ justifyContent: "flex-start", padding: "5px 0" }}><Link href={`/models/${m.id}`} className="sp-link">{m.name}</Link><TierTag tier={m.tier} /><span className="mi-soft">{m.status}</span></p>)}
      {v.fed.length > 0 && <><h3 className="mi-h3" style={{ margin: "16px 0 8px" }}>Models that take a result from it</h3>{v.fed.map((m) => <p key={m.id} className="mi-row" style={{ justifyContent: "flex-start", padding: "5px 0" }}><Link href={`/models/${m.id}`} className="sp-link">{m.name}</Link><TierTag tier={m.tier} /><span className="mi-soft">{m.model_ref}</span></p>)}</>}
      <ErrorLine>{err}</ErrorLine>
      {!v.id && editor && <div className="mi-buttons"><button type="button" className="sp-go" disabled={busy} onClick={keep}>{busy ? "Saving…" : "Keep track of what it sends"}</button></div>}
      {v.id && (
        <>
          <h3 className="mi-h3" style={{ margin: "20px 0 8px" }}>What we need from it</h3>
          {d.items.map((i) => <Item key={`${i.key}-${v.items[i.key]?.status}-${v.items[i.key]?.on}-${v.items[i.key]?.note}`} item={i} v={v} d={d} editor={editor} put={put} />)}
          <div className="mi-buttons">
            <button type="button" className="sp-go" disabled={busy} onClick={() => run(() => modelsApi.vendorQuestions(v.id!))}>Questions to send (Word)</button>
            {editor && !edit && <button type="button" className="sp-btn" onClick={() => setEdit(true)}>Edit the company</button>}
          </div>
          <p className="mi-soft" style={{ marginTop: 8 }}>The file asks for what is not marked as received. Halvor does not send it.</p>
          {!edit && (v.contact || v.note) && <p className="mi-text" style={{ marginTop: 10, whiteSpace: "pre-line" }}>{[v.contact && `Contact: ${v.contact}`, v.note].filter(Boolean).join("\n")}</p>}
          {edit && (
            <QuickForm submit="Save" onCancel={() => setEdit(false)} start={{ name: v.name, role: v.role || "", contact: v.contact || "", note: v.note || "" }}
              onSubmit={async ({ also, ...b }) => { const more = same.find((x) => x.name === also); put(await modelsApi.updateVendor(v.id!, { ...b, ...(more ? { covers: [...v.covers, ...more.covers] } : {}) })); setEdit(false); }}
              fields={[{ key: "name", label: "Name", required: true, length: 200 }, { key: "role", label: "What it is", type: "choice", options: d.roles, required: true }, { key: "contact", label: "Contact" },
                ...(same.length ? [{ key: "also", label: "Also written as", type: "choice" as const, options: same.map((x) => x.name), hint: "Joins another spelling of the same company, so its models count together." }] : []), { key: "note", label: "Notes", type: "long", wide: true }]}>
              {v.models.length === 0 || v.received === 0 ? <button type="button" className="sp-link" style={{ marginTop: 12 }} disabled={busy} onClick={() => run(async () => { put(await modelsApi.removeVendor(v.id!)); onKept(null); })}>Remove this record. Its models stay.</button> : null}
            </QuickForm>
          )}
        </>
      )}
    </div>
  );
}

function Item({ item, v, d, editor, put }: { item: Vendors["items"][number]; v: Vendor; d: Vendors; editor: boolean; put: (r: Vendors) => void }) {
  const now = v.items[item.key];
  const [f, setF] = useState({ status: now?.status || "Not asked", on: now?.on || d.today, note: now?.note || "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const none = f.status === "Not asked";
  const changed = f.status !== (now?.status || "Not asked") || (!none && (f.on !== now?.on || f.note !== (now?.note || "")));
  const save = async () => { setBusy(true); setErr(null); try { put(await modelsApi.updateVendor(v.id!, { items: { [item.key]: f } })); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return (
    <div className="mi-ask-row" role="group" aria-label={item.name}>
      <span><span className="mi-ask">{item.name}</span><span className="mi-sub">{item.paragraph.includes(",") ? "Paragraphs" : "Paragraph"} {item.paragraph}</span></span>
      {editor ? (
        <>
          <Labelled label="Status">{(id) => <select id={id} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{d.statuses.map((s) => <option key={s}>{s}</option>)}</select>}</Labelled>
          {!none && <Labelled label={`${f.status} on`}>{(id) => <input id={id} type="date" max={d.today} value={f.on} onChange={(e) => setF({ ...f, on: e.target.value })} />}</Labelled>}
          {!none && <Labelled label="Note, or where the file is">{(id) => <input id={id} value={f.note} maxLength={1000} onChange={(e) => setF({ ...f, note: e.target.value })} />}</Labelled>}
          {changed && <button type="button" className="sp-go" disabled={busy || (!none && !f.on)} onClick={save}>{busy ? "Saving…" : "Save"}</button>}
          <ErrorLine>{err}</ErrorLine>
        </>
      ) : <span className="mi-text">{now ? `${now.status}, ${day(now.on)}${now.note ? `. ${now.note}` : ""}` : "Not asked"}</span>}
    </div>
  );
}
