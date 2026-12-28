"use client";

// Who signed in, from where, and which tries failed. Only an Admin sees it.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorLine, LoadProblem } from "@/components/models/ui";
import { count, modelsApi } from "@/lib/modelInventory";

const WORD: Record<string, string> = {
  signed_in: "Signed in", wrong_password: "Wrong password", wrong_code: "Wrong sign-in code", signed_out: "Signed out", password_changed: "Changed the password", password_reset: "Password reset",
  code_on: "Turned the sign-in code on", code_off: "Turned the sign-in code off", file_downloaded: "Downloaded",
};
const FAILED = new Set(["wrong_password", "wrong_code"]);

export function SignInsCard() {
  const q = useQuery({ queryKey: ["model-inventory", "sign-ins"], queryFn: modelsApi.signIns, retry: 1 });
  const [all, setAll] = useState(false);
  const [failed, setFailed] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (q.isError) return <LoadProblem error={q.error} retry={() => q.refetch()} />;
  const lines = (q.data?.lines || []).filter((l) => !failed || FAILED.has(l.what));
  const save = async () => { setErr(null); try { await modelsApi.downloadSignIns(); } catch (e) { setErr((e as Error).message); } };
  return (
    <section className="mi-card" aria-labelledby="mi-si-h">
      <div className="mi-row"><h2 id="mi-si-h" className="mi-h2">Sign-ins and downloads</h2>{!!q.data?.total && <button type="button" className="sp-btn" onClick={save}>Download the list</button>}</div>
      <p className="mi-text" style={{ marginTop: 10 }}>Each sign-in, each wrong password and each proof file somebody took out. Reports that people make are in the history. Only an Admin sees this list.</p>
      {q.isLoading && <p className="mi-soft" role="status">Loading…</p>}
      {q.data && !q.data.total && <p className="mi-soft" style={{ marginTop: 10 }}>Nothing yet. The list starts with the next sign-in.</p>}
      {!!q.data?.total && (
        <>
          <label className="mi-soft" style={{ display: "inline-flex", gap: 8, alignItems: "center", marginTop: 10 }}><input type="checkbox" checked={failed} onChange={(e) => setFailed(e.target.checked)} />Only failed tries</label>
          <ul className="mi-hist" style={{ marginTop: 6 }}>
            {(all ? lines : lines.slice(0, 6)).map((l, i) => (
              <li key={i} style={{ overflowWrap: "anywhere" }}>{WORD[l.what] || l.what}{l.detail ? ` ${l.detail}` : ""}: {l.email || "an account that is gone"}<span className="mi-sub">{[l.at.slice(0, 16), l.device, l.ip && `address ${l.ip}`].filter(Boolean).join(". ")}</span></li>
            ))}
          </ul>
          {failed && !lines.length && <p className="mi-soft">No failed tries among the latest {q.data.lines.length} lines.</p>}
          {lines.length > 6 && !all && <button type="button" className="sp-link" onClick={() => setAll(true)}>Show {lines.length}</button>}
          {all && q.data.total > q.data.lines.length && <p className="mi-soft">These are the latest {q.data.lines.length} of {count(q.data.total, "line")}. The download has them all.</p>}
        </>
      )}
      <ErrorLine>{err}</ErrorLine>
    </section>
  );
}
