// Project Aegis: strict CSP policy and mode selection (lib/security/csp.ts).
// Run: node tests/csp.test.mjs (Node 22.18+ strips TS types).
import { makeNonce, strictCspMode, strictPolicy, sanitizeReport } from '../lib/security/csp.ts';

let pass = 0; let fail = 0;
const check = (name, cond, detail) => { if (cond) { pass++; console.log('  ✅', name); } else { fail++; console.log('  ❌', name, detail === undefined ? '' : JSON.stringify(detail)); } };

check('off unless a flag is set', strictCspMode({}) === 'off' && strictCspMode({ CSP_REPORT_ONLY: '0', CSP_ENFORCE: 'true' }) === 'off');
check('CSP_REPORT_ONLY=1 reports only', strictCspMode({ CSP_REPORT_ONLY: '1' }) === 'report-only');
check('CSP_ENFORCE=1 enforces, and wins over report-only', strictCspMode({ CSP_ENFORCE: '1' }) === 'enforce' && strictCspMode({ CSP_ENFORCE: '1', CSP_REPORT_ONLY: '1' }) === 'enforce');

const n1 = makeNonce(); const n2 = makeNonce();
check('nonces are fresh and 128-bit', n1 !== n2 && Buffer.from(n1, 'base64').length === 16);
const p = strictPolicy({ nonce: n1, connectSrc: ["'self'"] });
const dir = Object.fromEntries(p.split('; ').map((d) => { const [k, ...v] = d.split(' '); return [k, v.join(' ')]; }));
check('scripts need the nonce (strict-dynamic), never eval', dir['script-src'].includes(`'nonce-${n1}'`) && dir['script-src'].includes("'strict-dynamic'") && !p.includes('unsafe-eval'));
check('no plugins, no base-tag hijack, no framing', dir['object-src'] === "'none'" && dir['base-uri'] === "'none'" && dir['frame-ancestors'] === "'none'");
check('forms post only to this origin', dir['form-action'] === "'self'");
check('connect-src is exactly what the caller allows', dir['connect-src'] === "'self'");
let threw = false; try { strictPolicy({ nonce: "x' 'unsafe-eval", connectSrc: [] }); } catch { threw = true; }
check('a malformed nonce cannot inject a directive', threw);

const r = sanitizeReport({ 'csp-report': { 'effective-directive': 'script-src-elem', 'blocked-uri': 'https://evil.example/x.js?token=abc', 'document-uri': 'https://app.example/reset?code=secret' } });
check('reports drop query strings (codes, tokens)', r.blocked === 'https://evil.example/x.js' && r.page === 'https://app.example/reset' && !JSON.stringify(r).includes('secret'));
check('junk reports are ignored', sanitizeReport(null) === null && sanitizeReport('x') === null);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;
