// Same-origin API proxy (lib/bff/proxy.ts). Every /api/* request from the
// browser is relayed to the one backend named by BFF_BACKEND_ORIGIN.
import { BffConfigError, loadConfig, proxy, type BffConfig } from '../../../lib/bff/proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const maxDuration = 300; // long AI answers stream; the proxy cuts idle streams itself

let cached: BffConfig | null = null;

async function handle(req: Request): Promise<Response> {
  if (!cached) {
    try {
      cached = loadConfig(process.env);
    } catch (err) {
      // Name no configuration to the browser; the server log says which check failed.
      console.error('[bff] not configured:', err instanceof BffConfigError ? err.message : 'unknown');
      return new Response(JSON.stringify({ error: 'The app cannot reach the server right now.' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
  }
  return proxy(req, cached);
}

export { handle as GET, handle as HEAD, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
