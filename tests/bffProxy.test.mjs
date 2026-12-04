// Project Aegis: same-origin API proxy (lib/bff/proxy.ts) against a real local
// upstream HTTP server. Run: node tests/bffProxy.test.mjs (Node 22.18+ strips TS types).
import http from 'node:http';
import { loadConfig, proxy, upstreamUrl, MAX_BODY_BYTES } from '../lib/bff/proxy.ts';

let pass = 0; let fail = 0;
const check = (name, cond, detail) => { if (cond) { pass++; console.log('  ✅', name); } else { fail++; console.log('  ❌', name, detail === undefined ? '' : JSON.stringify(detail)); } };

const SECRET = 's'.repeat(40);
const seen = [];
const upstream = http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks).toString();
  seen.push({ method: req.method, url: req.url, headers: req.headers, body });
  if (req.url.startsWith('/api/redirect')) { res.writeHead(302, { location: 'https://evil.example/' }); return res.end(); }
  if (req.url.startsWith('/api/slow')) { setTimeout(() => { res.writeHead(200); res.end('late'); }, 1500); return; }
  if (req.url.startsWith('/api/sse')) {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write('data: one\n\n'); setTimeout(() => { res.write('data: two\n\n'); res.end(); }, 300); return;
  }
  res.setHeader('set-cookie', [
    '__Host-vantro_session=abc; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=60',
    '__Host-vantro_csrf=def; Path=/; Secure; SameSite=Lax; Max-Age=60',
    'vantro_access_token=legacy; Path=/; SameSite=None; Secure',
    '__Host-vantro_session=bad; Domain=evil.example; Path=/; Secure',
  ]);
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('x-powered-by', 'Express');
  res.setHeader('cache-control', 'public, max-age=600');
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ ok: true }));
});
await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
const port = upstream.address().port;
const cfg = loadConfig({ BFF_BACKEND_ORIGIN: `http://127.0.0.1:${port}`, BFF_SHARED_SECRET: SECRET, BFF_TIMEOUT_MS: '1000', NODE_ENV: 'test' });
const APP = 'https://app.starlane.test';
const call = (path, init = {}) => proxy(new Request(APP + path, init), cfg);
const last = () => seen[seen.length - 1];

// Configuration
const bad = (env) => { try { loadConfig(env); return false; } catch { return true; } };
check('config: refuses a non-https backend in production', bad({ BFF_BACKEND_ORIGIN: 'http://api.example', BFF_SHARED_SECRET: SECRET, NODE_ENV: 'production' }));
check('config: refuses localhost http in production', bad({ BFF_BACKEND_ORIGIN: 'http://127.0.0.1:1', BFF_SHARED_SECRET: SECRET, NODE_ENV: 'production' }));
check('config: refuses a backend URL with a path, query or credentials', bad({ BFF_BACKEND_ORIGIN: 'https://api.example/x', BFF_SHARED_SECRET: SECRET }) && bad({ BFF_BACKEND_ORIGIN: 'https://u:p@api.example', BFF_SHARED_SECRET: SECRET }) && bad({ BFF_BACKEND_ORIGIN: 'https://api.example?x=1', BFF_SHARED_SECRET: SECRET }));
check('config: refuses a short shared secret', bad({ BFF_BACKEND_ORIGIN: 'https://api.example', BFF_SHARED_SECRET: 'short' }));

// Fixed destination / path rules
for (const p of ['/api/../admin', '/api/%2e%2e/x', '/api/a%2fb', '/api/a%5cb', '/api//x', '/api/./x', '/apix', '/other', '/api/a\\b']) {
  check(`path refused: ${p}`, upstreamUrl(cfg, p, '') === null);
}
check('absolute-URL-looking path stays on the backend origin', upstreamUrl(cfg, '/api/http:', '')?.origin === cfg.origin);
let r = await call('/api/me?x=1');
check('GET relayed to the fixed backend with path and query', r.status === 200 && last().url === '/api/me?x=1');
check('proxy credential and client IP added upstream', last().headers['x-vantro-bff'] === SECRET);

// Header handling
const before = seen.length;
r = await call('/api/me', { headers: { authorization: 'Bearer stolen', cookie: '__Host-vantro_session=abc; _ga=track; vantro_access_token=legacy', 'x-forwarded-host': 'evil.example', host: 'evil.example', 'x-vantro-bff': 'forged', 'x-real-ip': '203.0.113.5', 'x-csrf-token': 't' } });
const h = last().headers;
check('request reached upstream', seen.length === before + 1);
check('browser Authorization is not forwarded (no bearer through the proxy)', h.authorization === undefined);
check('only the proxy\'s own cookies are forwarded', h.cookie === '__Host-vantro_session=abc');
check('forwarding/host spoof headers are not forwarded', h['x-forwarded-host'] === undefined && h.host === `127.0.0.1:${port}`);
check('a browser-supplied proxy credential is replaced by the real one', h['x-vantro-bff'] === SECRET);
check('client IP passed from the platform header', h['x-vantro-client-ip'] === '203.0.113.5');
check('CSRF header forwarded', h['x-csrf-token'] === 't');
r = await call('/api/auth/verify-otp', { method: 'POST', headers: { origin: APP, authorization: 'Bearer pre', 'content-type': 'application/json' }, body: '{}' });
check('pre-verification bearer forwarded only on the OTP routes', last().headers.authorization === 'Bearer pre');

// Response handling
r = await call('/api/me');
const sc = r.headers.getSetCookie();
check('only __Host- session cookies without Domain reach the browser', sc.length === 2 && sc.every((c) => c.startsWith('__Host-vantro_') && !/domain=/i.test(c)), sc);
check('responses are never cacheable', r.headers.get('cache-control') === 'private, no-store');
check('CORS and server headers dropped', r.headers.get('access-control-allow-origin') === null && r.headers.get('x-powered-by') === null);
r = await call('/api/redirect');
check('redirects are not followed (relayed as-is to the browser)', r.status === 302 && seen[seen.length - 1].url === '/api/redirect');

// Same-origin writes
r = await call('/api/x', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{}' });
check('cross-site write refused (Origin)', r.status === 403);
r = await call('/api/x', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site', origin: APP }, body: '{}' });
check('cross-site write refused (Sec-Fetch-Site)', r.status === 403);
r = await call('/api/x', { method: 'POST', body: '{}' });
check('write with neither Origin nor Sec-Fetch-Site refused', r.status === 403);
r = await call('/api/x', { method: 'POST', headers: { origin: APP, 'content-type': 'application/json' }, body: '{"a":1}' });
check('same-origin write relayed with its body', r.status === 200 && last().body === '{"a":1}');
r = await proxy(new Request('http://localhost:3000/api/x', { method: 'POST', headers: { origin: 'https://app.starlane.test', host: 'app.starlane.test', 'content-type': 'application/json' }, body: '{}' }), cfg);
check('same-origin write accepted when the platform rewrites req.url (Host header counts)', r.status === 200);
r = await proxy(new Request('http://localhost:3000/api/x', { method: 'POST', headers: { origin: 'https://evil.example', host: 'app.starlane.test' }, body: '{}' }), cfg);
check('cross-site write refused when the platform rewrites req.url', r.status === 403);
r = await call('/api/x', { method: 'POST', headers: { origin: 'null' }, body: '{}' });
check('opaque Origin "null" refused', r.status === 403);
r = await call('/api/x', { method: 'OPTIONS' });
check('unsupported methods refused', r.status === 405);

// Limits
const n = seen.length;
r = await call('/api/x', { method: 'POST', headers: { origin: APP }, body: 'x'.repeat(MAX_BODY_BYTES + 1) });
check('bodies over 4 MB refused before reaching the backend', r.status === 413 && seen.length === n);
r = await call('/api/slow');
check('backend timeout answers 504', r.status === 504);
r = await call('/api/sse');
const reader = r.body.getReader(); const td = new TextDecoder();
const firstChunk = td.decode((await reader.read()).value);
check('event streams are relayed incrementally (first event before the stream ends)', firstChunk.includes('one') && !firstChunk.includes('two'));
let rest = ''; for (;;) { const { done, value } = await reader.read(); if (done) break; rest += td.decode(value); }
check('stream completes', rest.includes('two'));
const dead = loadConfig({ BFF_BACKEND_ORIGIN: 'http://127.0.0.1:1', BFF_SHARED_SECRET: SECRET, NODE_ENV: 'test' });
r = await proxy(new Request(APP + '/api/me'), dead);
const deadBody = await r.text();
check('unreachable backend answers 502 without internal details', r.status === 502 && !deadBody.includes('127.0.0.1'));

upstream.close();
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exitCode = 1;
