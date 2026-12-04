// Project Aegis: lists what the strict CSP blocks, page by page (local only).
// Needs this app running with CSP_REPORT_ONLY=1 (or CSP_ENFORCE=1) on APP, the
// backend behind its /api proxy, and an account (EMAIL, PASSWORD).
//   APP=http://127.0.0.1:3100 EMAIL=… PASSWORD=… node scripts/e2e/csp-violations.mjs [--json out.json]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium, firefox, webkit, devices } = createRequire(import.meta.url)('playwright');
// BROWSER=chromium|firefox|webkit, DEVICE=<Playwright device name, e.g. "iPhone 15">.
const DEVICE = process.env.DEVICE ? devices[process.env.DEVICE] : {};
if (process.env.DEVICE && !DEVICE) throw new Error(`unknown device ${process.env.DEVICE}`);
const ENGINE_NAME = process.env.BROWSER || (DEVICE.defaultBrowserType ?? 'chromium');
const ENGINE = { chromium, firefox, webkit }[ENGINE_NAME];
const LABEL = process.env.DEVICE ? `${process.env.DEVICE} (${ENGINE_NAME})` : ENGINE_NAME;

const APP = process.env.APP;
const PUBLIC = ['/', '/login', '/signup', '/pricing', '/product', '/platform', '/privacy', '/legal/terms', '/forgot-password', '/company', '/pilots', '/download'];
const APPPAGES = ['/bridge', '/command', '/connections', '/settings', '/approvals', '/decisions', '/workflows', '/agents', '/security-center', '/billing', '/onboarding', '/reconcile', '/payables'];

const browser = await ENGINE.launch();
const ctx = await browser.newContext({ ...DEVICE, ignoreHTTPSErrors: true });
await ctx.addInitScript(() => {
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => {
    window.__csp.push({ directive: e.effectiveDirective, blocked: String(e.blockedURI).split('?')[0].slice(0, 120), sample: (e.sample || '').slice(0, 60), disposition: e.disposition });
  });
});
const page = await ctx.newPage();
const out = {};
async function visit(path) {
  const resp = await page.goto(APP + path, { waitUntil: 'networkidle', timeout: 45000 }).catch((e) => ({ err: e.message }));
  await page.waitForTimeout(800);
  const v = await page.evaluate(() => window.__csp || []).catch(() => []);
  const status = resp && resp.status ? resp.status() : String(resp && resp.err).slice(0, 80);
  out[path] = { status, final: new URL(page.url()).pathname, violations: v };
  console.log(`${v.length ? '  ❌' : '  ✅'} ${path} (${status} → ${out[path].final}) ${v.length} violation(s)`, v.slice(0, 3).map((x) => `${x.directive}:${x.blocked}`).join(' | '));
}
for (const p of PUBLIC) await visit(p);
const login = await ctx.request.post(`${APP}/api/auth/login`, { headers: { origin: APP, 'content-type': 'application/json' }, data: { email: process.env.EMAIL, password: process.env.PASSWORD } });
console.log('sign-in through the proxy:', login.status());
for (const p of APPPAGES) await visit(p);
const total = Object.values(out).reduce((n, r) => n + r.violations.length, 0);
console.log(`\n${total} violation(s) across ${Object.keys(out).length} pages (${LABEL})`);
const i = process.argv.indexOf('--json'); if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 2));
await browser.close();
process.exit(total ? 1 : 0);
