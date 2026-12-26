"use client";

import { useState } from "react";
import { FiArrowRight, FiEye, FiEyeOff } from "react-icons/fi";
import { AuthError, AuthHead, Spinner } from "@/components/auth/AuthShell";

// Offline Halvor on one person's own PC. Its launcher answers this address, not
// the API; on a server it always says that nothing is open.
const PATH = "/backend/first-account";
const NONE = { pc: false, open: false };

export const firstAccount = (): Promise<{ pc: boolean; open: boolean }> =>
  fetch(PATH, { cache: "no-store" }).then((r) => (r.ok ? r.json() : NONE)).catch(() => NONE);

export function FirstAccount({ onMade, onTaken }: { onMade: (f: { email: string; password: string }) => Promise<void>; onTaken: () => void }) {
  const [f, setF] = useState({ company: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setError(""); };

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password.length < 12) { setError("Use a password of at least 12 characters."); return; }
    setError(""); setBusy(true);
    let made = false;
    try {
      const r = await fetch(PATH, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const said = await r.json().catch(() => ({}));
      if (r.status === 409) { onTaken(); return; }
      if (!r.ok) throw new Error(said.error || "That did not work. Try again.");
      made = true;
      await onMade({ email: f.email.trim(), password: f.password });
    } catch (x) {
      if (made) onTaken(); // the account is there, so the sign-in form is the way on
      else setError(x instanceof TypeError ? "Halvor did not answer. Close it, open it and try again." : (x as Error).message);
    } finally { setBusy(false); }
  };

  return (
    <>
      <AuthHead title="Create your account" lead="It stays on this computer, and so does everything you add." />
      {error && <AuthError>{error}</AuthError>}
      <form className="sl-auth-form" onSubmit={go}>
        <div className="sl-field">
          <label htmlFor="company">Company name</label>
          <div className="sl-input-wrap"><input id="company" className="sl-input" autoFocus required maxLength={200} autoComplete="organization" value={f.company} onChange={set("company")} /></div>
        </div>
        <div className="sl-field">
          <label htmlFor="email">Email</label>
          <div className="sl-input-wrap"><input id="email" className="sl-input" type="email" required autoComplete="email" placeholder="you@company.com" value={f.email} onChange={set("email")} /></div>
        </div>
        <div className="sl-field">
          <label htmlFor="password">Password, at least 12 characters</label>
          <div className="sl-input-wrap">
            <input id="password" className="sl-input has-btn" type={show ? "text" : "password"} required autoComplete="new-password" value={f.password} onChange={set("password")} />
            <button type="button" className="sl-eye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <FiEyeOff size={15} /> : <FiEye size={15} />}</button>
          </div>
        </div>
        <button type="submit" className="sl-btn" disabled={busy}>{busy ? <><Spinner /> Creating…</> : <>Create account <FiArrowRight size={16} /></>}</button>
      </form>
    </>
  );
}
