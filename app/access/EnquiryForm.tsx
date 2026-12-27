"use client";
import { useState } from "react";
import Link from "next/link";
import { ContactShell } from "@/components/marketing/hx/ContactShell";
import { LEGAL } from "@/lib/site";

// Asks what a lender wants, then opens their own email app with the message
// written. Nothing is sent or stored by this page, and it says so. The same
// text stays on screen to copy, for people with no email app set up.

const OFFERS = [
  "Readiness pack, ₹75,000 one-time",
  "Full model risk review, from ₹3 lakh",
  "Yearly platform, from ₹12 lakh a year",
  "A demo first",
];

type Fields = { name: string; company: string; role: string; offer: string; models: string; notes: string };
const EMPTY: Fields = { name: "", company: "", role: "", offer: OFFERS[0], models: "", notes: "" };

function check(v: Fields): Partial<Record<keyof Fields, string>> {
  const e: Partial<Record<keyof Fields, string>> = {};
  if (v.name.trim().length < 2) e.name = "Enter your name";
  if (v.company.trim().length < 2) e.company = "Enter your company";
  return e;
}

export default function EnquiryForm() {
  const [v, setV] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [written, setWritten] = useState(false);
  const [copied, setCopied] = useState(false);

  const subject = `Halvor: ${v.offer.split(",")[0]} for ${v.company.trim() || "our company"}`;
  const body = [
    ["Name", v.name], ["Company", v.company], ["Role", v.role], ["Interested in", v.offer],
    ["Models we use", v.models], ["Anything else", v.notes],
  ].filter(([, x]) => x.trim()).map(([k, x]) => `${k}: ${x.trim()}`).join("\n");
  const mailto = `mailto:${LEGAL.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const message = `To: ${LEGAL.email}\nSubject: ${subject}\n\n${body}`;

  const set = (k: keyof Fields) => (e: { target: { value: string } }) => {
    setV((p) => ({ ...p, [k]: e.target.value }));
    setErrors((p) => ({ ...p, [k]: undefined }));
    setCopied(false);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = check(v);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(`q-${first}`)?.focus(); return; }
    setWritten(true);
    window.location.href = mailto;
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); setCopied(true); } catch { setCopied(false); }
  };

  const field = (k: keyof Fields) => ({ id: `q-${k}`, value: v[k], onChange: set(k), "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `qe-${k}` : undefined });
  const err = (k: keyof Fields) => errors[k] ? <span className="sl-err" id={`qe-${k}`}>{errors[k]}</span> : null;

  return (
    <ContactShell title={<>See Every Model<br />On One List.</>} lead="Tell us what your Non-Banking Financial Company (NBFC) needs. You can start with the readiness pack now, and the platform is launching soon.">
      <div>
        <h2 className="sl-h2">Write to us.</h2>
        <p className="sl-p" style={{ marginTop: 12, marginBottom: 28 }}>This opens your email app with the message written. Nothing is sent until you press send there.</p>
        <form onSubmit={submit} noValidate>
          <div className="sl-row2">
            <div className="sl-field"><label htmlFor="q-name">Your name</label><input className="sl-input" autoComplete="name" {...field("name")} />{err("name")}</div>
            <div className="sl-field"><label htmlFor="q-company">Company</label><input className="sl-input" autoComplete="organization" {...field("company")} />{err("company")}</div>
          </div>
          <div className="sl-row2">
            <div className="sl-field"><label htmlFor="q-role">Your role <span className="sl-hint">(optional)</span></label><input className="sl-input" autoComplete="organization-title" placeholder="Chief risk officer" {...field("role")} /></div>
            <div className="sl-field"><label htmlFor="q-offer">What would you like?</label><select className="sl-select" {...field("offer")}>{OFFERS.map((o) => <option key={o}>{o}</option>)}</select></div>
          </div>
          <div className="sl-field"><label htmlFor="q-models">Which models do you use? <span className="sl-hint">(optional)</span></label><input className="sl-input" placeholder="A loan scorecard, a bureau score, a chatbot" {...field("models")} /></div>
          <div className="sl-field"><label htmlFor="q-notes">Anything else? <span className="sl-hint">(optional)</span></label><textarea className="sl-textarea" style={{ minHeight: 84 }} {...field("notes")} /></div>
          <p className="sl-hint" style={{ fontSize: 12.5, color: "var(--sl-ink-faint)" }}>Please do not send loan or customer records. See our <Link href="/privacy" style={{ textDecoration: "underline" }}>privacy policy</Link>.</p>
          <div className="sl-form-actions">
            <Link href="/pricing" className="sl-link-arrow" style={{ fontWeight: 500 }}>See the prices</Link>
            <button type="submit" className="sl-btn sl-btn-solid">Write the email</button>
          </div>
        </form>
        {written && (
          <div className="sl-panel" role="status" style={{ marginTop: 28 }}>
            <p className="sl-p">Did your email app not open? Write to <a href={mailto} style={{ textDecoration: "underline" }}>{LEGAL.email}</a>, or copy the message.</p>
            <textarea className="sl-textarea" readOnly aria-label="Your message" rows={6} style={{ marginTop: 14 }} value={message} onFocus={(e) => e.target.select()} />
            <button type="button" className="sl-btn sl-btn-outline" style={{ marginTop: 16 }} onClick={copy}>{copied ? "Copied" : "Copy the message"}</button>
          </div>
        )}
      </div>
    </ContactShell>
  );
}
