"use client";

// The sign-in code: turn it on with an authenticator app, keep the recovery
// codes, make new ones, turn it off. Used on the profile, on Team and security,
// and wherever a lender's rule stops someone who does not have it yet. The QR
// code is drawn here, so the key goes to no other service and it works offline.

import { useId, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QuickForm } from "@/components/models/forms";
import { api, type TwoStep } from "@/lib/api";
import "@/app/models/models.css";

const KEY = ["two-step"];
const words = (e: unknown) => (e as Error).message.replace(/\s*\(Error ID:[^)]*\)\s*$/, "");
const plainly = async <T,>(p: Promise<T>) => { try { return await p; } catch (e) { throw new Error(words(e)); } };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function Qr({ text }: { text: string }) {
  const { d, size } = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(text); q.make();
    const n = q.getModuleCount();
    let path = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d: path, size: n + 8 };
  }, [text]);
  return <svg className="mi-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code for your authenticator app" shapeRendering="crispEdges"><rect width={size} height={size} fill="#FFFFFF" /><path d={d} fill="#000000" /></svg>;
}

/** The ten codes, shown once. `done` is called when the person says they kept them. */
function RecoveryCodes({ codes, done }: { codes: string[]; done: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Halvor recovery codes, made on ${day(new Date().toISOString())}.\nEach one works once, instead of the code from your phone.\n\n${codes.join("\n")}\n`;
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = "halvor-recovery-codes.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return (
    <div className="mi-decide">
      <p className="mi-text"><b>Keep these recovery codes now.</b> If you lose your phone, one of them signs you in. Each works once. Halvor cannot show them again.</p>
      <ul className="mi-codes" aria-label="Recovery codes">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="mi-buttons">
        <button type="button" className="sp-btn" onClick={save}>Download them</button>
        <button type="button" className="sp-btn" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}>{copied ? "Copied" : "Copy them"}</button>
        <button type="button" className="sp-go" onClick={done}>I have kept them</button>
      </div>
    </div>
  );
}

export function TwoStepCard({ onOn, needed = false }: { onOn?: () => void; needed?: boolean }) {
  const qc = useQueryClient();
  const head = useId();
  const q = useQuery({ queryKey: KEY, queryFn: api.auth.twoStep.get, retry: 1 });
  const [doing, setDoing] = useState<"password" | "codes" | "off" | null>(null);
  const [setup, setSetup] = useState<{ key: string; link: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const s = q.data;
  const put = (x: TwoStep) => qc.setQueryData(KEY, x);
  const got = ({ recovery_codes, ...rest }: TwoStep & { recovery_codes: string[] }) => { setCodes(recovery_codes); setSetup(null); setDoing(null); put(rest); };
  const begin = async (password?: string) => { setSetup(await plainly(api.auth.twoStep.start(password))); setDoing(null); };
  const quiet = !doing && !setup && !codes;
  const oneCode = { key: "code", label: "Code from the app, or a recovery code", required: true, code: true };

  return (
    <section id="sign-in-code" className="mi-card" aria-labelledby={head}>
      <div className="mi-row">
        <h2 id={head} className="mi-h2">Sign-in code{s ? `: ${s.on ? "on" : "off"}` : ""}</h2>
        {s && !s.on && s.available && quiet && <button type="button" className={needed ? "sp-go" : "sp-btn"} onClick={() => setDoing("password")}>Turn it on</button>}
      </div>
      {!s?.on && <p className="mi-text" style={{ marginTop: 10 }}>{needed ? "Your team needs a sign-in code from everyone. Turn yours on to open the inventory. " : ""}After your password, Halvor asks for a 6-digit code from an app on your phone. Someone who learns your password then still cannot sign in.</p>}
      {s?.on && <p className="mi-text" style={{ marginTop: 10 }}>On since {day(s.since!)}. {s.recovery_left === 0 ? "You have no recovery codes left. Make new ones now." : `${s.recovery_left} ${s.recovery_left === 1 ? "recovery code" : "recovery codes"} left.`}</p>}
      {q.isError && <p role="alert" className="mi-error">{words(q.error)}</p>}
      {s && !s.on && !s.available && <p className="mi-soft" style={{ marginTop: 10 }}>It is not switched on for this server yet.</p>}

      {doing === "password" && s && <QuickForm submit="Continue" busyText="Checking…" onCancel={() => setDoing(null)} onSubmit={(v) => begin(v.password)}
        fields={s.needs_password ? [{ key: "password", label: "Your password", type: "password", required: true }] : []}>
        <p className="mi-soft" style={{ marginTop: s.needs_password ? 12 : 0 }}>You need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or Aegis.</p>
      </QuickForm>}

      {setup && (
        <div className="mi-decide">
          <div className="mi-setup">
            <Qr text={setup.link} />
            <div>
              <p className="mi-text">Open the authenticator app, add an account, and scan this picture. The app then shows a new code every 30 seconds.</p>
              <p className="mi-soft" style={{ margin: "12px 0 6px" }}>If you cannot scan it, type this key into the app:</p>
              <code className="mi-code">{setup.key.match(/.{4}/g)!.join(" ")}</code>
            </div>
          </div>
          <QuickForm submit="Turn it on" busyText="Checking…" onCancel={() => setSetup(null)} fields={[{ key: "code", label: "Code that the app shows now", required: true, code: true }]} onSubmit={async (v) => got(await plainly(api.auth.twoStep.confirm(v.code)))} />
        </div>
      )}

      {codes && <RecoveryCodes codes={codes} done={() => { setCodes(null); onOn?.(); }} />}

      {doing === "codes" && <QuickForm submit="Make new codes" busyText="Making them…" onCancel={() => setDoing(null)} fields={[oneCode]} onSubmit={async (v) => got(await plainly(api.auth.twoStep.recoveryCodes(v.code)))}><p className="mi-soft" style={{ marginTop: 12 }}>The old recovery codes stop working.</p></QuickForm>}
      {doing === "off" && s && <QuickForm submit="Turn it off" busyText="Turning it off…" onCancel={() => setDoing(null)} fields={[...(s.needs_password ? [{ key: "password", label: "Your password", type: "password" as const, required: true }] : []), oneCode]}
        onSubmit={async (v) => { put(await plainly(api.auth.twoStep.off({ password: v.password, code: v.code }))); setDoing(null); }} />}
      {s?.on && quiet && <div className="mi-buttons"><button type="button" className="sp-btn" onClick={() => setDoing("codes")}>Make new recovery codes</button><button type="button" className="sp-link" onClick={() => setDoing("off")}>Turn it off</button></div>}
      {s?.on && quiet && <p className="mi-soft" style={{ marginTop: 12 }}>Browsers where you are already signed in stay signed in until you sign out there, or for 30 days at most.</p>}
    </section>
  );
}
