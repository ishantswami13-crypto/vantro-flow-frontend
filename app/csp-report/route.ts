// Collects Content-Security-Policy violation reports (report-only rollout).
// Logs a trimmed summary without query strings; never echoes input.
import { sanitizeReport } from '../../lib/security/csp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 16 * 1024;

export async function POST(req: Request): Promise<Response> {
  const type = req.headers.get('content-type') || '';
  if (!/application\/(csp-report|reports\+json|json)/.test(type)) return new Response(null, { status: 415 });
  if (Number(req.headers.get('content-length') || 0) > MAX_BYTES) return new Response(null, { status: 413 });
  const text = (await req.text()).slice(0, MAX_BYTES);
  try {
    const parsed = JSON.parse(text);
    const reports = (Array.isArray(parsed) ? parsed : [parsed]).slice(0, 20).map(sanitizeReport).filter(Boolean);
    for (const r of reports) console.warn('[csp-report]', JSON.stringify(r));
  } catch { /* not JSON: ignored */ }
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
