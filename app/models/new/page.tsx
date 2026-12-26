"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ErrorLine, FieldInput, LoadProblem, ModelsShell } from "@/components/models/ui";
import { can, modelsApi, useOverview, type FieldKey } from "@/lib/modelInventory";

// Enough to put a model on the list. Its own page asks for the rest.
const FIRST: FieldKey[] = ["model_ref", "name", "kind", "status", "kind_reason", "business_area", "owner", "model_type", "source", "intended_use"];

export default function NewModelPage() {
  const q = useOverview();
  const router = useRouter();
  const qc = useQueryClient();
  const [v, setV] = useState<Partial<Record<FieldKey, string>>>({ status: "To confirm" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.create(v);
      qc.invalidateQueries({ queryKey: ["model-inventory"] });
      router.push(`/models/${r.model.id}`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  };

  return (
    <ModelsShell title="Add a model" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Start with what you know. You can fill in the rest on the next page, and it will show you what is missing.">
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {q.data && (
        <form onSubmit={save} className="mi-card" style={{ maxWidth: 860 }}>
          <div className="mi-form">
            {FIRST.map((k) => { const f = q.data!.lists.fields.find((x) => x.key === k)!; return <FieldInput key={k} field={f} value={v[k] || ""} onChange={(x) => setV({ ...v, [k]: x })} />; })}
          </div>
          <p className="mi-soft" style={{ marginTop: 14 }}>If it uses AI, or estimates something from data, it is a model. If the same inputs always give the same answer by a written rule, it is a rule. Choose Unsure if you need to find out.</p>
          {v.status?.startsWith("Live") && v.kind !== "Rule" && <p className="mi-soft" style={{ marginTop: 8 }}>{can(q.data.access, "Approver") ? "Already live is fine. It will show as live without approval until you approve it on its own page." : "It is saved as To confirm, with a request to go live. An Approver decides."}</p>}
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || !v.model_ref?.trim() || !v.name?.trim()}>{busy ? "Adding…" : "Add to the inventory"}</button><ErrorLine>{err}</ErrorLine></div>
        </form>
      )}
    </ModelsShell>
  );
}
