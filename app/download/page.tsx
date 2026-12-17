"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ContactShell } from "@/components/marketing/hx/ContactShell";
import { accessApi, tokenFromHash, type Artifact } from "@/lib/access";

// Private setup page for approved applicants (#token=<entitlement>).
// Shows only what genuinely exists: when the Windows app is published it is
// the way to connect Tally (step 2) and the command-line bridge becomes the
// advanced option; otherwise the bridge is step 2. Apps without a published
// build are not shown as downloads. Every download is recorded server-side.

type Loaded = { company?: string; name?: string; expiresAt?: string; artifacts: Artifact[] };

export default function DownloadPage() {
  const [token, setToken] = useState("");
  const [state, setState] = useState<{ loading: boolean; data?: Loaded; error?: string; noLink?: boolean }>({ loading: true });
  const [busy, setBusy] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    const t = tokenFromHash();
    setToken(t);
    // No link at all: someone arrived from the website's navigation, not from
    // an approval email. Explain the bridge instead of showing an error.
    if (!t) { setState({ loading: false, noLink: true }); return; }
    accessApi.downloads(t)
      .then(({ status, body }) => {
        if (status === 200 && body.artifacts) setState({ loading: false, data: { company: body.company, name: body.name, expiresAt: body.expiresAt, artifacts: body.artifacts } });
        else setState({ loading: false, error: body.error || "This link is not valid." });
      })
      .catch(() => setState({ loading: false, error: "Could not reach Northmore. Check your connection and try again." }));
  }, []);

  const download = async (a: Artifact) => {
    setBusy(a.id); setDlError(null);
    try {
      const r = await accessApi.download(token, a.id);
      if (!r.ok) { setDlError(r.error); return; }
      if (r.url) { window.location.assign(r.url); return; }
      if (r.blob) {
        const href = URL.createObjectURL(r.blob);
        const link = document.createElement("a");
        link.href = href; link.download = r.filename || a.filename || a.id;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
        setDone(a.id);
      }
    } catch {
      setDlError("Download failed. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const bridge = state.data?.artifacts.find((a) => a.id === "tally-bridge");
  const windowsApp = state.data?.artifacts.find((a) => a.kind === "desktop" && a.os === "windows" && a.available);
  const otherApps = (state.data?.artifacts || []).filter((a) => (a.kind === "desktop" || a.kind === "mobile") && a.available && a !== windowsApp);

  return (
    <ContactShell title={<>Set Up<br />Northmore.</>} lead="Connect your books in a few minutes. Northmore only reads from your systems, and nothing changes without your approval." wide>
      <div>
        <span className="sl-eyebrow">Setup</span>
        {state.loading && <div aria-busy="true"><div className="sl-skeleton" style={{ height: 44, width: "60%", marginBottom: 20 }} /><div className="sl-skeleton" style={{ height: 200 }} /></div>}

        {!state.loading && state.noLink && (
          <>
            <h2 className="sl-h2">The desktop bridge connects TallyPrime to Northmore, read-only.</h2>
            <p className="sl-p" style={{ marginTop: 12 }}>
              It runs on the Windows computer that runs Tally and is available to businesses in a Northmore pilot. Approved pilots receive a private setup link by email.
            </p>
            <ol style={{ listStyle: "none", padding: 0, margin: "36px 0 0", display: "grid", gap: 16 }}>
              <li className="sl-panel">
                <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Reads, never writes</span>
                <p className="sl-p">It sends Tally only export requests over Tally’s local XML port (9000 by default). No voucher, ledger or stock item is ever created, changed or deleted.</p>
              </li>
              <li className="sl-panel">
                <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Its own credential</span>
                <p className="sl-p">Each computer is paired with its own device credential, which you can revoke at any time. Your password never leaves Northmore, and the bridge opens no inbound port.</p>
              </li>
              <li className="sl-panel">
                <span className="sl-eyebrow" style={{ marginBottom: 10 }}>You choose the company</span>
                <p className="sl-p">You pick which Tally company is shared. Everything else can come in as CSV or Excel exports.</p>
              </li>
            </ol>
            <div className="sl-hero-ctas" style={{ marginTop: 28 }}>
              <Link className="sl-btn sl-btn-solid" href="/access">Request a pilot</Link>
              <Link className="sl-link-arrow" href="/access/status">I have a setup link</Link>
            </div>
          </>
        )}

        {!state.loading && state.error && (
          <>
            <h2 className="sl-h2">This setup link can’t be used.</h2>
            <p className="sl-alert err" role="alert" style={{ marginTop: 20 }}>{state.error}</p>
            <p className="sl-p" style={{ marginTop: 16 }}>Links expire and are replaced when a new one is issued. <Link href="/access/status" style={{ textDecoration: "underline" }}>Check your application</Link> or ask us for a new link.</p>
          </>
        )}

        {!state.loading && state.data && (
          <>
            <h2 className="sl-h2">Welcome{state.data.name ? `, ${state.data.name.split(" ")[0]}` : ""}. Let’s connect {(state.data.company || "your company").replace(/\.$/, "")}.</h2>
            <p className="sl-p" style={{ marginTop: 12 }}>
              This page is private to you{state.data.expiresAt ? ` and works until ${new Date(state.data.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "long" })}` : ""}.
            </p>
            {dlError && <p className="sl-alert err" role="alert" style={{ marginTop: 20 }}>{dlError}</p>}

            <ol style={{ listStyle: "none", padding: 0, margin: "36px 0 0", display: "grid", gap: 16 }}>
              <li className="sl-panel">
                <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Step 1</span>
                <p className="sl-h3">Create your Northmore account</p>
                <p className="sl-p" style={{ marginTop: 8 }}>Use the same email address you applied with. The same account signs you in on the web{windowsApp || otherApps.length ? " and in the apps" : ""}.</p>
                <div className="sl-hero-ctas" style={{ marginTop: 16 }}><Link className="sl-btn sl-btn-solid" href="/signup">Create account</Link><Link className="sl-link-arrow" href="/login">I already have one</Link></div>
              </li>

              {windowsApp && (
                <li className="sl-panel">
                  <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Step 2, if you use TallyPrime</span>
                  <p className="sl-h3">Install Northmore for Windows on the computer that runs Tally</p>
                  <p className="sl-p" style={{ marginTop: 8 }}>
                    Sign in, choose TallyPrime, and the app finds Tally on that computer and keeps your books in sync — including when its window is closed. It only reads from Tally.
                  </p>
                  <div className="sl-hero-ctas" style={{ marginTop: 16 }}>
                    <button className="sl-btn sl-btn-solid" onClick={() => download(windowsApp)} disabled={busy === windowsApp.id} aria-busy={busy === windowsApp.id}>
                      {busy === windowsApp.id ? "Preparing…" : "Download for Windows"}
                    </button>
                  </div>
                  <p style={{ fontSize: 12, color: "var(--sl-ink-faint)", marginTop: 14 }}>Windows 10 or 11. Installs for your user only; no administrator rights needed.</p>
                </li>
              )}

              {bridge && (
                <li className="sl-panel">
                  <span className="sl-eyebrow" style={{ marginBottom: 10 }}>{windowsApp ? "Advanced: without the app" : "Step 2, if you use TallyPrime"}</span>
                  <p className="sl-h3">Install the Northmore Tally bridge</p>
                  <p className="sl-p" style={{ marginTop: 8 }}>
                    A small, read-only program for the computer that runs Tally. It reads vouchers and stock from Tally’s local export port and sends them to Northmore. {bridge.requirements}
                  </p>
                  <div className="sl-hero-ctas" style={{ marginTop: 16 }}>
                    <button className="sl-btn sl-btn-solid" onClick={() => download(bridge)} disabled={busy === bridge.id} aria-busy={busy === bridge.id}>
                      {busy === bridge.id ? "Preparing…" : `Download ${bridge.filename}`}
                    </button>
                    {done === bridge.id && <span className="sl-badge ok" role="status">Downloaded</span>}
                  </div>
                  <p style={{ fontSize: 12, color: "var(--sl-ink-faint)", marginTop: 14, wordBreak: "break-all" }}>
                    SHA-256 <span className="sl-num">{bridge.sha256}</span>{bridge.bytes ? `, ${(bridge.bytes / 1024).toFixed(0)} KB` : ""}
                  </p>
                  <details style={{ marginTop: 16 }}>
                    <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 600 }}>How pairing works</summary>
                    <ol className="sl-reasons" style={{ marginTop: 12 }}>
                      <li>In TallyPrime, enable the XML server: F1 › Settings › Connectivity, port 9000.</li>
                      <li>In Northmore, open Sources › Tally › Connect. You get a one-time pairing code that expires in 10 minutes, with the exact command to run.</li>
                      <li>Run that command in the folder where you saved the bridge. It pairs this computer with its own revocable credential — your password never leaves Northmore.</li>
                      <li>Leave <span className="sl-num">node tally-sync.mjs --watch</span> running to sync every 30 minutes.</li>
                    </ol>
                  </details>
                </li>
              )}

              <li className="sl-panel">
                <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Step 2, for any other system</span>
                <p className="sl-h3">Upload an export</p>
                <p className="sl-p" style={{ marginTop: 8 }}>Export invoices from your system as CSV or Excel and upload them from Sources after signing in. Identical files are never imported twice.</p>
              </li>

              {otherApps.length > 0 && (
                <li className="sl-panel">
                  <span className="sl-eyebrow" style={{ marginBottom: 10 }}>Apps</span>
                  <p className="sl-h3">Northmore on your other devices</p>
                  <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 10 }}>
                    {otherApps.map((a) => (
                      <li key={a.id} style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
                        <span className="sl-p" style={{ color: "var(--sl-ink)" }}>{a.name}</span>
                        <button className="sl-btn sl-btn-outline" onClick={() => download(a)} disabled={busy === a.id}>{a.kind === "mobile" ? "Get the app" : "Download"}</button>
                      </li>
                    ))}
                  </ul>
                </li>
              )}
            </ol>
          </>
        )}
      </div>
    </ContactShell>
  );
}
