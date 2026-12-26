"use client";

// Someone who was taken off a team. They are told so, and choose: join again
// with a new code, or start a list of their own.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { ErrorLine } from "@/components/models/ui";
import { modelsApi } from "@/lib/modelInventory";

/** Joining or starting changes whose inventory this is, so nothing read before may stay on screen. */
export function useFreshInventory() {
  const qc = useQueryClient(), router = useRouter();
  return async () => {
    router.push("/models");
    await qc.invalidateQueries({ predicate: (x) => /^(model-inventory|mi-demo)/.test(String(x.queryKey[0])) });
  };
}

export function FormerMember({ message, onDone }: { message: string; onDone?: () => void }) {
  const fresh = useFreshInventory();
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const done = async () => { onDone?.(); await fresh(); };
  const own = async () => { setBusy(true); setErr(null); try { await modelsApi.startOwn(); await done(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return (
    <section className="mi-card" role="alert" style={{ maxWidth: 820 }}>
      <h2 className="mi-h2">You are no longer in this team</h2>
      <p className="mi-text" style={{ marginTop: 8 }}>{message.replace(/\s*\(Error ID:[^)]*\)\s*$/, "")}</p>
      {!joining && <div className="mi-buttons"><button type="button" className="sp-go" onClick={() => setJoining(true)}>I have a new code</button><button type="button" className="sp-btn" disabled={busy} onClick={own}>{busy ? "Starting…" : "Start my own list"}</button></div>}
      {joining && <QuickForm submit="Join" busyText="Joining…" onCancel={() => setJoining(false)} fields={[{ key: "code", label: "Code", required: true, wide: true }]} onSubmit={async (b) => { await modelsApi.join(b.code); await done(); }} />}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
