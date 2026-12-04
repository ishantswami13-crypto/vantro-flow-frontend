// Project Aegis: browser check of same-origin sessions (local only).
// Needs: backend on BACKEND (BFF_SHARED_SECRET set), this app built with
// NEXT_PUBLIC_SAME_ORIGIN_API=1 and running on APP, a seeded account.
//   APP=http://127.0.0.1:3100 BACKEND=http://127.0.0.1:8960 EMAIL=… PASSWORD=… node scripts/e2e/same-origin-session.mjs
import { createRequire } from 'node:module';
const { chromium, firefox, webkit, devices } = createRequire(import.meta.url)('playwright');
// BROWSER=chromium|firefox|webkit, DEVICE=<Playwright device name, e.g. "iPhone 15">.
const DEVICE = process.env.DEVICE ? devices[process.env.DEVICE] : {};
if (process.env.DEVICE && !DEVICE) throw new Error(`unknown device ${process.env.DEVICE}`);
const ENGINE_NAME = process.env.BROWSER || (DEVICE.defaultBrowserType ?? 'chromium');
const ENGINE = { chromium, firefox, webkit }[ENGINE_NAME];
const LABEL = process.env.DEVICE ? `${process.env.DEVICE} (${ENGINE_NAME})` : ENGINE_NAME;
import http from 'node:http';

const APP = process.env.APP; const BACKEND = process.env.BACKEND;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok }); console.log(ok ? "  ✅" : "  ❌", name, ok || detail === undefined ? "" : JSON.stringify(detail)); };

const evil = http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(`<script>
    window.result = (async () => {
      const out = {};
      try { const r = await fetch('${APP}/api/settings', { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'text/plain' }, body: '{"business_name":"pwned"}' }); out.write = r.status; } catch (e) { out.write = 'blocked:' + e.name; }
      try { const r = await fetch('${APP}/api/auth/me', { credentials: 'include' }); out.read = r.status; } catch (e) { out.read = 'blocked:' + e.name; }
      return out;
    })();
  </script>`);
});
await new Promise((r) => evil.listen(3199, 'localhost', r));

const browser = await ENGINE.launch();
const ctx = await browser.newContext({ ...DEVICE, ignoreHTTPSErrors: true });
const page = await ctx.newPage();
const hosts = new Set();
const cspReports = [];
page.on('request', (r) => hosts.add(new URL(r.url()).host));
page.on('console', (m) => { if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) cspReports.push(m.text().slice(0, 200)); });

await page.goto(`${APP}/login`);
const loginHeaders = (await page.request.get(`${APP}/login`)).headers();
const enforced = process.env.CSP_ENFORCE === '1';
const cspHeader = (enforced ? loginHeaders['content-security-policy'] : loginHeaders['content-security-policy-report-only']) || '';
check(`strict nonce CSP is sent ${enforced ? 'enforced' : 'report-only'}`, /'nonce-[^']+' 'strict-dynamic'/.test(cspHeader) && !/unsafe-eval/.test(cspHeader));
await page.fill('#email', process.env.EMAIL);
await page.click('button[type=submit]');
await page.fill('#password', process.env.PASSWORD);
await page.click('button[type=submit]');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
check('password sign-in completes in the browser', true);

const storage = await page.evaluate(() => {
  const all = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); all[k] = localStorage.getItem(k); }
  for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); all[`s:${k}`] = sessionStorage.getItem(k); }
  return { all, cookie: document.cookie };
});
const blob = JSON.stringify(storage.all);
check('no session token in localStorage or sessionStorage', !/eyJ[A-Za-z0-9_-]{10,}\./.test(blob) && !('vantro_token' in storage.all), Object.keys(storage.all));
check('session cookie not readable by page JavaScript', !storage.cookie.includes('__Host-vantro_session') && !/eyJ/.test(storage.cookie));
check('CSRF cookie readable by the page', storage.cookie.includes('__Host-vantro_csrf='));
const jar = await ctx.cookies(); // all cookies: a URL filter hides Secure cookies on http://127.0.0.1
const sess = jar.find((c) => c.name === '__Host-vantro_session');
check('browser holds a host-only HttpOnly Secure SameSite=Lax session cookie', sess && sess.httpOnly && sess.secure && sess.sameSite === 'Lax' && !sess.domain.startsWith('.'), sess && { httpOnly: sess.httpOnly, secure: sess.secure, sameSite: sess.sameSite, domain: sess.domain });
const backendHost = new URL(BACKEND).host;
check('the page never contacted the API origin directly', !hosts.has(backendHost), [...hosts]);

const me = await page.evaluate(async () => (await fetch('/api/auth/me')).status);
check('signed-in API call works through the proxy', me === 200, me);
const direct = await page.evaluate(async (b) => { try { return (await fetch(`${b}/api/auth/me`, { credentials: 'include' })).status; } catch (e) { return 'blocked'; } }, BACKEND);
check('a legacy-style call to the API origin is routed through the proxy, not sent cross-site', direct === 200 && !hosts.has(backendHost), { direct, hosts: [...hosts] });

const ep = await ctx.newPage();
await ep.goto('http://localhost:3199/');
const attack = await ep.evaluate(() => window.result);
check('another site cannot write with the session (cross-site)', attack.write !== 200, attack);
check('another site cannot read with the session (cross-site)', attack.read !== 200, attack);

const out = await page.evaluate(async () => {
  const csrf = (document.cookie.match(/(?:^|; )__Host-vantro_csrf=([^;]+)/) || [])[1];
  const noCsrf = (await fetch('/api/settings', { method: 'PATCH', headers: { 'content-type': 'application/json', 'X-CSRF-Token': 'wrong' }, body: '{"business_name":"x"}' })).status;
  const logout = (await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': decodeURIComponent(csrf || '') } })).status;
  const after = (await fetch('/api/auth/me')).status;
  return { noCsrf, logout, after };
});
check('a write with a wrong CSRF value is refused', out.noCsrf === 403, out);
check('logout ends the session (next call 401)', out.logout === 200 && out.after === 401, out);
check('cookies cleared after logout', !(await ctx.cookies()).some((c) => c.name === '__Host-vantro_session' && c.value));

console.log(`\nCSP report-only console messages: ${cspReports.length}`);
for (const m of cspReports.slice(0, 8)) console.log('   ', m);
await browser.close(); evil.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed (${LABEL})`);
if (failed) process.exitCode = 1;
