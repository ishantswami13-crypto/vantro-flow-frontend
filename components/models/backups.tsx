"use client";

// The daily backup of an offline Halvor: when it last worked, that it was
// tested, and a button to make one now. The hosted app has no such route, so
// the card is only drawn in the offline build.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorLine } from "@/components/models/ui";
import { can, count, modelsApi, stamp, type Access } from "@/lib/modelInventory";
import { OFFLINE } from "@/lib/offline";

const LATE = 3 * 24 * 3600e3;
const size = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(1)} MB`);

export function Backups({ access }: { access: Access }) {
  const q = useQuery({ queryKey: ["model-inventory-backups"], queryFn: modelsApi.backups, enabled: OFFLINE, retry: 1, refetchInterval: (x) => (x.state.data?.running ? 2000 : false) });
  const [err, setErr] = useState<string | null>(null);
  const d = q.data;
  if (!OFFLINE || !d) return null;
  const late = !d.good || Date.now() - Date.parse(d.good.at) > LATE;
  const now = async () => { setErr(null); try { await modelsApi.backupNow(); await q.refetch(); } catch (e) { setErr((e as Error).message); } };
  return (
    <section className="mi-card" style={{ maxWidth: 820 }} aria-labelledby="mi-back-h">
      <div className="mi-row"><h2 id="mi-back-h" className="mi-h2">Backups</h2>{can(access, "Admin") && <button type="button" className="sp-btn" disabled={d.running} onClick={now}>{d.running ? "Backing up…" : "Back up now"}</button>}</div>
      {d.good ? (
        <p className="mi-text" style={{ marginTop: 10 }}>
          <span className={late ? "mi-bad" : undefined}>The last good backup is of {stamp(d.good.at)}{late ? ", which is too long ago" : ""}.</span> Halvor put it back into an empty database, and all {d.good.tables} tables held the same number of rows, {d.good.rows.toLocaleString("en-IN")} in total. {size(d.good.bytes)}, {count(d.kept, "backup")} kept.
        </p>
      ) : <p className="mi-text" style={{ marginTop: 10 }}>No backup yet. Halvor makes one every day that it runs, and tests it.</p>}
      {d.error && <p className="mi-text mi-bad" style={{ marginTop: 6 }}>The one of {stamp(d.at!)} did not work. {d.error}</p>}
      <p className="mi-soft" style={{ marginTop: 8 }}>These copies are on the same disk as Halvor. Keep one somewhere else too: whoever installed Halvor can save it to a file.</p>
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
