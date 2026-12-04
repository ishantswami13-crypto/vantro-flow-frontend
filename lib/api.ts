// Same-origin mode (Project Aegis): the browser calls this app's own /api/*,
// which app/api/[...path]/route.ts relays to the backend. The session is a
// host-only HttpOnly cookie; no token is ever stored where JavaScript can read it.
export const SAME_ORIGIN_API = process.env.NEXT_PUBLIC_SAME_ORIGIN_API === '1';
export const API_BASE = SAME_ORIGIN_API ? '' : (process.env.NEXT_PUBLIC_API_URL || 'https://vantro-flow-backend-production.up.railway.app');
const BASE = API_BASE;
const HOST_CSRF_COOKIE = '__Host-vantro_csrf';
const SESSION_COOKIE = 'vantro_session';
const LEGACY_TOKEN_COOKIE = 'vantro_token';
const CSRF_COOKIE = 'vantro_csrf';
// The backend (Railway) and frontend (Vercel) are different origins, so the
// `vantro_csrf` cookie the backend sets is a THIRD-PARTY cookie from the
// frontend page's point of view: `document.cookie` on this origin can never
// see it, no matter how permissive the browser's cookie settings are — that's
// same-origin storage isolation, not a cookie-blocking issue. The backend
// also returns the same value as `csrf_token` in the login/signup JSON body,
// which the page CAN read (it's the response, not a cookie), so that value is
// mirrored into localStorage here and treated as the source of truth.
const CSRF_TOKEN_KEY = 'vantro_csrf_token';

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const item = document.cookie.split(';').map(v => v.trim()).find(v => v.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : null;
}

function setClientCookie(name: string, value: string, maxAge: number) {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}${secure}; SameSite=Lax`;
}

function clearClientCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

// Tokens left in browser storage by the cross-site setup are removed on the
// first load in same-origin mode: they are never read again.
if (SAME_ORIGIN_API && typeof window !== 'undefined') {
  try {
    localStorage.removeItem('vantro_token');
    localStorage.removeItem('vantro_csrf_token');
    localStorage.removeItem('vantro_auth_mode');
    sessionStorage.removeItem('vantro_token');
    document.cookie = 'vantro_token=; path=/; max-age=0; SameSite=Lax';
  } catch { /* storage blocked: nothing stored either */ }
}

export function getToken(): string | null {
  if (typeof window === 'undefined' || SAME_ORIGIN_API) return null;
  return localStorage.getItem('vantro_token');
}

/**
 * Compatibility bridge for older screens that still make direct requests.
 * It supports the legacy bearer token during migration, while fully working
 * with the secure httpOnly cookie session after it is enabled on the API.
 */
export async function authenticatedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const csrf = getCsrfToken();
  const headers = new Headers(options.headers);

  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!token && csrf && isUnsafeMethod(options.method)) headers.set('X-CSRF-Token', csrf);

  return fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
}

function getCsrfToken(): string | null {
  if (typeof window === 'undefined') return null;
  // Same origin: the CSRF cookie is first-party and readable (the session cookie is not).
  if (SAME_ORIGIN_API) return getCookie(HOST_CSRF_COOKIE);
  // Primary: the value mirrored from the login/signup response body (works
  // cross-origin). Fallback: reading the cookie directly, which only ever
  // succeeds when frontend and backend share an origin (e.g. local dev
  // through a same-origin proxy) — harmless to keep as a fallback there.
  return localStorage.getItem(CSRF_TOKEN_KEY) || getCookie(CSRF_COOKIE);
}

function isUnsafeMethod(method?: string) {
  return !['GET', 'HEAD', 'OPTIONS'].includes((method || 'GET').toUpperCase());
}

// ─── Auth mode ────────────────────────────────────────────
// 'cookie' means the session lives in a HttpOnly cookie the browser holds and
// this code can never read — the goal, since an XSS cannot exfiltrate it.
// 'bearer' is the legacy path with the JWT in localStorage.
//
// The mode is decided at login by probing, not assumed: the backend and
// frontend are on different domains (Railway and Vercel), so the auth cookie is
// third-party. Safari blocks those by default and Chrome is restricting them.
// Switching to cookie mode without checking would 401 every request and bounce
// the user back to /login forever, so the token is only discarded once a real
// cookie-only request has succeeded.
const AUTH_MODE_KEY = 'vantro_auth_mode';
type AuthMode = 'cookie' | 'bearer';

export function getAuthMode(): AuthMode {
  if (SAME_ORIGIN_API) return 'cookie';
  if (typeof window === 'undefined') return 'bearer';
  return localStorage.getItem(AUTH_MODE_KEY) === 'cookie' ? 'cookie' : 'bearer';
}

function setAuthMode(mode: AuthMode) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTH_MODE_KEY, mode);
}

// Headers that authenticate a request under whichever mode is active. Use this
// for hand-rolled fetch calls; `request()` applies it already. Any fetch using
// these must also set credentials: 'include', or cookie mode sends no session.
export function authHeaders(): Record<string, string> {
  const token = getToken();
  if (token) return { Authorization: `Bearer ${token}` };
  // The CSRF header goes on every cookie-mode request, not just unsafe ones.
  // The backend only validates it for unsafe methods, so sending it on a GET is
  // inert — and a single unconditional shape means call sites don't each have
  // to know their own method.
  const csrf = getCsrfToken();
  return csrf ? { 'X-CSRF-Token': csrf } : {};
}

// Does the browser actually hold and return the auth cookie? Deliberately sends
// no Authorization header, so success means the cookie alone authenticated it.
async function cookieAuthWorks(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

export type DeliveryLine = { active: boolean; reason: string | null };
export type DeliveryStatus = {
  whatsapp: DeliveryLine;
  paymentLinks: DeliveryLine & { upiFallback: boolean };
  dunning: DeliveryLine & { scheduledAt: string };
  push: DeliveryLine;
};

// A deploy or a restart of the API answers 502/503/504 (or drops the
// connection) for a few seconds. Reads are safe to repeat, so a GET gets two
// more tries with a short wait instead of an error on screen. Writes are never
// repeated here: a POST that timed out may already have been applied.
const RETRY_STATUSES = new Set([502, 503, 504]);
const RETRY_DELAYS_MS = [400, 1200];

export async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const retryable = method === 'GET' || method === 'HEAD';
  for (let attempt = 0; ; attempt++) {
    const last = !retryable || attempt >= RETRY_DELAYS_MS.length;
    try {
      const res = await fetch(url, init);
      if (last || !RETRY_STATUSES.has(res.status)) return res;
    } catch (err) {
      // An abort is our own timeout or the caller giving up: do not retry it.
      if (last || (err instanceof Error && err.name === 'AbortError') || init.signal?.aborted) throw err;
    }
    await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
    if (init.signal?.aborted) {
      const abort = new Error('Aborted');
      abort.name = 'AbortError';
      throw abort;
    }
  }
}

// A record an Ask Starlane answer cited (same shape as RetrievedSource in
// lib/retrieval.ts; kept here so lib/api.ts compiles on its own).
export interface ChatSource { citation?: string; sourceType: 'customer' | 'invoice' | 'supplier' | 'purchase' | 'product' | 'decision' | 'knowledge' | 'agent_output' | 'document'; sourceLabel: string; sourceId?: string; title: string; link: string | null; snippet: string }

// Which model answered an Ask Starlane question (server: modelRouter session).
export interface AnsweredBy { provider: string; model: string; picked: string | null }

export async function request<T>(path: string, options: RequestInit = {}, timeoutMs = 30_000): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...authHeaders(),
    ...(options.headers as Record<string, string>),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchWithRetry(`${API_BASE}${path}`, { ...options, headers, credentials: 'include', signal: controller.signal });
    // A gateway error page, a 204 or a proxy timeout is not JSON; read the body
    // as text first so the caller sees the HTTP status, not a parse error.
    const raw = await res.text();
    let data: any = null;
    if (raw) {
      try { data = JSON.parse(raw); } catch { data = null; }
    }
    if (res.ok && raw && data === null) {
      const err = new Error(`The server sent an unreadable response (HTTP ${res.status}).`);
      (err as any).status = res.status;
      throw err;
    }

    // Self-heal an existing cookie-mode session that predates saveAuth()
    // mirroring vantro_csrf_token into localStorage: the backend now echoes
    // the CSRF cookie's value back as an X-CSRF-Token response header on
    // every authenticated cookie-mode request (see authMiddleware in
    // server.js), which — unlike the vantro_csrf cookie itself — a
    // cross-origin fetch() CAN read (it's an exposed response header, not a
    // cookie). So any already-logged-in user gets backfilled on the very
    // next authenticated API call this page makes, no re-login needed.
    if (typeof window !== 'undefined' && !SAME_ORIGIN_API) {
      const headerCsrf = res.headers.get('x-csrf-token');
      if (headerCsrf && localStorage.getItem(CSRF_TOKEN_KEY) !== headerCsrf) {
        localStorage.setItem(CSRF_TOKEN_KEY, headerCsrf);
      }
    }

    // Auto-logout on 401 — token expired or invalid, or 404 User not found
    if (res.status === 401 || (res.status === 404 && data?.error === 'User not found')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('vantro_token');
        localStorage.removeItem('vantro_user');
        localStorage.removeItem(AUTH_MODE_KEY);
        localStorage.removeItem(CSRF_TOKEN_KEY);
        clearClientCookie(LEGACY_TOKEN_COOKIE);
        clearClientCookie(SESSION_COOKIE);
        window.location.href = '/login';
      }
      throw new Error(data?.error || 'Session expired. Please log in again.');
    }
    if (!res.ok) {
      const errorMsg = data?.error || (res.status >= 500 ? `The server had a problem (HTTP ${res.status}).` : `Request failed (HTTP ${res.status}).`);
      const requestId = res.headers.get('x-request-id') || data?.requestId || 'unknown';
      const errorObj = new Error(`${errorMsg} (Error ID: ${requestId})`);
      (errorObj as any).requestId = requestId;
      (errorObj as any).status = res.status;
      (errorObj as any).body = data;
      (errorObj as any).code = data?.code;

      if (typeof window !== 'undefined') {
        authenticatedFetch('/api/client-errors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          credentials: 'include',
          body: JSON.stringify({
            path: window.location.pathname,
            api_route: path,
            status_code: res.status,
            error_id: requestId,
            message: errorMsg,
            browser_info: navigator.userAgent
          })
        }).catch(() => {});
      }
      throw errorObj;
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') throw new Error('Request timed out — please check your connection');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function stripDataUrl(value: string): string {
  const [, base64] = value.split(',');
  return base64 || value;
}

function ensureDataUrl(value: string, mimeType: string): string {
  return value.startsWith('data:') ? value : `data:${mimeType};base64,${value}`;
}

/** A sign-in answer: a session, or a request for the second step. */
export type SignInResult =
  | { token?: string; csrf_token?: string | null; user: User; mfaRequired?: undefined }
  | { mfaRequired: true; mfaToken: string; methods?: ('totp' | 'passkey')[]; token?: undefined; user?: undefined; csrf_token?: undefined };

/** A session answer from a sign-in or a sign-in setting change. */
export type SessionResult = { token?: string; csrf_token?: string | null; user: User };

/** A place this account is signed in (web or the Starlane apps). */
export interface AccountSession { id: string; kind: 'web' | 'app'; current: boolean; device: string; signedInWith: string; twoStep: boolean; network: string | null; createdAt: string; lastSeenAt: string; expiresAt: string }
export interface Passkey { id: string; name: string; syncs: boolean; transports: string[]; createdAt: string; lastUsedAt: string | null }

async function signInCall<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: any = null;
  try { data = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) {
    const err = new Error(data?.error || `Sign-in failed (HTTP ${res.status}).`);
    (err as any).status = res.status; (err as any).code = data?.code;
    throw err;
  }
  return data as T;
}

// ─── Auth ────────────────────────────────────────────────
export const api = {
  auth: {
    signup: (body: { email: string; phone: string; business_name: string; password: string }) =>
      request<{ token?: string; csrf_token?: string | null; user: User }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(body) }),
    // With two-step sign-in on, the answer is { mfaRequired, mfaToken } instead of a session.
    login: (body: { email: string; password: string }) =>
      signInCall<SignInResult>('/api/auth/login', body),
    mfaVerify: (mfaToken: string, code: string) =>
      signInCall<{ token?: string; csrf_token?: string | null; user: User; method: 'totp' | 'recovery'; recoveryCodesLeft: number }>('/api/auth/mfa/verify', { mfaToken, code }),
    // Organization single sign-on (OIDC).
    ssoStart: (email: string) => signInCall<{ authorizeUrl: string }>('/api/auth/sso/start', { email }),
    ssoExchange: (id: string, code: string) =>
      signInCall<{ token?: string; csrf_token?: string | null; user: User; organizationId: string }>('/api/auth/sso/exchange', { id, code }),
    // Passkeys (WebAuthn). The options/response objects are the WebAuthn JSON
    // forms handled by @simplewebauthn/browser.
    passkeySignInOptions: () => signInCall<{ options: any }>('/api/auth/passkey/options', {}),
    passkeySignIn: (response: unknown) => signInCall<SessionResult>('/api/auth/passkey/verify', { response }),
    mfaPasskeyOptions: (mfaToken: string) => signInCall<{ options: any }>('/api/auth/mfa/passkey/options', { mfaToken }),
    mfaPasskeyVerify: (mfaToken: string, response: unknown) => signInCall<SessionResult>('/api/auth/mfa/passkey/verify', { mfaToken, response }),
    passkeys: () => request<{ available: boolean; passkeys: Passkey[]; rpID: string }>('/api/auth/passkeys'),
    passkeyRegisterOptions: () => request<{ options: any }>('/api/auth/passkeys/options', { method: 'POST', body: '{}' }),
    passkeyRegister: (response: unknown, name: string) => request<SessionResult & { passkey: { id: string; name: string } }>('/api/auth/passkeys', { method: 'POST', body: JSON.stringify({ response, name }) }),
    renamePasskey: (id: string, name: string) => request<{ success: true }>(`/api/auth/passkeys/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
    removePasskey: (id: string) => request<{ success: true }>(`/api/auth/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    // Where this account is signed in.
    accountSessions: () => request<{ sessions: AccountSession[] }>('/api/auth/account-sessions'),
    endSession: (id: string) => request<{ endedCurrent: boolean }>(`/api/auth/account-sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    signOutEverywhere: () => request<SessionResult>('/api/auth/account-sessions/sign-out-everywhere', { method: 'POST', body: '{}' }),
    // Your own second factor (signed in).
    mfaStatus: () => request<{ enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number; canEnable: boolean; sessionVerified: boolean; passkeys?: number }>('/api/auth/mfa'),
    mfaSetup: () => request<{ secret: string; otpauthUri: string }>('/api/auth/mfa/setup', { method: 'POST', body: '{}' }),
    mfaConfirm: (code: string) => request<{ recoveryCodes: string[]; token: string; csrf_token?: string | null; user: User }>('/api/auth/mfa/confirm', { method: 'POST', body: JSON.stringify({ code }) }),
    mfaDisable: (code: string) => request<{ enabled: false }>('/api/auth/mfa/disable', { method: 'POST', body: JSON.stringify({ code }) }),
    mfaRecoveryCodes: (code: string) => request<{ recoveryCodes: string[] }>('/api/auth/mfa/recovery-codes', { method: 'POST', body: JSON.stringify({ code }) }),
    // csrf_token is a secondary self-heal path (see the X-CSRF-Token
    // response-header mirror in request() above, which fires on every
    // authenticated call, not just this one) — kept here too since this
    // endpoint now also echoes it in the body, same shape as login/signup.
    me: () => request<{ user: User; csrf_token?: string | null }>('/api/auth/me'),
    // Other ways to sign in. Each is off until its key is set on the server.
    // These use signInCall, not request(): a wrong code is a 401 that must not
    // bounce the person off the sign-in page.
    providers: () => signInCall<{ google: { clientId: string } | null; apple: { clientId: string } | null; phone: boolean }>('/api/auth/providers'),
    oauth: (provider: 'google' | 'apple', body: { credential: string; name?: string }) =>
      signInCall<SignInResult>(`/api/auth/oauth/${provider}`, body),
    phoneStart: (phone: string) => signInCall<{ success: boolean; message: string }>('/api/auth/phone/start', { phone }),
    phoneVerify: (phone: string, code: string) =>
      signInCall<SignInResult>('/api/auth/phone/verify', { phone, code }),
    // A single-use code the desktop app trades for its own session.
    desktopHandoff: (state: string) => signInCall<{ code: string }>('/api/auth/desktop/handoff', { state }),
    // The desktop app's own window signing in to the website: trades the
    // app's single-use code for a normal web session.
    webExchange: (id: string, code: string) =>
      signInCall<{ token?: string; csrf_token?: string | null; user: User }>('/api/auth/web/exchange', { id, code }),
  },

  // ─── Dashboard ──────────────────────────────────────────
  metrics: (userId: string) => request<{ metrics: Metrics }>(`/api/metrics/${userId}`),
  metricsTrend: (userId: string) => request<{ days: { date: string; sales: number; purchases: number; cashIn: number; cashOut: number }[] }>(`/api/metrics/${userId}/trend`),
  analytics: (userId: string) => request<{ analytics: Analytics }>(`/api/analytics/${userId}`),
  controlRoom: () => request<{
    success: boolean;
    business: any;
    metrics: {
      total_outstanding: number;
      total_payable: number;
      ledger_balance: number;
      inventory_value: number;
    };
    critical_actions: any[];
    recent_activity: any[];
    recent_notifications: any[];
    collections_summary: any;
    inventory_summary: any;
  }>('/api/business/control-room'),

  // ─── Invoices / Collections ─────────────────────────────
  payments: {
    /** Invoices marked paid in the last two days (id, customer, amount). */
    recent: () => request<{ success: boolean; payments: { id: string; customer_name: string; amount: number; currency: string | null; payment_date: string | null }[] }>('/api/payments/recent'),
  },
  invoices: {
    list: (userId: string) => request<{ invoices: Invoice[]; summary: Summary }>(`/api/invoices/${userId}`),
    get: (invoiceId: string) => request<{ success: boolean; invoice: InvoiceDetail; business: BusinessProfile }>(`/api/invoice/${invoiceId}`),
    create: (body: {
      customer_name: string;
      customer_phone?: string;
      customer_email?: string;
      invoice_amount?: number;
      items?: { name: string; qty: number; unit: string; rate: number }[];
      invoice_date: string;
      due_date?: string;
      invoice_number?: string;
      notes?: string;
    }) => request<{ success: boolean; invoice: Invoice; invoice_number: string }>('/api/invoices/create', { method: 'POST', body: JSON.stringify(body) }),
    markPaid: (invoiceId: string, body: object) =>
      request<{ invoice: Invoice }>('/api/mark-paid', { method: 'POST', body: JSON.stringify({ invoice_id: invoiceId, ...body }) }),
    migrate: () => request<{ success: boolean; message: string }>('/api/invoices/migrate', { method: 'POST' }),
    upload: (userId: string, file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('user_id', userId);
      // No Content-Type — the browser sets the multipart boundary itself.
      return fetch(`${BASE}/api/upload-csv`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: fd,
      }).then(r => r.json());
    },
  },

  // ─── Collections (reminders + automation) ────────────────
  collections: {
    sendReminder: (invoiceId: string) =>
      request<{ success: boolean; auto_sent: boolean; provider: string | null; payment_link: string | null; whatsapp_text: string; phone: string }>('/api/collections/send-reminder', {
        method: 'POST',
        body: JSON.stringify({ invoice_id: invoiceId }),
      }),
    bulkRemind: (minDays: number, tone: 'friendly' | 'firm' | 'urgent') =>
      request<{ success: boolean; total: number; sent: number; results: { id: string; name: string; sent: boolean }[] }>('/api/collections/bulk-remind', {
        method: 'POST',
        body: JSON.stringify({ min_days: minDays, tone }),
      }),
    summary: (userId: string) =>
      request<{ success: boolean; summary: any }>(`/api/collections/summary/${userId}`),
    timeline: (userId: string) =>
      request<{ success: boolean; timeline: any[] }>(`/api/collections/timeline/${userId}`),
  },

  // ─── Scanner ────────────────────────────────────────────
  scanner: {
    extract: (imageBase64: string, mimeType = 'image/jpeg') =>
      request<{ success?: boolean; extracted?: ExtractedInvoice; data?: ExtractedInvoice; error?: string }>('/api/scan-document', {
        method: 'POST',
        body: JSON.stringify({
          image: stripDataUrl(imageBase64),
          image_base64: ensureDataUrl(imageBase64, mimeType),
          mimeType,
          scan_type: 'invoice',
        }),
      }, 60_000),
  },

  // ─── AI Chat ─────────────────────────────────────────────
  aiChat: (userId: string, messages: ChatMessage[], businessName: string, model?: string) =>
    request<{ message: string; actions: string[]; navigate: string | null; waLinks: WaLink[]; sources?: ChatSource[]; model?: AnsweredBy | null; requested_model?: string }>('/api/ai-chat', {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, messages, business_name: businessName, ...(model && model !== 'auto' ? { model } : {}) }),
    }),

  // ─── WhatsApp ────────────────────────────────────────────
  generateMessage: (body: { customer_name: string; amount: number; days_overdue: number }) =>
    request<{ message: string }>('/api/generate-message', { method: 'POST', body: JSON.stringify(body) }),

  // ─── Calls ───────────────────────────────────────────────
  calls: {
    list: (userId: string) => request<{ calls: CallLog[] }>(`/api/calls/${userId}`),
    log: (body: object) => request<{ log: CallLog }>('/api/log-call', { method: 'POST', body: JSON.stringify(body) }),
  },

  // ─── ML Briefing ──────────────────────────────────────────
  briefing: () => request<{ success: boolean; briefing: string }>('/api/ml/briefing', { method: 'POST' }),

  // ─── Owner Briefing Agent (Phase 2C.8) ───────────────────
  ownerBriefingPreview: () =>
    request<OwnerBriefingResponse>('/api/agents/core.owner_briefing/preview'),

  // ─── Business State (canonical read-model, see lib/domain/intelligence/businessState.js) ───
  businessState: () => request<BusinessStateResponse>('/api/business-state'),

  // ─── Cortex health (track record of past recommendations, see server.js GET /api/cortex/health) ───
  cortexHealth: () => request<CortexHealthResponse>('/api/cortex/health'),

  // Reads audit_logs — a real, already-populated table (see
  // lib/services/orchestrator/audit.service.js on the backend) that had no
  // read path exposed anywhere until this endpoint.
  audit: {
    // `limit` (server.js caps at 200) lets Memory pull enough history to
    // group events by entity client-side — the route has no entity_id/type
    // filter param, so that grouping happens in the browser, not the server.
    list: (before?: string, limit?: number) => {
      const params = new URLSearchParams();
      if (before) params.set('before', before);
      if (limit) params.set('limit', String(limit));
      const qs = params.toString();
      return request<{ success: boolean; events: AuditEvent[] }>(`/api/audit${qs ? `?${qs}` : ''}`);
    },
  },

  // ─── Customer intelligence (drawer: Business State → Receivables Risk → Customer) ───
  customers: {
    intelligence: (name: string, phone?: string) =>
      request<CustomerIntelligenceResponse>(
        `/api/customers/intelligence?name=${encodeURIComponent(name)}${phone ? `&phone=${encodeURIComponent(phone)}` : ''}`
      ),
    // Phase 10 — portfolio-level revenue concentration + attention-ranked list.
    // Returns { enabled: false, ... } zeroed shape when the feature flag is off.
    portfolio: () => request<CustomerPortfolioResponse>('/api/customers/portfolio'),
  },

  // ─── AI Actions (approve/reject only — execution is a separate, existing pathway) ───
  aiActions: {
    // Priority 5 — Control Approvals. Real GET /api/ai-actions, tenant-scoped
    // server-side. Defaults to status=pending, matching the route's default.
    list: (status: 'pending' | 'all' = 'pending') =>
      request<{ success: boolean; actions: RankedAction[]; counts: Record<string, number>; total: number }>(
        `/api/ai-actions?status=${status}`
      ),
    updateStatus: (id: string, status: 'approved' | 'rejected' | 'done') =>
      request<{ success: boolean; action: RankedAction }>(`/api/ai-actions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },

  // ─── Supply Chain Intelligence (see server.js /api/intelligence/*, lib/domain/intelligence/supplyChainOrchestrator.js) ───
  // Every number here comes from a deterministic backend calculation — this
  // client layer never computes or estimates anything itself.
  intelligence: {
    signals: () => request<IntelligenceSignalsResponse>('/api/intelligence/signals'),
    impact: (signalId: string) => request<IntelligenceImpactResponse>(`/api/intelligence/signals/${signalId}/impact`),
    forecast: (signalId: string) => request<IntelligenceForecastResponse>(`/api/intelligence/signals/${signalId}/forecast`, { method: 'POST' }),
    actions: (signalId: string) => request<IntelligenceActionsResponse>(`/api/intelligence/signals/${signalId}/actions`, { method: 'POST' }),
    approveAndExecute: (actionId: string) =>
      request<IntelligenceExecutionResponse>(`/api/intelligence/actions/${actionId}/approve-and-execute`, { method: 'POST' }),
    verifyOutcome: (signalId: string) =>
      request<IntelligenceVerifyOutcomeResponse>(`/api/intelligence/signals/${signalId}/verify-outcome`, { method: 'POST' }),
    actionDetail: (actionId: string) =>
      request<IntelligenceActionDetailResponse>(`/api/intelligence/actions/${actionId}/detail`),
    listActions: (actionType: string) =>
      request<{ success: boolean; actions: IntelligenceAction[] }>(`/api/ai-actions?status=all&action_type=${encodeURIComponent(actionType)}&limit=100`),
    // Opportunity Engine (lib/routes/opportunities.js / opportunityPropagation.js
    // on the backend): real demand-rising + supplier-stable AND chain per
    // supplier. Only BOUNDED_OPPORTUNITY chains come back as rows; everything
    // else is folded into `summary` so the client never has to filter noise.
    opportunities: (userId: string) =>
      request<IntelligenceOpportunitiesResponse>(`/api/intelligence/opportunities/${encodeURIComponent(userId)}`),
    // Prepared V1 (lib/routes/prepared.js on the backend): real read-only
    // aggregation of pending ai_actions, triggered watches, real
    // BOUNDED_OPPORTUNITY chains, and forecast risk. Not a draft-generation
    // pipeline — no such capability exists.
    prepared: (userId: string) =>
      request<PreparedResponse>(`/api/intelligence/prepared/${encodeURIComponent(userId)}`),
    // Simulate V1 (lib/routes/scenarios.js / scenarioEngine.js / fxScenarioEngine.js
    // on the backend): baseline vs. hypothetical-scenario vs. delta, over the
    // tenant's own real invoices. Never computed client-side.
    scenarioInvoices: (userId: string, opts: { q?: string; id?: string; limit?: number } = {}) => {
      const qs = new URLSearchParams();
      if (opts.q) qs.set('q', opts.q);
      if (opts.id) qs.set('id', opts.id);
      if (opts.limit) qs.set('limit', String(opts.limit));
      const suffix = qs.toString() ? `?${qs}` : '';
      return request<{ invoices: ScenarioInvoice[]; total?: number; currencies?: string[]; limit?: number }>(
        `/api/intelligence/scenarios/${encodeURIComponent(userId)}/invoices${suffix}`
      );
    },
    simulateScenario: (
      userId: string,
      params: { targetInvoiceId: string; daysEarlier?: number; remainsUnpaid?: boolean }
    ) =>
      request<SimulateScenarioResponse>(`/api/intelligence/scenarios/${encodeURIComponent(userId)}`, {
        method: 'POST',
        body: JSON.stringify(params),
      }),
  },

  // ─── Watch (migration 046 / lib/routes/watches.js on the backend) ───
  // Real persisted watch conditions: create/list/update/pause/resume/delete
  // (soft — sets status='archived') plus an on-demand evaluate-now call.
  // Backend also runs these on a 15-min cron; this client layer never
  // computes triggered/nominal itself.
  watches: {
    list: (status?: string) =>
      request<{ watches: Watch[] }>(`/api/watches${status ? `?status=${encodeURIComponent(status)}` : ''}`),
    get: (id: string) => request<{ watch: Watch }>(`/api/watches/${id}`),
    create: (body: { name: string; description?: string; metric_key: string; condition_config: WatchConditionConfig; severity?: string }) =>
      request<{ watch: Watch }>('/api/watches', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: Partial<{ name: string; description: string; metric_key: string; condition_config: WatchConditionConfig; severity: string; status: string }>) =>
      request<{ watch: Watch }>(`/api/watches/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    remove: (id: string) => request<{ watch: Watch }>(`/api/watches/${id}`, { method: 'DELETE' }),
    evaluate: (id: string) =>
      request<{ watch: Watch; evaluation: { value: number | null; triggered: boolean; detail: unknown; error: string | null } }>(
        `/api/watches/${id}/evaluate`, { method: 'POST' }
      ),
  },

  // ─── Demo control (2xA meeting slice) — internal use only, never surfaced as a normal product control ───
  // Long timeout: the backend shells out to two CLI scripts (seed + trigger),
  // and cold Node process spawn on this host can take well over the default
  // 30s request timeout.
  demo2xa: {
    reset: () => request<{ success: boolean; triggerOutput?: string }>('/api/demo/2xa/reset', { method: 'POST' }, 120_000),
  },

  // ─── Bills ────────────────────────────────────────────────
  bills: {
    list: () => request<{ success: boolean; bills: any[] }>('/api/bills'),
    create: (body: any) => request<{ success: boolean; bill: any }>('/api/bills', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string | number, body: any) => request<{ success: boolean; bill: any }>(`/api/bills/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string | number) => request<{ success: boolean }>(`/api/bills/${id}`, { method: 'DELETE' }),
  },

  // ─── User Features ────────────────────────────────────────
  userFeatures: () => request<{ success: boolean; features: any }>('/api/user/features'),

  // ─── Khata ────────────────────────────────────────────────
  khata: {
    list: () => request<{ success: boolean; customers: any[] }>('/api/khata'),
    get: (name: string) => request<{ success: boolean; entries: any[]; summary: any }>(`/api/khata/${encodeURIComponent(name)}`),
    createEntry: (body: any) => request<{ success: boolean; entry: any }>('/api/khata/entry', { method: 'POST', body: JSON.stringify(body) }),
    deleteEntry: (id: string | number) => request<{ success: boolean }>(`/api/khata/entry/${id}`, { method: 'DELETE' }),
  },

  // ─── Attendance ──────────────────────────────────────────
  attendance: {
    listWorkers: () => request<{ success: boolean; workers: any[] }>('/api/workers'),
    list: (month?: string | number, year?: string | number) => {
      let path = '/api/attendance';
      if (month && year) path += `?month=${month}&year=${year}`;
      else if (month) path += `?month=${month}`;
      return request<{ success: boolean; attendance: any[] }>(path);
    },
    save: (body: any) => request<{ success: boolean; record: any }>('/api/attendance', { method: 'POST', body: JSON.stringify(body) }),
    salary: (month: string | number, year: string | number) => request<{ success: boolean; salary: any[] }>(`/api/attendance/salary?month=${month}&year=${year}`),
  },

  // ─── Priority ─────────────────────────────────────────────
  priority: (userId: string) =>
    request<{ priority_list: Invoice[] }>(`/api/calculate-priority/${userId}`, { method: 'POST' }),

  // ─── Cash Forecast ────────────────────────────────────────
  forecast: (userId: string, params: { current_cash?: number; daily_expenses?: number; days?: number }) => {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return request<ForecastResponse>(`/api/cash-forecast/${userId}?${qs}`);
  },

  // ─── Cash Forecast V2 (honest-contract, 7/14/30d) ────────
  forecastV2: (userId: string, horizon: 7 | 14 | 30) =>
    request<ForecastV2Response>(`/api/intelligence/forecast/v2/${userId}?horizon=${horizon}`),

  // ─── Inventory ───────────────────────────────────────────
  inventory: (userId: string) => request<{ products: Product[]; movements: Movement[]; summary: InventorySummary }>(`/api/inventory/${userId}`),

  // ─── CRM / Prospects ─────────────────────────────────────
  prospects: {
    list: (userId: string) => request<{ prospects: Prospect[] }>(`/api/prospects/${userId}`),
    create: (body: object) => request<{ prospect: Prospect }>('/api/prospects', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: object) =>
      request<{ prospect: Prospect }>(`/api/prospects/${id}`, { method: 'POST', body: JSON.stringify(body) }),
  },

  // ─── AI Insights ─────────────────────────────────────────
  aiInsights: (userId: string) => request<{ insights: Insight[]; stats: object }>(`/api/ai-insights/${userId}`),

  // ─── Dunning ─────────────────────────────────────────────
  dunning: {
    list: (userId: string) => request<{ rules: DunningRule[] }>(`/api/dunning/${userId}`),
    create: (body: object) => request<{ rule: DunningRule }>('/api/dunning', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: object) =>
      request<{ rule: DunningRule }>(`/api/dunning/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string) => request<{ success: boolean }>(`/api/dunning/${id}`, { method: 'DELETE' }),
  },

  // ─── Billing ─────────────────────────────────────────────
  billing: {
    createOrder: (body: { plan: string; period: string }) =>
      request<{ order: RazorpayOrder; key: string }>('/api/billing/create-order', { method: 'POST', body: JSON.stringify({ ...body, plan_id: body.plan }) }),
    verify: (body: object) => request<{ success: boolean }>('/api/billing/verify', { method: 'POST', body: JSON.stringify(body) }),
    history: () => request<{ history: BillingRecord[] }>('/api/billing/history'),
  },

  // ─── Settings ────────────────────────────────────────────
  settings: {
    get: () => request<{ settings: UserSettings }>('/api/settings'),
    deliveryStatus: () => request<DeliveryStatus>('/api/settings/delivery-status'),
    changePassword: (current_password: string, new_password: string) =>
      // Other sessions end; the answer carries a fresh session for this browser.
      request<{ success: boolean; message: string; token?: string; csrf_token?: string | null; user?: User }>('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ current_password, new_password }) }),
    update: (body: Partial<UserSettings>) =>
      request<{ settings: UserSettings }>('/api/settings', { method: 'PATCH', body: JSON.stringify(body) }),
    saveWhatsApp: (body: { provider: string; interakt_api_key?: string; wati_api_url?: string; wati_token?: string }) =>
      request<{ success: boolean; message: string }>('/api/settings/whatsapp', { method: 'POST', body: JSON.stringify(body) }),
    testWhatsApp: () =>
      request<{ success: boolean; provider: string; message: string }>('/api/settings/whatsapp/test', { method: 'POST' }),
    saveRazorpay: (body: { key_id: string; key_secret: string }) =>
      request<{ success: boolean; valid: boolean; message: string }>('/api/settings/razorpay', { method: 'POST', body: JSON.stringify(body) }),
    toggleAutomation: (enabled: boolean) =>
      request<{ success: boolean; automation_enabled: boolean }>('/api/settings/automation/toggle', { method: 'POST', body: JSON.stringify({ enabled }) }),
    saveTwilio: (body: { account_sid: string; auth_token: string; phone_number: string }) =>
      request<{ success: boolean; message: string }>('/api/settings/twilio', { method: 'POST', body: JSON.stringify(body) }),
  },

  // ─── Workers ─────────────────────────────────────────────
  workers: {
    list: () => request<{ success: boolean; workers: any[] }>('/api/workers'),
    create: (body: any) => request<{ success: boolean; worker: any }>('/api/workers', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string | number, body: any) => request<{ success: boolean; worker: any }>(`/api/workers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string | number) => request<{ success: boolean }>(`/api/workers/${id}`, { method: 'DELETE' }),
  },

  // ─── Voice ───────────────────────────────────────────────
  voice: {
    getWebhookUrl: () => request<{ success: boolean; url: string; webhook_url?: string; twilio_account_sid?: string; twilio_phone_number?: string }>('/api/voice/webhook-url'),
  },

  // ─── Sales ──────────────────────────────────────────────
  sales: {
    list: () => request<{ success: boolean; sales: any[] }>('/api/sales'),
    create: (body: any) => request<{ success: boolean; sale: any; receivable: any }>('/api/sales', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string | number, body: any) => request<{ success: boolean; sale: any }>('/api/sales/' + id, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string | number) => request<{ success: boolean }>('/api/sales/' + id, { method: 'DELETE' }),
    scan: (imageBase64: string, mimeType = 'image/jpeg') =>
      request<{ success: boolean; data: any }>('/api/sales/scan', {
        method: 'POST',
        body: JSON.stringify({ image: stripDataUrl(imageBase64), mimeType }),
      }, 60_000),
  },

  // ─── Purchases ──────────────────────────────────────────
  purchases: {
    list: () => request<{ success: boolean; purchases: any[] }>('/api/purchases'),
    create: (body: any) => request<{ success: boolean; purchase: any; supplier: any; inventory: any }>('/api/purchases', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string | number, body: any) => request<{ success: boolean; purchase: any }>('/api/purchases/' + id, { method: 'PATCH', body: JSON.stringify(body) }),
    delete: (id: string | number) => request<{ success: boolean }>('/api/purchases/' + id, { method: 'DELETE' }),
    scan: (imageBase64: string, mimeType = 'image/jpeg') =>
      request<{ success: boolean; data: any }>('/api/purchases/scan', {
        method: 'POST',
        body: JSON.stringify({ image: stripDataUrl(imageBase64), mimeType }),
      }, 60_000),
  },

  // ─── Suppliers ──────────────────────────────────────────
  suppliers: {
    list: (userId: string) => request<{ success: boolean; suppliers: any[] }>(`/api/suppliers/${userId}`),
  },

  // ─── Bank Ledger / Transactions ──────────────────────────
  transactions: {
    list: (userId: string) =>
      request<{ transactions: Transaction[]; summary: LedgerSummary }>(`/api/transactions/${userId}`),
    create: (body: {
      user_id: string; type: string; category: string; amount: string;
      party_name?: string; description?: string; transaction_date: string;
      payment_method?: string; reference?: string;
    }) => request<{ transaction: Transaction }>('/api/transactions', { method: 'POST', body: JSON.stringify(body) }),
    scan: (imageBase64: string, mimeType = 'image/jpeg') =>
      request<{ success?: boolean; data?: ExtractedTransaction; extracted?: ExtractedTransaction; error?: string }>('/api/transactions/scan', {
        method: 'POST',
        body: JSON.stringify({
          image: stripDataUrl(imageBase64),
          image_base64: ensureDataUrl(imageBase64, mimeType),
          mimeType,
          scan_type: 'transaction',
        }),
      }, 60_000),
    migrate: () => request<{ success: boolean }>('/api/transactions/migrate', { method: 'POST' }),
  },

  // ─── Data connections (Tally, file upload, etc.) ────────
  connections: {
    list: () => request<{ success: boolean; connections: DataConnection[] }>('/api/connections'),
    enrollTally: () => request<{ success: boolean; enrollmentCode: string; expiresAt: string }>('/api/connectors/tally/enrollment', { method: 'POST' }),
    tallyDevices: () => request<{ success: boolean; devices: Array<{ id: string; device_name?: string; created_at?: string; revoked_at?: string | null }> }>('/api/connectors/tally/devices'),
  },

  // ─── Connector platform (manifests + live state) ────────
  // See backend lib/connectors/*. State is derived only from rows a real
  // sync/import wrote; OAuth connectors report 'unavailable' until built.
  connectors: {
    list: () => request<{ success: boolean; connectors: Connector[] }>('/api/connectors'),
    pairing: (id: string) =>
      request<{ success: boolean; pairing: { connectorId: string; code: string; expiresAt: string; command: string } }>(`/api/connectors/${id}/pairing`, { method: 'POST' }),
    revokeTallyDevice: (deviceId: string) =>
      request<{ success: boolean }>(`/api/connectors/tally/devices/${deviceId}/revoke`, { method: 'POST' }),
    // Live app connectors (Zoho Books, QuickBooks, Razorpay, WhatsApp Business).
    // Each exists only while the backend reports it available (lib/connectors/apps).
    appConnectUrl: (id: string, returnTo = 'sources') =>
      request<{ success: boolean; url: string; scopes: string[] }>(`/api/connectors/${id}/connect-url?returnTo=${encodeURIComponent(returnTo)}`),
    appSaveKey: (id: string, values: Record<string, string>) =>
      request<{ success: boolean; account: AppConnectorAccount; sync: AppSyncResult | { error: string } | null }>(`/api/connectors/${id}/credentials`, { method: 'POST', body: JSON.stringify(values) }),
    appSync: (id: string) => request<{ success: boolean } & AppSyncResult>(`/api/connectors/${id}/sync`, { method: 'POST' }),
    appDisconnect: (id: string) => request<{ success: boolean }>(`/api/connectors/${id}/connection`, { method: 'DELETE' }),
    /** Downloads the bridge program as a file (authenticated). */
    async downloadBridge(id: string): Promise<{ filename: string; sha256: string | null }> {
      const res = await fetch(`${API_BASE}/api/connectors/${id}/bridge`, { headers: authHeaders(), credentials: 'include' });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const filename = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')?.[1] || 'tally-sync.mjs';
      const href = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = href; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      return { filename, sha256: res.headers.get('x-content-sha256') };
    },
  },

  // ─── Access review (admins; ADMIN_EMAILS on the backend) ─
  adminAccess: {
    list: (status?: string) =>
      request<{ success: boolean; applications: AccessApplicationRow[]; counts: Record<string, number> }>(`/api/admin/access/applications${status ? `?status=${encodeURIComponent(status)}` : ''}`),
    get: (id: string) => request<{ success: boolean; application: AccessApplicationDetail }>(`/api/admin/access/applications/${id}`),
    decide: (id: string, status: string, reviewNote?: string) =>
      request<{ success: boolean; downloadUrl: string | null; emailed: boolean; error?: string }>(`/api/admin/access/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status, reviewNote }) }),
    reissue: (id: string) =>
      request<{ success: boolean; downloadUrl: string; expiresAt: string; emailed: boolean }>(`/api/admin/access/applications/${id}/entitlement`, { method: 'POST' }),
  },

  // ─── Onboarding V2 (Business / Priorities / Connect) ────
  onboarding: {
    state: () =>
      request<{
        success: boolean;
        onboarding_done: boolean;
        hasBusinessData: boolean;
        shouldOnboard: boolean;
        profile: { company_name: string; company_website: string; country: string; role: string };
        priority_areas: string[];
      }>('/api/onboarding/state'),
    // Wire field is job_role, not role — the backend's authMiddleware
    // strips any req.body.role as a privilege-escalation guard, so a field
    // named `role` would silently vanish before the handler sees it.
    saveBusiness: (body: { company_name: string; company_website?: string; country: string; job_role?: string }) =>
      request<{ success: boolean; region?: RegionSettings | null }>('/api/onboarding/business', { method: 'POST', body: JSON.stringify(body) }),
    savePriorities: (priority_areas: string[]) =>
      request<{ success: boolean }>('/api/onboarding/priorities', { method: 'POST', body: JSON.stringify({ priority_areas }) }),
    complete: () => request<{ success: boolean }>('/api/onboarding/complete', { method: 'POST' }),
  },

  // ─── Region: country, currency, formats, timezone, tax label ─
  // Backend lib/routes/region.js. Stored as versioned definitions.
  region: {
    get: () => request<{ region: RegionSettings; options: RegionOptions }>('/api/settings/region'),
    update: (body: Partial<{ country: string | null; currency: string; locale: string | null; timezone: string; taxLabel: string | null }>) =>
      request<{ region: RegionSettings }>('/api/settings/region', { method: 'PUT', body: JSON.stringify(body) }),
  },

  // ─── Custom workflows (trigger → agent / condition / action steps) ─
  // Backend lib/routes/customWorkflows.js. Only built steps can be saved.
  customWorkflows: {
    catalog: () => request<WorkflowCatalog>('/api/custom-workflows/catalog'),
    list: () => request<{ workflows: CustomWorkflow[]; schedulerEnabled: boolean; timezone: string }>('/api/custom-workflows'),
    get: (id: string) => request<{ workflow: CustomWorkflow; runs: CustomWorkflowRun[] }>(`/api/custom-workflows/${id}`),
    create: (body: { name: string; description?: string; definition: WorkflowDefinition }) =>
      request<{ workflow: CustomWorkflow }>('/api/custom-workflows', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: { name?: string; description?: string; definition?: WorkflowDefinition }) =>
      request<{ workflow: CustomWorkflow }>(`/api/custom-workflows/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    remove: (id: string) => request<{ deleted: boolean }>(`/api/custom-workflows/${id}`, { method: 'DELETE' }),
    activate: (id: string) => request<{ workflow: CustomWorkflow }>(`/api/custom-workflows/${id}/activate`, { method: 'POST' }),
    pause: (id: string) => request<{ workflow: CustomWorkflow }>(`/api/custom-workflows/${id}/pause`, { method: 'POST' }),
    /** For an email or webhook trigger, `sample` is tested instead of the latest event (it is not stored). */
    run: (id: string, sample?: Record<string, unknown>) => request<{ run: { id: string; status: CustomWorkflowRun['status']; steps: CustomWorkflowRunStep[]; summary: string | null; error: string | null } }>(`/api/custom-workflows/${id}/run`, { method: 'POST', body: JSON.stringify(sample ? { sample } : {}) }),
    approvals: (status?: WorkflowApproval['status']) => request<{ approvals: WorkflowApproval[]; externalSendEnabled: boolean }>(`/api/custom-workflows/approvals${status ? `?status=${status}` : ''}`),
    approve: (id: string, edits?: { subject?: string; body?: string }) => request<{ approval: WorkflowApproval }>(`/api/custom-workflows/approvals/${id}/approve`, { method: 'POST', body: JSON.stringify(edits || {}) }),
    reject: (id: string) => request<{ approval: WorkflowApproval }>(`/api/custom-workflows/approvals/${id}/reject`, { method: 'POST' }),
    tasks: (status: 'OPEN' | 'DONE' | 'all' = 'OPEN') => request<{ tasks: WorkflowTask[] }>(`/api/custom-workflows/tasks?status=${status}`),
    taskDone: (id: string) => request<{ ok: boolean }>(`/api/custom-workflows/tasks/${id}/done`, { method: 'POST' }),
    taskReopen: (id: string) => request<{ ok: boolean }>(`/api/custom-workflows/tasks/${id}/reopen`, { method: 'POST' }),
  },

  // ─── Connect any software (backend lib/routes/connections.js) ─
  // Gmail (OAuth), incoming webhooks, HTTP APIs and Slack. Secrets are never
  // returned; a webhook URL and signing secret are shown once, at creation.
  integrations: {
    list: () => request<IntegrationsResponse>('/api/integrations'),
    create: (body: IntegrationCreate) => request<{ connection: Integration; webhookUrl?: string; signingSecret?: string }>('/api/integrations', { method: 'POST', body: JSON.stringify(body) }),
    enable: (id: string) => request<{ connection: Integration }>(`/api/integrations/${id}/enable`, { method: 'POST' }),
    disable: (id: string) => request<{ connection: Integration }>(`/api/integrations/${id}/disable`, { method: 'POST' }),
    rotate: (id: string) => request<{ webhookUrl: string }>(`/api/integrations/${id}/rotate`, { method: 'POST' }),
    remove: (id: string) => request<{ deleted: boolean }>(`/api/integrations/${id}`, { method: 'DELETE' }),
    events: (connectionId?: string) => request<{ events: IntegrationEvent[] }>(`/api/integrations/events${connectionId ? `?connectionId=${connectionId}` : ''}`),
    gmailCheck: () => request<{ status: 'OK' | 'NOT_CONNECTED' | 'AUTH_REQUIRED'; newMessages: number; workflowsRun: number }>('/api/integrations/gmail/check', { method: 'POST' }),
    /** Google's consent page. After it, Google returns to /sources or /workflows with ?gmail=connected|failed|cancelled. */
    gmailConnectUrl: (returnTo: 'sources' | 'workflows' = 'sources') => request<{ url: string; scopes: string[] }>(`/api/outreach/providers/gmail/connect-url?returnTo=${returnTo}`),
  },

  // Real-world event ingestion sources (USGS, FX, ...) — tenant-agnostic
  // registry health, not per-user data. See lib/world/freshnessCheck.js.
  world: {
    health: () => request<WorldHealthResponse>('/api/world/health'),
  },
};

export interface RegionSettings {
  country: string | null; currency: string; locale: string; timezone: string; taxLabel: string;
  explicit?: { currency: boolean; timezone: boolean; locale: boolean; taxLabel: boolean; country: boolean };
  definitionsVersion?: number;
}
export interface RegionOptions {
  countries: Array<{ code: string; name: string; currency: string; locale: string; timezone: string; taxLabel: string }>;
  currencies: string[];
}

export type WorkflowTrigger =
  | { type: 'manual' }
  | { type: 'schedule'; every: 'daily' | 'weekly'; hour: number; weekday?: 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' }
  | { type: 'email_received'; fromContains?: string; subjectContains?: string }
  | { type: 'webhook_received'; connectionId: string; eventType?: string };
export type WorkflowActionParams = {
  title?: string; message?: string; includeSummaryOf?: string; detail?: string; dueInDays?: number;
  to?: string; subject?: string; body?: string; replyToTrigger?: boolean;
  connectionId?: string; method?: string; path?: string;
};
export type WorkflowStep =
  | { id: string; type: 'agent'; agent: string; params?: Record<string, number> }
  | { id: string; type: 'condition'; signal: string; op: string; value?: number | string }
  | { id: string; type: 'action'; action: string; params: WorkflowActionParams };
export interface WorkflowDefinition { trigger: WorkflowTrigger; steps: WorkflowStep[] }
export type Availability = 'available' | 'coming_soon';
export type OutputUnit = 'count' | 'money' | 'week' | 'text' | 'any';
export interface WorkflowOutput { key: string; label: string; unit: OutputUnit; dynamic?: boolean }
export interface WorkflowCatalog {
  triggers: Array<{ type: WorkflowTrigger['type'] | string; name: string; summary: string; availability: Availability; reason?: string; schedulerEnabled?: boolean; requires?: string; outputs?: WorkflowOutput[] }>;
  agents: Array<{ key: string; name: string; summary: string; availability: Availability; reason?: string; needsTrigger?: string[];
    params?: Array<{ key: string; label: string; min: number; max: number; default: number }>;
    outputs: WorkflowOutput[] }>;
  actions: Array<{ key: string; name: string; summary: string; availability: Availability; reason?: string; external?: boolean; requires?: string; flag?: string; enabledOnServer?: boolean }>;
  operators: Array<{ key: string; label: string; needsValue: boolean; for?: Array<'number' | 'text'> }>;
  templates: Array<{ key: string; name: string; description: string; definition: WorkflowDefinition }>;
  limits: { maxSteps: number; maxWorkflows: number };
}
export interface CustomWorkflow {
  id: string; name: string; description: string | null; status: 'DRAFT' | 'ACTIVE' | 'PAUSED'; version: number;
  definition: WorkflowDefinition; createdAt: string; updatedAt: string;
  lastRun: { status: CustomWorkflowRun['status']; startedAt: string; summary: string | null } | null;
  runCount: number | null; nextRunAt: string | null; timezone: string;
}
export interface CustomWorkflowRunStep {
  id: string; type: 'trigger' | 'agent' | 'condition' | 'action';
  status: 'DONE' | 'PASSED' | 'NOT_MET' | 'SKIPPED' | 'BLOCKED' | 'FAILED' | 'WAITING_APPROVAL';
  summary?: string | null; durationMs?: number; agent?: string; agentRunId?: string | null; outputs?: Record<string, number | string | null>; actual?: number | string | null;
  approvalId?: string | null; httpStatus?: number; response?: string | null;
}
export interface CustomWorkflowRun {
  id: string; workflowVersion: number; trigger: string; status: 'RUNNING' | 'COMPLETED' | 'ENDED_BY_CONDITION' | 'FAILED' | 'BLOCKED';
  steps: CustomWorkflowRunStep[]; summary: string | null; error: string | null; startedAt: string; finishedAt: string | null;
}
export interface WorkflowApproval {
  id: string; workflowId: string | null; runId: string; stepId: string; kind: 'send_email';
  status: 'PENDING' | 'SENDING' | 'SENT' | 'REJECTED' | 'BLOCKED' | 'FAILED'; statusReason: string | null;
  to: string; subject: string; body: string; isReply: boolean; workflowName: string | null;
  result: { sentFrom: string | null; providerMessageId: string | null; alreadySent: boolean } | null;
  decidedAt: string | null; createdAt: string;
}
export interface WorkflowTask {
  id: string; title: string; detail: string | null; dueOn: string | null; status: 'OPEN' | 'DONE';
  workflowId: string | null; workflowName: string | null; createdAt: string; doneAt: string | null;
}

export type IntegrationAuth = 'none' | 'bearer' | 'header' | 'basic' | 'oauth2_client_credentials';
export interface Integration {
  id: string; kind: 'webhook_in' | 'http_api'; name: string; status: 'ACTIVE' | 'DISABLED'; preset: 'custom' | 'slack';
  baseUrl: string | null; authType: IntegrationAuth | null; headerName: string | null; signed: boolean | null; hasSecret: boolean;
  lastUsedAt: string | null; lastError: string | null; createdAt: string; urlHint?: string;
}
export interface GmailAccountStatus { id: string; address: string; status: string; statusReason: string | null; connectedAt: string; lastSuccessAt: string | null }
export interface IntegrationsResponse {
  connections: Integration[];
  gmail: { oauthConfigured: boolean; credentialsKeyConfigured: boolean; accounts: GmailAccountStatus[] };
  webhookBase: string;
}
export type IntegrationCreate =
  | { kind: 'webhook_in'; name: string; signed?: boolean }
  | { kind: 'http_api'; preset: 'slack'; name: string; webhookUrl: string }
  | { kind: 'http_api'; preset?: 'custom'; name: string; baseUrl: string; authType: IntegrationAuth; headerName?: string; secret?: string; tokenUrl?: string; clientId?: string; scope?: string };
export interface IntegrationEvent {
  id: string; source: 'webhook' | 'gmail'; connectionId: string | null; receivedAt: string; dispatchedAt: string | null;
  preview: { from?: string; subject?: string; eventType?: string | null; keys?: string[] };
}

// Bridge connectors (Tally) also report pairing / connected / syncing /
// delayed / revoked, derived from their latest sync run (lib/connectors/state.js).
export type ConnectorHealth = 'not_connected' | 'pairing' | 'connected' | 'syncing' | 'healthy' | 'delayed' | 'stale' | 'error' | 'revoked' | 'disconnected' | 'unavailable';
export interface Connector {
  id: string; sourceType: string | null; name: string; provider: string | null; category: string;
  authType: 'local_bridge' | 'file_import' | 'oauth' | 'api_key' | 'public_feed' | 'webhook' | 'link';
  connect?: { kind: 'oauth' | 'sheet_link' | 'http_api' | 'webhook_in' | 'api_key'; path?: string; preset?: string; requiresEnv?: string[]; fields?: AppConnectorField[] };
  /** A live app connector (backend lib/connectors/apps): read-only, behind a feature flag. */
  app?: boolean;
  /** Operational records it can bring in through Data feeds (products, components, orders, purchase_lines). */
  feedKinds?: string[];
  availability: 'available' | 'not_available'; syncMode: string; summary: string;
  unavailableReason?: string; objects: string[]; access: string[]; setup: string[];
  /** What Starlane can do through it: READ, SEARCH, SUBSCRIBE, WRITE, EXECUTE. */
  capabilities?: string[];
  state: {
    /** Canonical health (CONNECTED, STALE, AUTH_EXPIRED, ...) and what the connection allows. */
    canonicalHealth?: string; capabilityLabel?: string;
    health: ConnectorHealth; status: string | null; connectedAt: string | null; lastSyncAt: string | null; lastError: string | null;
    /** Bridge connectors: the latest succeeded run, and the latest attempt whatever its result. */
    lastSuccessAt?: string | null;
    lastAttempt?: { id: string; status: 'running' | 'succeeded' | 'failed'; startedAt: string; finishedAt: string | null; error: string | null; errorCode?: string | null } | null;
    devices: Array<{ id: string; name: string; status: 'ACTIVE' | 'REVOKED'; pairedAt: string; lastSeenAt: string | null; revokedAt: string | null }>;
    lastImport: { filename: string | null; status: string; completedAt: string | null; rowsAccepted: number; rowsRejected: number } | null;
    /** App connectors: the connected account, and (WhatsApp) messages received. */
    account?: { label: string | null; status: 'CONNECTED' | 'AUTH_REQUIRED'; connectedAt: string } | null;
    messagesReceived?: number;
  };
}

export interface AppConnectorField { name: string; label: string; secret: boolean; placeholder?: string; help?: string }
export interface AppConnectorAccount { id: string; connectorId: string; status: 'CONNECTED' | 'AUTH_REQUIRED'; statusReason: string | null; label: string | null; lastSyncAt: string | null; lastSuccessAt: string | null; lastError: string | null; connectedAt: string }
export interface AppSyncResult {
  runId: string;
  counts: { inserted: number; updated: number; unchanged: number; skippedOtherSource: number; rejected: number; customersCreated: number; customersMatched: number };
  rejected: Array<{ sourceId: string | null; reason: string }>;
}

export interface AccessEligibility { tier: 'ready' | 'review' | 'unsupported' | 'waitlist'; label: string; reasons: string[]; rules_version: string }
export interface AccessApplicationRow {
  id: string; name: string; email: string; company: string; website: string | null; role: string; company_size: string;
  industry: string; country: string; systems: string[]; other_systems: string | null; will_connect_systems: boolean;
  status: 'submitted' | 'reviewing' | 'approved' | 'waitlisted' | 'rejected' | 'expired';
  eligibility: AccessEligibility; review_note: string | null; reviewed_by: string | null; reviewed_at: string | null; created_at: string;
}
export interface AccessApplicationDetail extends AccessApplicationRow {
  problem: string; desired_outcome: string; notes: string | null;
  events: Array<{ from_status: string | null; to_status: string; actor: string; note: string | null; created_at: string }>;
  entitlements: Array<{ id: string; expires_at: string; revoked_at: string | null; created_by: string; created_at: string; downloads: number; last_download_at: string | null }>;
}

export interface WorldSourceHealth {
  source_id: string;
  provider: string;
  dataset: string;
  is_internal: boolean;
  status: 'FRESH' | 'STALE' | 'NEVER_SUCCEEDED' | string;
  last_success: string | null;
  last_failure: string | null;
  last_failure_reason: string | null;
  staleness_hours: number | null;
  cadence_hours: number;
  threshold_hours: number;
}

export interface WorldHealthResponse {
  success: boolean;
  sources: WorldSourceHealth[];
  stale_count: number;
  timestamp: string;
}

export interface DataConnection {
  id: string;
  user_id: string;
  source_type: string;
  status: string;
  connected_at: string | null;
  last_sync_at: string | null;
  last_sync_error: string | null;
  created_at: string;
  updated_at: string;
}

// ─── Auth helpers ─────────────────────────────────────────
// Persists the session. Async because switching to cookie mode is verified
// against the backend rather than assumed — see the auth mode notes above.
// Awaiting it is optional: the bearer fallback is written synchronously first,
// so a caller that navigates immediately is still authenticated either way.
export async function saveAuth(
  token: string | null | undefined,
  user: User,
  rememberMe = true,
  csrfToken?: string | null,
): Promise<AuthMode> {
  // Clear any leftover demo-mode flag so real accounts never see demo data
  localStorage.removeItem('vantro_demo');
  if (SAME_ORIGIN_API) {
    // The server set the session as a host-only HttpOnly cookie. Nothing secret
    // is stored here, and there is no fallback: if the cookie did not stick,
    // sign-in fails visibly instead of quietly keeping a readable token.
    if (!getCookie(HOST_CSRF_COOKIE)) {
      localStorage.removeItem('vantro_user');
      throw new Error('Sign-in could not be completed in this browser. Allow cookies for this site and try again.');
    }
    localStorage.setItem('vantro_user', JSON.stringify(user));
    setClientCookie(SESSION_COOKIE, '1', rememberMe ? 30 * 24 * 60 * 60 : 12 * 60 * 60);
    return 'cookie';
  }
  if (!token) throw new Error('Sign-in did not return a session.');
  localStorage.setItem('vantro_user', JSON.stringify(user));
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 : 12 * 60 * 60;
  setClientCookie(SESSION_COOKIE, '1', maxAge);

  // Write the bearer session first, unconditionally. It is the fallback, and
  // holding it until the cookie is proven means a blocked third-party cookie
  // degrades to the old behaviour instead of locking the user out.
  localStorage.setItem('vantro_token', token);
  setClientCookie(LEGACY_TOKEN_COOKIE, token, maxAge);
  setAuthMode('bearer');

  // No csrf_token means the backend has ENABLE_AUTH_COOKIES off and issued no
  // cookies — nothing to upgrade to.
  if (!csrfToken) return 'bearer';

  if (!(await cookieAuthWorks())) {
    // The backend set the cookie but the browser will not send it back, so the
    // JWT stays in localStorage. Less safe, but functional.
    console.warn('[auth] Cookie session was rejected by the browser — staying on bearer tokens.');
    return 'bearer';
  }

  // The cookie alone authenticated a request, so the readable copies can go.
  // Mirror the CSRF value into localStorage first — see the CSRF_TOKEN_KEY
  // comment above for why `document.cookie` can't read it back on its own.
  localStorage.setItem(CSRF_TOKEN_KEY, csrfToken);
  setAuthMode('cookie');
  localStorage.removeItem('vantro_token');
  clearClientCookie(LEGACY_TOKEN_COOKIE);
  return 'cookie';
}

export function getUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('vantro_user');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function clearAuth() {
  // Read auth headers before wiping storage — clearing first would drop the
  // CSRF header the logout call itself needs in cookie mode.
  const headers = authHeaders();
  localStorage.removeItem('vantro_token');
  localStorage.removeItem('vantro_user');
  localStorage.removeItem(AUTH_MODE_KEY);
  localStorage.removeItem(CSRF_TOKEN_KEY);
  clearClientCookie(LEGACY_TOKEN_COOKIE);
  clearClientCookie(SESSION_COOKIE);
  // The HttpOnly cookie can only be cleared server-side, so this call is what
  // actually ends a cookie-mode session — not best-effort cleanup.
  fetch(`${BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers,
  }).catch(() => {});
}

export function isLoggedIn(): boolean {
  // In cookie mode there is no readable token by design, so the non-HttpOnly
  // session marker set at login is the only client-side signal — same one
  // middleware.ts gates routes on.
  return (!!getToken() || !!getCookie(SESSION_COOKIE)) && !!getUser();
}

// ─── Types ────────────────────────────────────────────────
// Mirrors watches/watch_evaluations columns exactly (migrations/046_watches.sql).
export interface WatchConditionConfig {
  operator: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  threshold: number;
  min_days?: number;
  days?: number;
  current_cash?: number;
  entity_name?: string;
  [key: string]: unknown;
}

export interface Watch {
  id: string;
  user_id: string;
  created_by: string;
  name: string;
  description: string | null;
  metric_key: 'receivables_overdue_amount' | 'cash_forecast_runway_days' | 'customer_exposure_amount';
  condition_config: WatchConditionConfig;
  status: 'active' | 'paused' | 'archived';
  severity: 'low' | 'medium' | 'high' | 'critical';
  created_at: string;
  updated_at: string;
  last_evaluated_at: string | null;
  last_triggered_at: string | null;
}

export interface User {
  id: string;
  email: string;
  phone: string;
  business_name: string;
  plan: string;
  gstin?: string;
  created_at: string;
  industry?: string | null;
  business_size?: string | null;
  gst_registered?: boolean | null;
  has_workers?: boolean | null;
}

export interface UserSettings extends User {
  address?: string;
  logo_url?: string;
  whatsapp_phone?: string;
  whatsapp_token?: string;
  // Integration fields
  wa_provider?: 'interakt' | 'wati';
  interakt_api_key?: string; // masked on GET
  wati_api_url?: string;
  wati_token?: string;       // masked on GET
  razorpay_key_id?: string;
  automation_enabled?: boolean;
}

export interface Invoice {
  id: string;
  user_id: string;
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  invoice_amount: number;
  invoice_number?: string;
  payment_status: 'Pending' | 'Paid';
  days_overdue: number;
  invoice_date: string;
  due_date?: string;
  payment_date?: string;
  payment_amount?: number;
  payment_method?: string;
  // ISO code the invoice was booked in; null means the business currency.
  currency?: string | null;
  priority_score?: number;
  urgency?: string;
  notes?: string;
  // Reminder tracking
  payment_link?: string;
  payment_link_id?: string;
  last_reminder_sent?: string;
  reminder_count?: number;
  snooze_until?: string;
}

export interface InvoiceLineItem {
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  hsn?: string | null;
}

export interface InvoiceDetail extends Invoice {
  items?: InvoiceLineItem[] | null;
  // Present only when this invoice originated from the GST bills flow
  // (POST /api/bills) rather than the legacy invoices table.
  customer_gstin?: string | null;
  customer_address?: string | null;
  gst_rate?: number | null;
  is_interstate?: boolean;
  subtotal?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
}

export interface BusinessProfile {
  business_name?: string;
  gstin?: string;
  business_address?: string;
  city?: string;
  upi_id?: string;
  invoice_prefix?: string;
}

export interface Metrics {
  total_outstanding: number;
  total_payable?: number;
  total_paid: number;
  pending_invoices: number;
  total_customers: number;
  total_suppliers?: number;
  calls_made: number;
  avg_recovery_rate: number;
}

export interface Analytics {
  total_outstanding: number;
  total_recovered: number;
  recovery_rate: number;
  monthly_trend: { month: string; recovered: number }[];
  top_customers: { name: string; amount: number }[];
}

export interface Summary {
  total_outstanding: number;
  total_customers: number;
  most_overdue_days: number;
}

export interface CallLog {
  id: string;
  customer_name: string;
  customer_phone?: string;
  amount: number;
  notes?: string;
  did_pick_up: boolean;
  promised_payment_date?: string;
  called_at: string;
}

export interface Product {
  id: string;
  name: string;
  sku?: string;
  unit_price: number;
  current_stock: number;
  low_stock_alert: number;
  unit: string;
  category?: string;
}

export interface Movement {
  id: string;
  product_id: string;
  movement_type: 'in' | 'out';
  quantity: number;
  moved_at: string;
}

export interface InventorySummary {
  total_products: number;
  total_value: number;
  low_stock_count: number;
  out_of_stock_count: number;
}

export interface Prospect {
  id: string;
  name: string;
  phone?: string;
  business_type?: string;
  status: string;
  amount_stuck?: number;
  location?: string;
}

export interface Insight {
  title: string;
  insight: string;
  action: string;
  type: 'success' | 'warning' | 'danger' | 'info';
}

export interface DunningRule {
  id: string;
  name: string;
  trigger_day: number;
  action: 'whatsapp' | 'call' | 'email';
  tone: 'gentle' | 'firm' | 'urgent';
  enabled: boolean;
  sent?: number;
  paid?: number;
}

export interface BillingRecord {
  id: string;
  plan: string;
  payment_id: string;
  status: string;
  created_at: string;
  industry?: string | null;
  business_size?: string | null;
  gst_registered?: boolean | null;
  has_workers?: boolean | null;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
}

export interface ForecastResponse {
  cashStart: number;
  burnRate: number;
  avgDailyCollections: number;
  totalOutstanding: number;
  scenarios: Record<string, { curve: { day: number; cash: number }[]; endCash: number; runwayDays: number }>;
}

export interface ForecastV2Response {
  success: boolean;
  horizon_days: number;
  observed: { date: string; net_change: number }[];
  predicted: { day: number; cash: number }[];
  uncertainty_interval: {
    note: string;
    low_curve: { day: number; cash: number }[];
    high_curve: { day: number; cash: number }[];
  };
  model_metadata: { name: string; version: string };
  models: { name: string; version: string; daily_net_change_prediction: number; interval: { low: number; high: number } | null }[];
  generated_at: string;
  data_freshness: string | null;
  insufficientData: boolean;
  insufficientDataReason: string | null;
}

export interface ExtractedInvoice {
  customer_name: string;
  customer_phone?: string;
  customer_gstin?: string;
  supplier_name?: string;
  seller_gstin?: string;
  invoice_number?: string;
  total_amount?: number;
  invoice_amount?: number;
  invoice_date?: string;
  due_date?: string;
  notes?: string;
  items?: string | { description?: string; qty?: number; unit?: string; price?: number; amount?: number }[];
}

export interface ExtractedTransaction {
  type?: 'in' | 'out';
  category?: string;
  amount?: number | string;
  party_name?: string;
  description?: string;
  transaction_date?: string;
  payment_method?: string;
  reference?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface WaLink {
  to: string;
  phone: string;
  message: string;
  url: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  type: 'in' | 'out';
  category: string;
  amount: number;
  party_name?: string;
  description?: string;
  notes?: string;
  transaction_date: string;
  payment_method?: string;
  reference?: string;
  created_at?: string;
}

export interface LedgerSummary {
  totalIn: number;
  totalOut: number;
  balance: number;
  monthIn: number;
  monthOut: number;
  monthBalance: number;
}

// ─── RAG Evidence Contract Types (Phase 2C.12) ───────────────────────────────

export interface EvidenceItem {
  id: string;
  source_type: string;
  source_id: string;
  label?: string;
  excerpt?: string;
  amount?: number;
  currency?: string;
  created_at?: string;
  updated_at?: string;
  confidence?: number;
  metadata?: Record<string, unknown>;
}

export interface AgentClaim {
  id: string;
  claim: string;
  claim_type: 'summary' | 'risk' | 'opportunity' | 'action' | 'warning';
  evidence_ids: string[];
  confidence: number;
  safe_to_show_claim: boolean;
  blocked_reason?: string;
  risk_level?: 'low' | 'medium' | 'high' | 'critical';
}

export interface AgentRecommendation {
  id: string;
  title: string;
  description: string;
  action_type: string;
  evidence_ids: string[];
  confidence: number;
  requires_human_approval: boolean;
  safe_to_auto_execute: false;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
}

export interface OwnerBriefingEvidenceContract {
  briefing_id: string;
  generated_at: string;
  agent: 'core.owner_briefing' | string;
  tenant_id?: string;
  user_id?: string;
  summary: string;
  claims: AgentClaim[];
  recommendations: AgentRecommendation[];
  evidence: EvidenceItem[];
  confidence: number;
  safe_to_show: boolean;
  blocked_claim_count: number;
  evidence_source_ids: string[];
  audit_id?: string;
  fallback_reason?: string;
  contract_version?: string;
}

// ─── Owner Briefing Agent Types (Phase 2C.8) ─────────────────────────────────
export interface OwnerBriefingAction {
  action_id: string;
  action_type: string;
  title: string;
  explanation: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  entity_type?: string;
  entity_id?: string;
  suggested_next_step: string;
  approval_required: boolean;
  safe_to_auto_execute: boolean;
}

export interface OwnerBriefingSection {
  section_id: string;
  title: string;
  priority: string;
  summary: string;
  items: Record<string, unknown>[];
  source_tables: string[];
  confidence: number;
  action_required: boolean;
}

// ─── Business State (canonical read-model) ───────────────────────────────
// Mirrors lib/domain/intelligence/businessState.js's exact return shape on the
// backend — do not add fields here that the backend doesn't actually return.
export interface OverallState {
  state: 'HEALTHY' | 'UNDER_PRESSURE' | 'NEEDS_ATTENTION';
  reasons: string[];
  computedFrom: { urgentActionCount: number; highRiskCustomerCount: number; cashflowGapPct: number | null };
}

export interface RankedActionCustomer {
  id: string;
  name?: string;
  phone?: string;
  credit_risk_score?: number;
  collection_priority_score?: number;
  score_reason?: string | null;
}

// Day 7 — cashRiskNarrative.js's real output shape (lib/domain/intelligence/cashRiskNarrative.js).
// Additive only. When insufficientEvidence is true, no other fields are populated
// (render calmly — never a scary state for missing evidence).
export interface CashRiskNarrativeEvidenceItem {
  type: 'score_trajectory' | 'revenue_concentration' | 'observed_payer_pattern';
  claim: string;
  sourceRows?: Array<{ table: string; id: string; recorded_at: string; credit_risk_score: number }>;
  honestyNote?: string; // e.g. "2-point comparison only" — the trajectory disclaimer
  sharePct?: number;
  payer_reference?: string;
  count?: number;
  total_amount?: number;
}

export interface CashRiskNarrative {
  insufficientEvidence: boolean;
  reasons?: string[]; // present when insufficientEvidence is true
  trajectory?: 'UNKNOWN' | 'DETERIORATING' | 'IMPROVING' | 'STABLE';
  observation?: string;
  what_changed?: string;
  evidence?: CashRiskNarrativeEvidenceItem[];
  relationship_context?: string;
  why_it_matters?: string;
  likely_consequence?: string;
  recommended_action?: string;
  confidence_components?: {
    trajectory_confidence: number;
    concentration_confidence: number;
    payer_pattern_confidence: number;
  };
  customer?: { id: string; name: string };
  generatedAt?: string;
}

// Day 7 Part 6 — priorityScoring.js's real output shape. Optional/additive;
// callers must fall back to existing priority/risk_level sort when absent.
export interface PriorityScoreV2Component {
  value: number;
  known: boolean;
}

export interface PriorityScoreV2 {
  priorityScoreV2: number;
  components: {
    monetaryExposure: PriorityScoreV2Component;
    urgency: PriorityScoreV2Component;
    deterioration: PriorityScoreV2Component;
    concentration: PriorityScoreV2Component;
    confidence: PriorityScoreV2Component;
  };
  weights: {
    monetaryExposure: number;
    urgency: number;
    deterioration: number;
    concentration: number;
    confidence: number;
  };
}

export interface RankedAction {
  id: string;
  action_type: string;
  title: string;
  description: string;
  priority: 'urgent' | 'high' | 'medium' | 'low';
  risk_level: 'high' | 'medium' | 'low' | null;
  requires_approval: boolean;
  recommended_message: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  customer: RankedActionCustomer | null;
  created_at: string;
  // Present on rows returned by GET /api/ai-actions (Priority 5 — Control
  // Approvals list) but not on businessState()'s rankedActions shape, which
  // is why these are optional rather than required.
  status?: 'pending' | 'approved' | 'rejected' | 'done' | 'cancelled' | 'executing' | 'failed' | 'execution_unknown' | string;
  approved_at?: string | null;
  completed_at?: string | null;
  updated_at?: string | null;
  suggested_by?: string | null;
  reason_json?: Record<string, unknown> | null;
  // Raw shape from the list route's server-side join hydration ({name, phone}
  // or null) — distinct from the richer `customer` field above.
  customers?: { name: string; phone: string } | null;
  // Day 7 — additive enrichment (lib/domain/intelligence/businessState.js's
  // enrichRowsWithDay7Intelligence). Only present when a customer is attached
  // AND the underlying evidence honestly cleared the bar (insufficientEvidence
  // narratives are never attached to the row at all).
  cashRiskNarrative?: CashRiskNarrative;
  priorityScoreV2?: PriorityScoreV2;
}

export interface BrainSummary {
  asOf: string;
  generatedAt: string;
  kpis: {
    salesThis: number; salesPrev: number; salesDelta: number;
    grossProfit: number; margin: number; netCashFlow: number;
    cashIn: number; cashOut: number; receivable: number; payable: number;
    // False when there is zero purchase/cost data recorded anywhere in the
    // lookback window — lets the UI say "no costs recorded yet" instead of
    // presenting a suspicious 100% margin as if it were a real number.
    hasCostData: boolean;
  };
  position: {
    receivable: number; payable: number; net: number;
    setoffTotal: number; customerCount: number; supplierCount: number;
  };
  // Per-customer / per-supplier breakdowns behind `position`'s totals —
  // "who owes me, and how late" (daysLate from the invoice's own
  // days_overdue field) and "who I still owe, and by when" (dueDate is the
  // nearest due_date among that supplier's unpaid purchases, if any).
  receivables: Array<{ name: string; amount: number; daysLate: number }>;
  payables: Array<{ name: string; amount: number; dueDate: string | null }>;
  setoff: Array<{ name: string; settle: number }>;
  actions: Array<{ sev: 'hi' | 'mid' | 'lo'; title: string; sub: string; value: number | null }>;
  approximations: { grossProfit: string; cash: string };
  // Real 6-month sales trend (already computed by brainSummary.js, just not
  // wired into the UI before now — see BusinessSummarySection.tsx's sparkline).
  salesTrend: Array<{ key: string; m: string; s: number }>;
  // products intentionally left untyped here — not consumed by Business State V1.
  products: unknown[];
}

// Day 7 Part 3B — lib/world/businessStateBoundary.js's getWorldExposureStatus()
// real three-state contract. NEVER render DATA_INCOMPLETE and NO_MATERIAL_SIGNALS
// as the same message — they mean genuinely different things (unknown exposure
// vs. verified-but-currently-quiet). Never use FX/currency-risk copy for this —
// it is LOCATION/exposure data (LOCATED_IN/OPERATES_IN), not currency-denominated risk.
export interface IntelligenceReadiness {
  organization_country: 'known' | 'unknown';
  base_currency: 'known' | 'unknown';
  suppliers_with_country: string; // "known/total" e.g. "2/8"
  suppliers_with_currency: string;
  customers_with_country: string;
  customers_with_currency: string;
  external_intelligence_ready: 'none' | 'partial' | 'full';
  generated_at: string;
}

export interface ExternalConditionsSignal {
  signalId: string;
  status: string;
  impactStatus: string;
  affectedBusinessDimensions: string[];
  whyExists: string;
  materialityComponents?: Record<string, unknown>;
  rankScore?: number;
}

export interface ExternalConditions {
  world_exposure_status: 'DATA_INCOMPLETE' | 'NO_MATERIAL_SIGNALS' | 'signals_present';
  reason: string;
  verified_exposure_count?: number;
  signals: ExternalConditionsSignal[];
  intelligence_readiness?: IntelligenceReadiness | { error: string; message: string };
  error?: string; // present on the loadBusinessState fallback when the section itself failed
}

export interface BusinessState {
  overallState: OverallState | null; // null when there isn't enough data to classify honestly — never fabricate a verdict
  rankedActions: RankedAction[];
  receivablesRisk: RankedAction[];
  payablesRisk: RankedAction[];
  cashflow: { expected_inflow: number; expected_outflow: number; error?: string };
  brain: BrainSummary | null; // null if brain_dashboard_enabled is off, or that section failed — see `sections.brain`
  externalConditions?: ExternalConditions; // Day 7 Part 3B — additive-only
  sections?: { rankedActions: 'ok' | 'error'; cashflow: 'ok' | 'error'; brain: 'ok' | 'disabled' | 'error'; externalConditions?: 'ok' | 'error' };
  generatedAt: string;
}

export interface BusinessStateResponse {
  success: true;
  businessState: BusinessState;
  _cached?: boolean;
}

// ─── Cortex health (track record of past recommendations) ───────────────
// Mirrors server.js GET /api/cortex/health's exact response shape — by_action_type
// is additive-only grouping of the already-fetched ai_actions.outcome rows.
export interface CortexHealthActionTypeBreakdown {
  effective: number;
  ineffective: number;
  unknown: number;
  rate: number | null; // null when this type has 0 evaluated actions
}

export interface CortexHealthStats {
  pending_actions: number;
  pending_by_priority: { urgent: number; high: number; medium: number; low: number };
  customer_scores: number;
  active_plans: number;
  memory_entries: number;
  evaluated_actions: number;
  effectiveness_rate: number | null;
  effective_count: number;
  ineffective_count: number;
  by_action_type: Record<string, CortexHealthActionTypeBreakdown>;
}

export interface CortexHealthResponse {
  success: true;
  flags: Record<string, boolean>;
  stats: CortexHealthStats;
}

// Mirrors the real audit_logs row shape (migrations/001_cortex_foundation.sql
// on the backend) — nothing here is invented.
export interface AuditEvent {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_value_json?: unknown;
  new_value_json: unknown;
  created_at: string;
  // Decision steps carry who acted, through which agent and model, and the outcome.
  source?: 'ledger' | 'decision';
  title?: string | null;
  actor?: string | null;
  model?: string | null;
  result?: string | null;
}

// ─── Customer intelligence (drawer view) ─────────────────────────────────
// Mirrors GET /api/customers/intelligence's exact return shape (server.js).
export interface CustomerIntelligenceResponse {
  success: boolean;
  customer_id: string | null;
  name: string;
  score: {
    credit_risk_score: number;
    collection_priority_score: number;
    promise_reliability_score: number;
    average_delay_days: number;
    max_delay_days: number;
    broken_promise_count: number;
    tier: 'HIGH_RISK' | 'MEDIUM' | 'LOW';
    credit_recommendation: string;
    last_calculated_at: string | null;
  };
  summary: {
    total_outstanding: number;
    overdue_count: number;
    active_promises: number;
    broken_promises: number;
    pending_actions: number;
  };
  promises: Array<{ promised_amount: number; promised_date: string; status: string; created_at: string }>;
  actions: Array<{ action_type: string; title: string; priority: string; status: string; created_at: string }>;
  invoices: Array<{ id: string; invoice_amount: number; payment_status: string; due_date: string; days_overdue: number; created_at: string }>;
  memories: Array<{ memory_key: string; memory_value: unknown; updated_at: string }>;
  // Phase 4 additions — raw evidence from Phase 3's temporal-history tables (customer_score_history,
  // business_events) and the already-computed score_reason_json, previously fetched then discarded.
  scoreHistory?: Array<{
    id: string;
    user_id: string;
    customer_id: string;
    credit_risk_score: number | null;
    promise_reliability_score: number | null;
    broken_promise_count: number | null;
    collection_priority_score: number | null;
    recorded_at: string;
  }>;
  riskEvents?: Array<{
    id: string;
    user_id: string;
    event_type: string;
    entity_type: string | null;
    entity_id: string | null;
    actor_type: string;
    actor_id: string | null;
    payload_json: unknown;
    created_at: string;
  }>;
  scoreReason?: unknown | null;
  // Phase 10 — Customer & Revenue Intelligence. null when the
  // customer_revenue_intelligence feature flag is off or the customer could
  // not be resolved; every populated field always carries a plain-language
  // `evidence` string alongside its number(s) — never a bare figure.
  revenue?: CustomerRevenueBlock | null;
}

export interface CustomerRevenueBlock {
  value: { windowDays: number; revenue: number; orderCount: number; aov: number; evidence: string };
  momentum: {
    status: 'GROWING' | 'DECLINING' | 'FLAT' | 'INSUFFICIENT_HISTORY';
    changePct: number | null;
    evidence: string;
  };
  concentration: { share: number; sharePct: number; isConcentrationRisk: boolean; evidence: string };
  dormancy: { isDormant: boolean; daysSinceLastSale: number | null; avgGapDays: number | null; evidence: string };
  health: { label: 'DORMANT' | 'AT_RISK' | 'WATCH' | 'GROWING' | 'HEALTHY'; evidence: string[] };
}

// Phase 10 — GET /api/customers/portfolio (revenueIntelligence.service.js computePortfolio()).
export interface CustomerPortfolioEntry {
  customerId: string | null;
  customerName: string;
  revenue: number;
  orderCount: number;
  aov: number;
  concentration: { share: number; sharePct: number; isConcentrationRisk: boolean; evidence: string };
  momentum: { status: string; changePct: number | null; evidence: string };
  dormancy: { isDormant: boolean; daysSinceLastSale: number | null; avgGapDays: number | null; evidence: string };
  creditRiskScore: number;
  trajectory: string;
  healthLabel: 'DORMANT' | 'AT_RISK' | 'WATCH' | 'GROWING' | 'HEALTHY';
  healthEvidence: string[];
  attentionScore: number;
  evidence: string[];
}
export interface CustomerPortfolioResponse {
  enabled: boolean;
  customers: CustomerPortfolioEntry[];
  tenantRevenue: number;
  windowDays?: number;
  top1SharePct: number;
  top3SharePct: number;
  top5SharePct: number;
  concentrationRiskCount: number;
}

export interface OwnerBriefingResponse {
  agent_id: string;
  status: string;
  user_id?: string;
  generated_at?: string;
  briefing_date?: string;
  headline: string;
  risk_summary: string;
  cash_summary: string;
  sections: OwnerBriefingSection[];
  top_actions: OwnerBriefingAction[];
  total_actions: number;
  duration_ms: number;
  audit_context: string;
  data_quality_summary?: unknown;
  cost_route_summary?: unknown;
  policy_summary?: unknown;
  evidence_contract?: OwnerBriefingEvidenceContract;
}


// ─── Supply Chain Intelligence types (mirrors lib/domain/intelligence/supplyChainOrchestrator.js + business_signals/ai_actions/predictions table shapes exactly — see server.js /api/intelligence/*) ───

export interface IntelligenceSignal {
  id: string;
  user_id: string;
  world_event_id: string;
  related_entity_type: string;
  related_entity_id: string;
  transmission_channel_id: string;
  plausibility_confidence: number | null;
  evidence_notes: string | null;
  created_at: string;
  status: 'CANDIDATE' | 'ACTIVE' | 'UPDATED' | string;
  business_exposure_id: string;
  first_detected_at: string;
  last_updated_at: string;
  why_exists: string;
  affected_business_dimensions: string[];
  impact_status: string;
  event_title: string | null;
  event_type: string | null;
  event_observed_at: string | null;
}

export interface IntelligenceSignalsResponse {
  success: boolean;
  signals: IntelligenceSignal[];
}

// Opportunity Engine step-level result (see checkDemandRisingStep /
// checkSupplierStableStep in lib/domain/intelligence/opportunityPropagation.js).
export interface OpportunityChainStep {
  step: string;
  label: 'OBSERVED' | 'DERIVED' | 'INSUFFICIENT_DATA' | 'ERROR' | string;
  supported: boolean;
  reason: string;
  evidence?: { recentTotal: number; priorTotal: number; recentCount: number; priorCount: number; pctChange: number };
}

export interface IntelligenceOpportunity {
  opportunity: string;
  affectedEntities: { supplierId: string; supplierName: string };
  evidence: OpportunityChainStep[];
  sourceState: string;
  materiality: number | null;
  reasoning: string;
  timestamp: string;
}

export interface IntelligenceOpportunitiesResponse {
  opportunities: IntelligenceOpportunity[];
  summary: { suppliersEvaluated: number; boundedOpportunities: number; noSignal: number; insufficientData: number };
  generatedAt: string;
}

// ─── Prepared V1 (lib/routes/prepared.js) ────────────────
// Real read-only aggregation, not a draft-generation pipeline. See
// lib/routes/prepared.js on the backend for the honesty rationale.
export interface PreparedCard {
  id: string;
  trigger: string;
  timestamp: string | null;
  summary: string;
  detail: string | null;
  relates: Record<string, unknown>;
  evidence: unknown;
  approve_does: string;
  secondary: string;
  priority: string | null;
  status?: string;
  source: string;
}

export interface PreparedResponse {
  for_you: PreparedCard[];
  needs_you: PreparedCard[];
  upcoming: PreparedCard[];
  completed: PreparedCard[];
  dismissed: PreparedCard[];
  counts: { for_you: number; needs_you: number; upcoming: number; completed: number; dismissed: number };
  generatedAt: string;
  sourcesChecked: Record<string, unknown>;
}

// ─── Simulate V1 (lib/routes/scenarios.js) ────────────────
export interface ScenarioInvoice {
  id: string;
  customer_id: string | null;
  customer_name: string | null;
  invoice_amount: number;
  payment_status: string | null;
  days_overdue: number | null;
  due_date: string | null;
  invoice_date: string | null;
  currency: string | null;
}

export interface CashConsequenceCase {
  label: string;
  cashImpact: number;
  horizonDays: number;
  reason: string;
  keyDependency: { invoiceId: string; customerName: string; amount?: number; daysOverdue?: number } | null;
}

export interface CashConsequenceBaseline {
  userId: string;
  status: 'PROJECTED' | 'NO_OPEN_RECEIVABLES';
  totalOpenReceivables?: number;
  totalOverdue?: number;
  cases?: { baseline: CashConsequenceCase; bestReasonable: CashConsequenceCase; stress: CashConsequenceCase } | null;
  projection?: unknown;
  generatedAt: string;
  reason?: string;
}

export interface ScenarioProjection {
  kind: 'SCENARIO';
  label?: string;
  scenarioName?: string;
  baseline_state: { totalOpenReceivables: number; totalOverdue: number };
  assumptions: { assumption: string; basis: string; strength: string }[];
  projected_state: { cashImpactDelta: number; projectedTotalOverdue: number; narrative: string };
  uncertainty: unknown;
  evidence: unknown[];
  invalidation_conditions: string[];
}

export interface ScenarioComparison {
  baselineLabel: string;
  scenarioLabel: string;
  baselineTotalOverdue: number;
  scenarioProjectedTotalOverdue: number;
  delta: number;
  direction: 'IMPROVEMENT_VS_BASELINE' | 'WORSE_VS_BASELINE' | 'NO_CHANGE_VS_BASELINE';
  uncertainty: unknown;
  note: string;
}

export interface FxScenarioResult {
  impact_mode: 'NO_EFFECT' | 'INSUFFICIENT_CONTEXT' | 'SCENARIO_ONLY' | string;
  label?: string;
  chain?: unknown;
  reason: string;
}

export interface SimulateScenarioResponse {
  baseline: CashConsequenceBaseline;
  simulated: ScenarioProjection;
  delta: ScenarioComparison;
  fx: FxScenarioResult;
  generatedAt: string;
}

// Every claim in the causal chain is tagged with one of these kinds — the
// frontend must never blur them (see EVIDENCE_KIND in supplyChainOrchestrator.js).
export type EvidenceKind =
  | 'OBSERVED_FACT'
  | 'CALCULATED_FACT'
  | 'ASSUMPTION'
  | 'FORECAST'
  | 'EXTERNAL_EVIDENCE'
  | 'INTERNAL_EVIDENCE';

export interface IntelligenceEvidenceItem {
  kind: EvidenceKind;
  label: string;
  detail: string;
  source: string;
  timestamp?: string | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
}

export interface CoverageResult {
  sufficientData: boolean;
  coverageDays?: number;
  reason?: string;
}

export interface StockoutResult {
  sufficientData: boolean;
  alreadyBelowSafetyStock?: boolean;
  daysUntilStockout?: number;
  stockoutDate?: string;
  reason?: string;
}

export interface AffectedFinishedProduct {
  finishedProductId: string;
  quantityPerUnit: number;
}

export interface AffectedDemand {
  sufficientData: boolean;
  affectedOrderCount: number;
  affectedOrderIds: string[];
  affectedLineItems: Array<{ order_id: string; product_id: string; quantity: number; unit_price: number; needed_by: string | null; customer_name?: string; status?: string }>;
}

export interface RevenueExposureResult {
  sufficientData: boolean;
  totalRevenueExposure: number;
  excludedLineCount: number;
}

export interface ImpactComponent {
  component: { id: string; name: string; sku: string };
  coverage: CoverageResult;
  stockout: StockoutResult;
  affectedFinishedProducts: AffectedFinishedProduct[];
  affectedDemand: AffectedDemand;
  revenueExposure: RevenueExposureResult;
  alternateSource: { id: string; name: string } | null;
  leadTimeDays: number | null;
}

export interface SignalImpact {
  signal: IntelligenceSignal & {
    event_summary?: string | null;
    event_source_url?: string | null;
    magnitude?: number | null;
    magnitude_unit?: string | null;
    event_confidence?: number | null;
    channel_code?: string | null;
    mechanism?: string | null;
    rule_explanation?: string | null;
  };
  supplier?: { id: string; name: string; country: string };
  evidence: IntelligenceEvidenceItem[];
  sufficientDataForQuantification: boolean;
  reason?: string;
  components?: ImpactComponent[];
  totalRevenueExposure?: number;
}

export interface IntelligenceImpactResponse {
  success: boolean;
  impact: SignalImpact;
}

export interface IntelligencePrediction {
  id: string;
  entity_id: string;
  target: string;
  horizon_days: number;
  point_estimate: number | null;
  data_quality: 'sufficient' | 'insufficient';
  evidence: { signalId: string; projectedDate: string; stockout: StockoutResult };
  as_of: string;
}

export interface IntelligenceForecastResponse {
  success: boolean;
  predictions: IntelligencePrediction[];
}

export interface RankedInterventionOption {
  id: string;
  label: string;
  cost: number;
  leadTimeDays: number | null;
  benefitToCostRatio: number;
  avoidedRevenueExposure: number;
}

export interface IntelligenceAction {
  id: string;
  user_id: string;
  action_type: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  // "Close the Loop" mission: widened (migration 045) with real in-flight/
  // failure states — a failed or ambiguous execution is never left looking
  // like it's still just 'approved'.
  status: 'pending' | 'approved' | 'rejected' | 'done' | 'expired' | 'system_blocked' | 'executing' | 'failed' | 'execution_unknown' | 'cancelled';
  supplier_id: string | null;
  risk_level: 'low' | 'medium' | 'high';
  requires_approval: boolean;
  reason_json: { signalId: string; componentId: string; rankedOptions: RankedInterventionOption[] };
  // Exact, frozen execution payload shown to the user before approval —
  // never recomputed or modified after the row is created (migration 045).
  parameters?: {
    supplier: { id: string; name: string; phone: string | null };
    products: Array<{ id: string; name: string; sku: string; quantity: number }>;
    currency: string | null;
    delivery_target_days: number | null;
    notes: string;
  } | null;
  // What this action is predicted to accomplish, recorded BEFORE execution.
  expected_effect?: { metric: string; baseline_value: number; target_value?: number; expected_value: number; revenue_protected: number } | null;
  outcome?: 'effective' | 'ineffective' | null;
  outcome_at?: string | null;
  outcome_notes?: string | null;
  last_execution_error?: string | null;
  execution_attempts?: number;
  approved_by?: string | null;
  approved_at?: string | null;
  completed_at?: string | null;
  created_at: string;
}

export interface ActionExecutionRecord {
  id: string;
  channel: string;
  provider_message_id: string | null;
  status: string;
  sent_at: string | null;
  failed_reason: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export interface ActionOutcomeRow {
  id: string;
  verification_type: string;
  expected_metric: string;
  expected_value: number | null;
  observed_metric: string | null;
  observed_value: number | null;
  status: 'PENDING' | 'MET' | 'NOT_MET' | 'INCONCLUSIVE';
  evidence: unknown;
  verified_at: string | null;
  created_at: string;
}

export interface IntelligenceActionDetailResponse {
  success: boolean;
  action: IntelligenceAction;
  evidence: IntelligenceEvidenceItem[] | null;
  executionRecords: ActionExecutionRecord[];
  purchaseOrders: Array<{ id: string; supplier_name: string; items: unknown; estimated_amount: number | null; status: string; created_at: string }>;
  outcomes: ActionOutcomeRow[];
}

export interface IntelligenceActionsResponse {
  success: boolean;
  actions: IntelligenceAction[];
}

export interface DemoExecutionResult {
  mode: 'DEMO_ADAPTER' | 'LIVE_ODOO';
  liveExternalWriteOccurred: boolean;
  purchaseOrder: {
    id: string;
    supplier_name: string;
    items: { component_id: string | null; component_name: string | null; note: string };
    estimated_amount: number | null;
    status: string;
    related_ai_action_id: string;
    created_at: string;
  };
  executionRecord: {
    id: string;
    channel: string;
    provider_message_id: string;
    status: string;
    sent_at: string;
  };
  note: string;
}

export interface IntelligenceExecutionResponse {
  success: boolean;
  executionMode: 'DEMO_ADAPTER' | 'LIVE_ODOO';
  execution: DemoExecutionResult;
}

// Mirrors lib/domain/intelligence/outcomeVerification.js's real return shape —
// never resolves a prediction before its horizon has actually elapsed.
export interface IntelligenceVerifyOutcomeResponse {
  success: boolean;
  signalId: string;
  resolvedPredictions: Array<{ predictionId: string; target: string; horizonDays: number; actualValue: number; predicted: number; absError: number; pctError: number | null; coverageHit: boolean | null }>;
  awaitingPredictions: Array<{ predictionId: string; target: string; horizonDays: number; horizonDate: string }>;
  updatedActions: Array<{ actionId: string; outcome: 'effective' | 'ineffective' }>;
  status: 'VERIFIED' | 'AWAITING_OBSERVATION' | 'NO_ACTION_TO_VERIFY';
}
