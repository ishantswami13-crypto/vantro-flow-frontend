// Strict, nonce-based Content Security Policy (Project Aegis Phase III).
//
// Rolled out REPORT-ONLY first (middleware.ts, CSP_REPORT_ONLY=1): browsers
// report what the strict policy would block to /csp-report while the existing
// enforced policy in next.config.js stays as it is. It covers the landing page
// and the app alike, so the public site never weakens the app's policy.
// Enforcement is a separate step after the reports are clean.

export interface StrictCspOptions {
  nonce: string;
  connectSrc: string[];
  reportUri?: string;
}

export type StrictCspMode = 'off' | 'report-only' | 'enforce';

/** CSP_ENFORCE=1 enforces the strict policy; CSP_REPORT_ONLY=1 only reports. */
export function strictCspMode(env: Record<string, string | undefined>): StrictCspMode {
  if (env.CSP_ENFORCE === '1') return 'enforce';
  if (env.CSP_REPORT_ONLY === '1') return 'report-only';
  return 'off';
}

export function makeNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function strictPolicy({ nonce, connectSrc, reportUri = '/csp-report' }: StrictCspOptions): string {
  if (!/^[A-Za-z0-9+/=]{16,64}$/.test(nonce)) throw new Error('bad nonce');
  return [
    "default-src 'self'",
    // strict-dynamic: scripts loaded by a nonced script are trusted; host lists
    // and 'unsafe-inline' are ignored by modern browsers and only serve old ones.
    `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    `connect-src ${connectSrc.join(' ')}`,
    "frame-src https://checkout.razorpay.com https://api.razorpay.com https://accounts.google.com https://appleid.apple.com",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `report-uri ${reportUri}`,
    'report-to csp',
  ].join('; ');
}

/** Keeps a CSP report small and free of query strings (which can hold codes or tokens). */
export function sanitizeReport(raw: unknown): Record<string, string> | null {
  const r = raw && typeof raw === 'object' ? ((raw as Record<string, unknown>)['csp-report'] ?? (raw as Record<string, unknown>).body ?? raw) : null;
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  const strip = (v: unknown) => {
    const s = String(v ?? '').slice(0, 300);
    try { const u = new URL(s); return `${u.origin}${u.pathname}`; } catch { return s.split('?')[0]; }
  };
  return {
    directive: String(o['effective-directive'] ?? o.effectiveDirective ?? o['violated-directive'] ?? '').slice(0, 60),
    blocked: strip(o['blocked-uri'] ?? o.blockedURL ?? ''),
    page: strip(o['document-uri'] ?? o.documentURL ?? ''),
    source: strip(o['source-file'] ?? o.sourceFile ?? ''),
    line: String(o['line-number'] ?? o.lineNumber ?? '').slice(0, 10),
    disposition: String(o.disposition ?? '').slice(0, 20),
  };
}
