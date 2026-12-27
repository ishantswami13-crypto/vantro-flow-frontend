"use client";

// Is this file the one that Halvor made, or the one that was added as proof?
// Every report, export and proof file is signed (backend lib/domain/modelInventory/signing.js).
// People outside use a web page of their own for the same check.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorLine } from "@/components/models/ui";
import { modelsApi, stamp, type FileCheck } from "@/lib/modelInventory";

function verdict(r: FileCheck): { good: boolean; title: string; text: string } {
  if (r.history === "rewritten") return { good: false, title: "The file is real, and the history in Halvor is not the one it was made from", text: "Somebody changed the history after this file was made. Run the record check and tell your security team." };
  if (r.state === "same" && r.ours) return { good: true, title: "Not changed", text: r.known?.proof ? "This is the file that was added as proof, byte for byte." : "This is the file that Halvor made, byte for byte." };
  if (r.state === "same") return { good: false, title: "Not changed, and not signed with your key", text: "It was signed by another Halvor, or by this one before it moved to another computer. Compare its key with the one you know." };
  if (r.state === "changed") return { good: false, title: "Changed", text: "The signature is real, and this is not the file that was signed. Even opening and saving it again in another program does this. Go back to the original." };
  if (r.state === "forged") return { good: false, title: "The signature does not hold", text: "Something in the signature was changed, or it was made up. Do not rely on this file." };
  if (r.known) return { good: true, title: "Halvor knows this file", text: "It is the same file, byte for byte. It is from before files were signed, so there is no signature to show to others." };
  return { good: false, title: "Halvor does not know this file", text: "It was changed, its signature was cut out, or it never came from here. Letters, templates and drafts for you to edit are not signed." };
}

export function CheckFile() {
  const [r, setR] = useState<{ name: string; r: FileCheck } | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null);
  const key = useQuery({ queryKey: ["model-inventory", "signing-key"], queryFn: modelsApi.signingKey, retry: 1, staleTime: Infinity });
  const go = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setErr(null); setR(null);
    try { setR({ name: f.name, r: await modelsApi.checkFile(f) }); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const get = async (job: () => Promise<unknown>) => { setErr(null); try { await job(); } catch (e) { setErr((e as Error).message); } };
  const v = r && verdict(r.r), says = r?.r.says, known = r?.r.known;
  return (
    <section className="mi-card" aria-labelledby="mi-fc-h">
      <div className="mi-row"><h2 id="mi-fc-h" className="mi-h2">Check a file</h2>
        <label className="sp-btn" style={{ cursor: "pointer" }}>{busy ? "Checking…" : "Choose a file"}<input type="file" className="sr-only" aria-label="File to check" disabled={busy} onChange={(e) => { void go(e.target.files?.[0]); e.target.value = ""; }} /></label></div>
      <p className="mi-text" style={{ marginTop: 10 }}>Halvor signs every report and export it makes, and every proof file you add. If anybody changes one character of it later, this check shows it.</p>
      <ErrorLine>{err}</ErrorLine>
      {r && v && (
        <div role="status" style={{ marginTop: 14 }}>
          <p className={v.good ? "mi-check is-good" : "mi-error"}>{v.title}</p>
          <p className="mi-text" style={{ marginTop: 6 }}>{v.text}</p>
          <dl className="mi-facts" style={{ marginTop: 12 }}>
            <dt>File</dt><dd>{r.name}</dd>
            {says && <><dt>What it is</dt><dd>{says.what}{says.file && says.file !== r.name ? `, made as ${says.file}` : ""}</dd><dt>Signed</dt><dd>{stamp(says.signed_at)}, for {says.lender}{says.made_up ? " (made up)" : ""}</dd>{!r.r.ours && <><dt>Its key</dt><dd className="mi-print">{says.key}</dd></>}</>}
            {known && <><dt>On record</dt><dd>{known.proof ? "Added" : "Made"} on {stamp(known.at)}{known.by ? ` from ${known.by}` : ""}</dd></>}
          </dl>
          {known?.signature && <button type="button" className="sp-link" style={{ marginTop: 10 }} onClick={() => get(() => modelsApi.downloadSignature(known.id))}>Download its signature, to send with the file</button>}
        </div>
      )}
      <h3 className="mi-h3" style={{ margin: "20px 0 6px" }}>For an auditor, a partner bank or the RBI</h3>
      <p className="mi-text">They can check a report without an account and without the internet. Send them the check page, and tell them your key another way, by phone or at a meeting.</p>
      {key.data && <code className="mi-code" style={{ display: "block", marginTop: 8 }}>{key.data.key}</code>}
      <button type="button" className="sp-btn" style={{ marginTop: 12 }} onClick={() => get(modelsApi.downloadChecker)}>Download the check page</button>
      <p className="mi-soft" style={{ marginTop: 14 }}>A signature shows a change. It cannot stop somebody from changing their own copy, and whoever controls the computer that Halvor runs on could sign another file. Each file has two signatures, Ed25519 and ML-DSA-65 (FIPS 204), which was made to resist quantum computers. It is not a digital signature under the IT Act.</p>
    </section>
  );
}
