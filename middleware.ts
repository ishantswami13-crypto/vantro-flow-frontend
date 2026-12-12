import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { makeNonce, strictCspMode, strictPolicy } from './lib/security/csp';

// Strict nonce CSP (lib/security/csp.ts). Off unless CSP_REPORT_ONLY=1
// (report only) or CSP_ENFORCE=1, so production behaviour is unchanged until
// the rollout is approved. Both modes need the build to have the same flag,
// because app/layout.tsx renders pages per request only when it is set.
function withStrictCsp(request: NextRequest): NextResponse {
  const mode = strictCspMode(process.env);
  if (mode === 'off') return NextResponse.next();
  const nonce = makeNonce();
  const apiOrigin = (() => { try { return new URL(process.env.NEXT_PUBLIC_API_URL || '').origin; } catch { return null; } })();
  const connect = ["'self'", ...(process.env.NEXT_PUBLIC_SAME_ORIGIN_API === '1' || !apiOrigin ? [] : [apiOrigin]),
    'https://*.posthog.com', 'https://*.i.posthog.com', 'https://*.supabase.co', 'wss://*.supabase.co', 'https://accounts.google.com'];
  const policy = strictPolicy({ nonce, connectSrc: connect });
  const headers = new Headers(request.headers);
  // Next.js reads the nonce from this request header and applies it to its own scripts.
  headers.set('content-security-policy', policy);
  headers.set('x-nonce', nonce);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set(mode === 'enforce' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only', policy);
  // The Reporting API needs an absolute URL; build it from the host the browser addressed.
  res.headers.set('Reporting-Endpoints', `csp="${publicOrigin(request)}/csp-report"`);
  return res;
}

export const PROTECTED = [
  '/dashboard', '/collections', '/whatsapp', '/dunning', '/forecast',
  '/analytics', '/reports', '/inventory', '/crm', '/scanner',
  '/ai-chat', '/billing', '/settings', '/bills', '/khata', '/bank',
  '/today', '/customers', '/suppliers', '/sales', '/purchases', '/orders', '/attendance', '/team', '/brain', '/business-state',
  '/neural-engine', '/network', '/ledger', '/my-id', '/admin',
  '/ai-train', '/industry', '/invoice',
  '/bad-debt', '/disputes', '/referrals', '/ca-portal', '/payment-plans',
  '/onboarding', '/ai-actions',
  '/decisions', '/control', '/approvals', '/connections',
  // The seven surfaces and their supporting pages — guarded server-side so a
  // signed-out visitor never sees a page shell before the client-side bounce.
  '/bridge', '/command', '/scan', '/watch', '/simulate', '/prepared', '/missions', '/memory', '/workflows',
  '/agents', '/connectors', '/factory', '/security-center', '/knowledge', '/organization', '/activity', '/space', '/review', '/sources', '/discover', '/intelligence', '/outreach', '/reconcile', '/spaces', '/payables',
  '/lab', '/company-intelligence',
];

// Home of the signed-in product (the V32 Bridge).
const APP_HOME = '/bridge';

// Older screens that are no longer part of the product. Their pages are kept
// in the codebase, but every visit is sent to the home page.
const RETIRED = [
  '/today', '/business-state', '/dashboard', '/customers', '/suppliers',
  '/collections', '/invoice/new', '/bills', '/bank', '/ledger', '/forecast',
  '/bad-debt', '/khata', '/sales', '/purchases', '/orders', '/inventory',
  '/scanner', '/attendance', '/team', '/whatsapp', '/dunning', '/ai-actions',
  '/brain', '/ai-chat', '/ai-train', '/analytics', '/reports', '/crm',
  '/industry', '/neural-engine', '/network', '/disputes', '/payment-plans',
  '/ca-portal', '/referrals', '/supply-chain-actions',
];

// Redirect on the origin the browser addressed. request.url can carry the
// server's internal host (for example localhost behind a proxy), which would
// send the browser to another origin; Next.js needs an absolute Location.
function publicOrigin(request: NextRequest): string {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto = (request.headers.get('x-forwarded-proto') || request.nextUrl.protocol.replace(':', '')) === 'http' ? 'http' : 'https';
  return host && /^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(host) ? `${proto}://${host}` : new URL(request.url).origin;
}

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, publicOrigin(request)), 307);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow static assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const hasSession = Boolean(
    // Same-origin mode: the HttpOnly session cookie itself (visible to the server only).
    request.cookies.get('__Host-vantro_session')?.value ||
    request.cookies.get('vantro_session')?.value ||
    request.cookies.get('vantro_token')?.value
  );

  // Logged-in users visiting root, login or signup → the product home
  if ((pathname === '/' || pathname === '/login' || pathname === '/signup') && hasSession) {
    return redirectTo(request, APP_HOME);
  }

  if (RETIRED.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return redirectTo(request, hasSession ? APP_HOME : '/login');
  }

  // Protected routes without token → send to login
  if (!hasSession && PROTECTED.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return redirectTo(request, '/login');
  }

  return withStrictCsp(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|manifest.json|icon).*)'],
};
