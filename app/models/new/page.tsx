"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FormerMember } from "@/components/models/former";
import { NeedsLevel } from "@/components/models/level";
import { KindQuestions, emptyKind, signedKind, type KindDraft } from "@/components/models/kindcheck";
import { ErrorLine, FieldInput, LoadProblem, ModelsShell, SavedNames } from "@/components/models/ui";
import { can, modelsApi, useOverview, type FieldKey } from "@/lib/modelInventory";
import { keepName } from "@/lib/myName";

// Enough to put a model on the list. Its own page asks for the rest.
const FIRST: FieldKey[] = ["model_ref", "name", "kind", "status", "kind_reason", "business_area", "owner", "model_type", "source", "intended_use"];

export default function NewModelPage() {
  const q = useOverview();
  const router = useRouter();
  const qc = useQueryClient();
  const [v, setV] = useState<Partial<Record<FieldKey, string>>>({ status: "To confirm" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);

  // While the questions are open, the two fields come from the answers.
  const [kind, setKind] = useState<KindDraft | null>(null);
  const signed = kind && signedKind(kind), isRule = (kind ? kind.chosen : v.kind) === "Rule";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await modelsApi.create(signed ? { ...v, kind_check: signed } : v);
      keepName(signed?.decided_by);
      qc.invalidateQueries({ queryKey: ["model-inventory"] });
      router.push(`/models/${r.model.id}`);
    } catch (x) {
      if ((x as { code?: string }).code === "FORMER_MEMBER") setGone((x as Error).message); else setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <ModelsShell title="Add a model" tabs={false} back={{ href: "/models", label: "Model inventory" }} note="Start with what you know. You can fill in the rest on the next page, and it will show you what is missing.">
      {q.isError && <LoadProblem error={q.error} retry={() => q.refetch()} />}
      {gone && <FormerMember message={gone} />}
      {q.data && !can(q.data.access, "Editor") && <NeedsLevel access={q.data.access} need="Editor" what="add a model" />}
      {q.data && !gone && can(q.data.access, "Editor") && (
        <form onSubmit={save} className="mi-card" style={{ maxWidth: 860 }}>
          <SavedNames />
          <div className="mi-form">
            {FIRST.filter((k) => !kind || (k !== "kind" && k !== "kind_reason")).map((k) => { const f = q.data!.lists.fields.find((x) => x.key === k)!; return <FieldInput key={k} field={f} value={v[k] || ""} onChange={(x) => setV({ ...v, [k]: x })} />; })}
          </div>
          {kind ? (
            <section className="mi-decide" aria-labelledby="mi-new-kind">
              <div className="mi-row" style={{ marginBottom: 14 }}><h2 id="mi-new-kind" className="mi-h2">Is this a model?</h2><button type="button" className="sp-link" onClick={() => setKind(null)}>Leave the questions</button></div>
              <KindQuestions questions={q.data.lists.kindQuestions} value={kind} onChange={(f) => setKind((x) => x && f(x))} />
            </section>
          ) : <p className="mi-soft" style={{ marginTop: 14 }}>If it uses AI, or estimates something from data, it is a model. If it only follows a limit that a person wrote down, it is a fixed rule. <button type="button" className="sp-link" onClick={() => setKind(emptyKind())}>Not sure? Answer {q.data.lists.kindQuestions.length} short questions</button></p>}
          {v.status?.startsWith("Live") && !isRule && <p className="mi-soft" style={{ marginTop: 8 }}>{can(q.data.access, "Approver") ? "Already live is fine. It will show as live without approval until you approve it on its own page." : "It is saved as To confirm, with a request to go live. An Approver decides."}</p>}
          <div className="mi-buttons"><button type="submit" className="sp-go" disabled={busy || (!!kind && !signed) || !v.model_ref?.trim() || !v.name?.trim()}>{busy ? "Adding…" : "Add to the inventory"}</button><ErrorLine>{err}</ErrorLine></div>
        </form>
      )}
    </ModelsShell>
  );
}
