"use client";

// The demo lender: a bar that is always there while the demo is open, with the
// stops of a short tour. The real inventory is untouched and comes back when
// the demo is left.

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorLine } from "@/components/models/ui";
import { arrive } from "@/lib/arrive";
import { modelsApi, type Demo } from "@/lib/modelInventory";

const KEY = ["mi-demo"], STEP = "halvor_demo_step", SEEN = "halvor_demo_tour_seen";
// The tour opens by itself once. After that it waits behind a link.
const seen = () => { try { return localStorage.getItem(SEEN) === "yes"; } catch { return false; } };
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
  const router = useRouter(), pathname = usePathname();
  const [step, setStep] = useState(saved);
  const [tour, setTour] = useState(() => !seen()), [more, setMore] = useState(false);
  const next = useRef<HTMLButtonElement>(null);
  const { busy, err, run } = useSwitchDemo();
  const d = q.data;
  if (!d?.on) return null;
  const at = Math.min(step, d.tour.length - 1), s = d.tour[at], last = at === d.tour.length - 1;
  const open = (x: { href: string; at: string | null }) => { router.push(x.href + (x.at && !x.href.includes("#") ? `#${x.at}` : "")); arrive(x.at); };
  // Each page draws its own bar, so the focus is put back on the button that was pressed.
  const go = (n: number) => { setStep(n); keep(n); open(d.tour[n]); if (!d.tour[n].at) setTimeout(() => (document.querySelector<HTMLElement>("[data-tour-next]") || next.current)?.focus({ preventScroll: true }), 400); };
  const close = () => { setTour(false); try { localStorage.setItem(SEEN, "yes"); } catch { /* private window */ } };
  return (
    <section className="mi-demo" aria-label="Demo">
      <div className="mi-demo-top">
        <span><b>Demo.</b> {d.name} is made up. Your own inventory is safe.</span>
        <span className="flex gap-4">{!tour && <button type="button" className="sp-link" onClick={() => setTour(true)}>Show the tour</button>}<button type="button" className="sp-link" disabled={busy} data-leaves onClick={() => run(modelsApi.leaveDemo)}>{busy ? "Leaving…" : "Leave the demo"}</button></span>
      </div>
      {tour && (
        <div className="mi-demo-step">
          <div role="status"><h2>{at + 1} of {d.tour.length}. {s.title}{/[.?!]$/.test(s.title) ? "" : "."}</h2> <p>{s.say}</p></div>
          <div className="mi-demo-nav flex gap-4">
            <span className="mi-demo-at" aria-hidden="true">{at + 1} of {d.tour.length}</span>
            {at > 0 && <button type="button" className="sp-link" data-leaves onClick={() => go(at - 1)}>Back</button>}
            {pathname !== s.href.split("?")[0] && <button type="button" className="sp-link" data-leaves onClick={() => go(at)}>Go there</button>}
            {!last && <button ref={next} data-tour-next type="button" className="sp-link" data-leaves onClick={() => go(at + 1)}>Next</button>}
            <button type="button" className="sp-link" onClick={close}>{last ? "Finish" : "Hide the tour"}</button>
            <button type="button" className="sp-link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide the rest" : "What else can I ask?"}</button>
          </div>
        </div>
      )}
      {tour && more && <ul className="mi-demo-more">{d.more.map((x) => <li key={x.title}><button type="button" className="sp-link" data-leaves onClick={() => open(x)}>{x.title}</button></li>)}</ul>}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
