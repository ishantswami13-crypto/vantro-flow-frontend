// Same-origin Backend-for-Frontend proxy (Project Aegis Phase III).
//
// The browser talks only to this app's origin; /api/* is relayed here to ONE
// fixed backend origin (BFF_BACKEND_ORIGIN, server-only). The session lives in
// a host-only __Host- cookie on this origin, so it is never sent to, or
// readable by, any other site, and Safari's third-party cookie blocking no
// longer applies.
//
// What this relay will not do:
//   - choose a destination from the request (no URL, host or scheme input),
//   - forward paths outside /api/, dot segments, encoded slashes or backslashes,
//   - forward browser Authorization headers (no bearer through the proxy),
//     except the short-lived signup pre-verification token on two OTP routes,
//   - forward arbitrary headers (fixed allowlist), or cookies other than its own,
//   - accept a cross-site write (Origin / Sec-Fetch-Site check),
//   - follow redirects, or let any response be cached.
// No Node-only APIs: runs in the Node.js or Edge runtime and under plain node.

export const BFF_HEADER = 'x-vantro-bff';
export const CLIENT_IP_HEADER = 'x-vantro-client-ip';
export const MAX_BODY_BYTES = 4 * 1024 * 1024; // under Vercel's 4.5 MB function payload limit
export const DEFAULT_TIMEOUT_MS = 30_000;
export const STREAM_IDLE_MS = 120_000;
const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']);
const SAFE = new Set(['GET', 'HEAD']);

const REQUEST_HEADERS = [
  'accept', 'accept-language', 'content-type', 'x-csrf-token', 'x-request-id', 'x-access-token',
  'x-sync-run-id', 'x-starlane-client', 'x-starlane-org', 'idempotency-key', 'user-agent',
  'if-none-match', 'if-modified-since', 'last-event-id',
];
// Only this proxy's own cookies go upstream (no analytics or third-party cookies).
const FORWARD_COOKIES = new Set(['__Host-vantro_session', '__Host-vantro_csrf']);
// Signup OTP uses a 10-minute pre-verification bearer (not a session).
const PRE_VERIFY_BEARER_PATHS = new Set(['/api/auth/verify-otp', '/api/auth/resend-otp']);

const RESPONSE_HEADERS = [
  'content-type', 'content-disposition', 'content-language', 'etag', 'last-modified', 'location',
  'retry-after', 'x-request-id', 'x-content-sha256', 'ratelimit-limit', 'ratelimit-remaining',
  'ratelimit-reset', 'ratelimit-policy',
];

export interface BffEnv {
  BFF_BACKEND_ORIGIN?: string;
  BFF_SHARED_SECRET?: string;
  BFF_TIMEOUT_MS?: string;
  BFF_ALLOWED_ORIGINS?: string;
  NODE_ENV?: string;
  BFF_ALLOW_LOCAL_HTTP?: string; // local end-to-end runs of a production build only
}

export interface BffConfig { origin: string; secret: string; timeoutMs: number; allowedOrigins: string[] }

export class BffConfigError extends Error {}

/** Validates the fixed destination once. Throws on anything but a bare origin. */
export function loadConfig(env: BffEnv): BffConfig {
  const raw = String(env.BFF_BACKEND_ORIGIN || '').trim();
  let u: URL;
  try { u = new URL(raw); } catch { throw new BffConfigError('BFF_BACKEND_ORIGIN is not a URL'); }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(local && (env.NODE_ENV !== 'production' || env.BFF_ALLOW_LOCAL_HTTP === '1'))) throw new BffConfigError('BFF_BACKEND_ORIGIN must be https');
  if (u.username || u.password || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')) throw new BffConfigError('BFF_BACKEND_ORIGIN must be a bare origin');
  const secret = String(env.BFF_SHARED_SECRET || '');
  if (secret.length < 32) throw new BffConfigError('BFF_SHARED_SECRET must be at least 32 characters');
  const t = Number(env.BFF_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  const allowedOrigins = String(env.BFF_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return { origin: u.origin, secret, timeoutMs: Number.isFinite(t) && t >= 1000 && t <= 300_000 ? t : DEFAULT_TIMEOUT_MS, allowedOrigins };
}

/** Builds the upstream URL from path segments only. Null when the path is not allowed. */
export function upstreamUrl(config: BffConfig, pathname: string, search: string): URL | null {
  if (!pathname.startsWith('/api/')) return null;
  // Reject before any decoding: encoded separators and dot segments must never reach the backend router.
  if (/%2f|%5c|%2e|%00|\\/i.test(pathname)) return null;
  const segments = pathname.split('/').slice(1);
  if (segments.some((s) => s === '' || s === '.' || s === '..')) return null;
  if (pathname.length > 2048 || search.length > 8192) return null;
  const url = new URL(pathname + search, config.origin);
  return url.origin === config.origin ? url : null;
}

// The host the browser addressed. Behind Vercel (and next start) req.url can
// carry an internal host, so the Host header the browser sent is what counts.
function ownHosts(req: Request): string[] {
  const hosts = [new URL(req.url).host];
  for (const h of [req.headers.get('x-forwarded-host'), req.headers.get('host')]) if (h) hosts.push(h.split(',')[0].trim());
  return hosts;
}

/** Writes must come from this app's own pages. */
export function sameOriginWrite(req: Request, config: BffConfig): boolean {
  if (SAFE.has(req.method)) return true;
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = req.headers.get('origin');
  if (!origin) return site === 'same-origin';
  if (config.allowedOrigins.includes(origin)) return true;
  let host: string;
  try { host = new URL(origin).host; } catch { return false; }
  return ownHosts(req).includes(host);
}

function filterCookies(header: string | null): string | null {
  if (!header) return null;
  const kept = header.split(';').map((p) => p.trim()).filter((p) => FORWARD_COOKIES.has(p.slice(0, p.indexOf('='))));
  return kept.length ? kept.join('; ') : null;
}

export function clientIp(req: Request): string | null {
  // Vercel sets x-real-ip / x-forwarded-for itself, overwriting client values.
  const v = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0];
  const ip = String(v || '').trim();
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : null;
}

export function upstreamHeaders(req: Request, config: BffConfig, pathname: string): Headers {
  const out = new Headers();
  for (const name of REQUEST_HEADERS) {
    const v = req.headers.get(name);
    if (v !== null) out.set(name, v);
  }
  const cookies = filterCookies(req.headers.get('cookie'));
  if (cookies) out.set('cookie', cookies);
  const auth = req.headers.get('authorization');
  if (auth && PRE_VERIFY_BEARER_PATHS.has(pathname)) out.set('authorization', auth);
  out.set(BFF_HEADER, config.secret);
  const ip = clientIp(req);
  if (ip) out.set(CLIENT_IP_HEADER, ip);
  return out;
}

/** Copies only the allowlisted headers; makes cookies host-only; forbids caching. */
export function downstreamHeaders(upstream: Headers): Headers {
  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const v = upstream.get(name);
    if (v !== null) out.set(name, v);
  }
  const setCookies = typeof (upstream as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function'
    ? (upstream as Headers & { getSetCookie: () => string[] }).getSetCookie() : [];
  for (const c of setCookies) {
    const name = c.slice(0, c.indexOf('='));
    // Only this app's __Host- cookies may be set on this origin (they cannot carry Domain).
    if (FORWARD_COOKIES.has(name) && !/;\s*domain=/i.test(c)) out.append('set-cookie', c);
  }
  out.set('cache-control', 'private, no-store');
  out.set('vary', 'Cookie');
  out.set('x-content-type-options', 'nosniff');
  return out;
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

async function readBody(req: Request): Promise<ArrayBuffer | null | 'too_large'> {
  if (SAFE.has(req.method)) return null;
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_BODY_BYTES) return 'too_large';
  if (!req.body) return null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) { await reader.cancel().catch(() => {}); return 'too_large'; }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return buf.buffer;
}

/** Relays one request. fetchImpl is injectable for tests. */
export async function proxy(req: Request, config: BffConfig, fetchImpl: typeof fetch = fetch): Promise<Response> {
  if (!METHODS.has(req.method)) return json(405, { error: 'Method not allowed' });
  const incoming = new URL(req.url);
  const target = upstreamUrl(config, incoming.pathname, incoming.search);
  if (!target) return json(404, { error: 'Not found' });
  if (!sameOriginWrite(req, config)) return json(403, { error: 'Cross-site request refused', code: 'CROSS_SITE' });
  const body = await readBody(req);
  if (body === 'too_large') return json(413, { error: 'The request is too large.' });

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = setTimeout(() => controller.abort(), config.timeoutMs);
  let upstream: Response;
  try {
    upstream = await fetchImpl(target, {
      method: req.method,
      headers: upstreamHeaders(req, config, incoming.pathname),
      body: body ?? undefined,
      redirect: 'manual',
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch {
    if (timer) clearTimeout(timer);
    return json(controller.signal.aborted ? 504 : 502, { error: 'The server could not be reached. Try again.' });
  }
  if (timer) { clearTimeout(timer); timer = null; }

  const headers = downstreamHeaders(upstream.headers);
  const streaming = (upstream.headers.get('content-type') || '').startsWith('text/event-stream');
  if (!upstream.body || req.method === 'HEAD') return new Response(null, { status: upstream.status, headers });
  // Stream through without buffering (SSE answers, downloads). A stalled stream is cut.
  const reader = upstream.body.getReader();
  let idle: ReturnType<typeof setTimeout> | null = null;
  const arm = () => { if (idle) clearTimeout(idle); idle = setTimeout(() => controller.abort(), streaming ? STREAM_IDLE_MS : config.timeoutMs); };
  const stream = new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      arm();
      try {
        const { done, value } = await reader.read();
        if (done) { if (idle) clearTimeout(idle); ctrl.close(); return; }
        ctrl.enqueue(value);
      } catch (err) {
        if (idle) clearTimeout(idle);
        ctrl.error(err);
      }
    },
    cancel() { if (idle) clearTimeout(idle); controller.abort(); },
  });
  return new Response(stream, { status: upstream.status, headers });
}
