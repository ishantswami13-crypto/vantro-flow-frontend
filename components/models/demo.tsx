"use client";

// The demo lender: a bar that is always there while the demo is open, with the
// stops of a short tour. The real inventory is untouched and comes back when
// the demo is left.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine } from "@/components/models/ui";
import { modelsApi, type Demo } from "@/lib/modelInventory";

const KEY = ["mi-demo"], STEP = "halvor_demo_step";
const saved = () => { try { return Number(sessionStorage.getItem(STEP)) || 0; } catch { return 0; } };
const keep = (n: number) => { try { sessionStorage.setItem(STEP, String(n)); } catch { /* private window */ } };

function useSwitchDemo() {
  const qc = useQueryClient(), router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<Demo>) => {
    setBusy(true); setErr(null);
    try {
      const d = await fn();
      keep(0);
      router.push("/models");
      // Every page so far was about the other inventory, so nothing cached may stay.
      qc.removeQueries({ predicate: (x) => x.queryKey[0] === "model-inventory-gaps" || (x.queryKey[0] === "model-inventory" && x.queryKey.length > 1) });
      qc.resetQueries({ queryKey: ["model-inventory"], exact: true });
      qc.setQueryData(KEY, d);
      qc.invalidateQueries({ queryKey: ["model-inventory-status"] });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, err, run };
}

export function DemoButton({ children = "Open the demo lender" }: { children?: React.ReactNode }) {
  const { busy, err, run } = useSwitchDemo();
  return <><button type="button" className="sp-btn" disabled={busy} data-leaves onClick={() => run(modelsApi.openDemo)}>{busy ? "Preparing…" : children}</button><ErrorLine>{err}</ErrorLine></>;
}

export function DemoBar() {
  const q = useQuery({ queryKey: KEY, queryFn: modelsApi.demo, staleTime: 60000, retry: false });
  const router = useRouter();
  const [step, setStep] = useState(saved);
  const { busy, err, run } = useSwitchDemo();
  const d = q.data;
  if (!d?.on) return null;
  const at = Math.min(step, d.tour.length - 1), s = d.tour[at];
  const go = (n: number) => { setStep(n); keep(n); router.push(d.tour[n].href); };
  return (
    <section className="mi-demo" aria-label="Demo">
      <div className="mi-demo-top"><span><b>Demo.</b> {d.name} is made up. Your own inventory is safe and hidden for now.</span><button type="button" className="sp-link" disabled={busy} data-leaves onClick={() => run(modelsApi.leaveDemo)}>{busy ? "Leaving…" : "Leave the demo"}</button></div>
      <div className="mi-demo-step">
        <div role="status"><h2 className="mi-h2">{at + 1}. {s.title}</h2><p className="mi-text">{s.say}</p></div>
        <div className="flex gap-2">
          {at > 0 && <button type="button" className="sp-btn" data-leaves onClick={() => go(at - 1)}>Back</button>}
          <button type="button" className="sp-btn" data-leaves onClick={() => go(at)}>Show me</button>
          {at < d.tour.length - 1 && <button type="button" className="sp-go" data-leaves onClick={() => go(at + 1)}>Next</button>}
        </div>
      </div>
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
