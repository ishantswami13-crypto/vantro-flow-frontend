// Client for the organization intelligence workspace and Agent Studio
// (backend: lib/routes/platformIntelligence.js and lib/routes/platform.js).
// The backend answers 404 NOT_ENABLED unless
// FEATURE_ENTERPRISE_INTELLIGENCE_AGENTS_ENABLED=true. SYNTHETIC company only.
// Every figure shown comes from these responses; the page never calculates.

import { API_BASE, authHeaders, fetchWithRetry } from '@/lib/api';

export class CiError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

async function call<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const res = await fetchWithRetry(`${API_BASE}/api/platform${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new CiError(res.status, String(data.code || ''), data.code === 'NOT_ENABLED' ? 'Company intelligence is switched off on this server.' : String(data.error || `Request failed (${res.status})`));
  return data as T;
}

// eslint-disable-next-line
export type R = Record<string, any>;

/** Freshness of a result the page is showing (GET /intelligence/freshness). */
export interface FreshnessResult { digest: string; status: 'CURRENT' | 'STALE' | 'UNKNOWN'; version: number | null; changes_since: { version: number; change_kind: string; note: string; at: string }[]; note?: string }
export interface Freshness { current: { version: number; digest: string }; checked_at: string; results: FreshnessResult[] }
/** One tool call as the page shows it: the route's envelope plus the tool result. */
export interface CallOut { ok: boolean; result?: R; error?: { code: string; message: string; detail?: R; audit_ref?: string }; scopes: string[]; version: number; computed_at?: string; space?: R | null; ms?: number }
export interface SpacesInfo { spaces: { team_id: string; team: string; attribute: string; values: string[]; created_at: string }[]; mine: { attribute: string; values: string[]; teams: string[] } | null; options: { attribute: string; table: string; key: string; applies: string; values: string[] }[]; enforcement: string }

async function callText(path: string): Promise<string> {
  const res = await fetchWithRetry(`${API_BASE}/api/platform${path}`, { method: 'GET', headers: { ...authHeaders() }, credentials: 'include' });
  if (!res.ok) { let d: R = {}; try { d = await res.json(); } catch { d = {}; } throw new CiError(res.status, String(d.code || ''), String(d.error || `Request failed (${res.status})`)); }
  return res.text();
}
export interface Question { id: string; text: string; proposed: string | null; alternatives: string[]; evidence: string[] }
export interface Workspace {
  exists: boolean; version?: number; digest?: string | null; status?: string; as_of?: string | null; company?: string;
  library?: { id: string; describe: string; rows: number; imported: boolean }[];
  questions?: Question[]; events?: { id: string; label: string; applied: number }[]; last_change?: { note: string; at: string };
}
export interface Version { version: number; digest: string | null; status: string; change_kind: string; note: string; created_at: string; findings: number }
export interface Mission {
  id: string; title: string; visible?: boolean; reason?: string; start: string; end: string; days_elapsed?: number; days_total?: number;
  baseline?: { value_text: string; bills: number; digest: string; as_of: string; audit_ref: string; version: number };
  target?: { value_text: string }; current?: { value_text: string; bills: number; digest: string; audit_ref: string; version: number };
  reduced_text?: string; progress_pct?: number | null; met?: boolean; data_changed_since_baseline?: boolean; basis?: string;
}
export interface AppRender {
  app: { key: string; name: string; purpose: string; filters: { key: string; label: string; options: string[] }[]; forms: { key: string; label: string; action: string; options: string[] | null }[] };
  version: number; digest: string; as_of?: string | null; computed_at?: string; scopes: string[]; space: R | null; ms: number; filters: Record<string, string>;
  metrics: { key: string; label: string; unit: string | null; value?: unknown; unavailable?: string }[];
  views: { key: string; label: string; columns?: string[]; rows: unknown[][]; unavailable?: string }[];
  trace: { binding: string; tool: string; ok: boolean; audit_ref?: string; error?: string }[];
}
export interface Execution {
  id: string; status: string; mode: string; modelUsed: string | null; inputTokens: number; outputTokens: number; toolCalls: number; modelCalls: number;
  output: { text: string } | null; errorMessage?: string | null; cost?: R; finishedAt?: string | null;
  steps: { step_key: string; kind: string; name: string; status: string; output: R | null; error: string | null; duration_ms: number | null }[];
}

export const ciApi = {
  workspace: () => call<{ workspace: Workspace; scopes: string[] }>('GET', '/intelligence'),
  versions: () => call<{ versions: Version[] }>('GET', '/intelligence/versions'),
  create: () => call<{ workspace: Workspace }>('POST', '/intelligence', {}),
  importFile: (file: string) => call<{ workspace: Workspace }>('POST', '/intelligence/import', { file }),
  answer: (id: string, decision: 'CONFIRM' | 'REJECT') => call<{ workspace: Workspace }>('POST', '/intelligence/answers', { id, decision }),
  event: (event: string) => call<{ version: number; retired_ids?: string[]; workspace: Workspace }>('POST', '/intelligence/events', { event }),
  call: (tool: string, args: R) => call<CallOut>('POST', '/intelligence/call', { tool, args }),
  freshness: (digests: string[]) => call<Freshness>('GET', `/intelligence/freshness?digests=${encodeURIComponent(digests.join(','))}`),
  reportMarkdown: () => callText('/intelligence/report'),
  spaces: () => call<SpacesInfo>('GET', '/intelligence/spaces'),
  bindSpace: (teamId: string, attribute: string, values: string[]) => call<{ space: R }>('PUT', `/intelligence/spaces/${teamId}`, { attribute, values }),
  unbindSpace: (teamId: string) => call<{ removed: boolean }>('DELETE', `/intelligence/spaces/${teamId}`),
  teams: () => call<{ teams: { id: string; name: string; description?: string | null; members?: R[]; memberCount?: number }[] }>('GET', '/teams'),
  missions: () => call<{ missions: Mission[] }>('GET', '/intelligence/missions'),
  createMission: (reduce_pct: number, days: number) => call<{ missions: Mission[] }>('POST', '/intelligence/missions', { reduce_pct, days }),
  apps: () => call<{ apps: { key: string; name: string }[] }>('GET', '/intelligence/apps'),
  installApp: () => call<{ app: R }>('POST', '/intelligence/apps', { template: 'supplier_commitments' }),
  render: (key: string, filters: Record<string, string>) => call<AppRender>('GET', `/intelligence/apps/${key}/render?${new URLSearchParams(filters).toString()}`),
  submitForm: (key: string, form: string, body: R) => call<{ version: number; retired_ids?: string[] }>('POST', `/intelligence/apps/${key}/forms/${form}`, body),
  // Agent Studio (the existing platform lifecycle)
  agents: () => call<{ agents: R[] }>('GET', '/agents?view=organization'),
  createAgent: (definition: R) => call<{ id: string }>('POST', '/agents', { definition, visibility: 'organization' }),
  testAgent: (id: string) => call<{ executionId: string }>('POST', `/agents/${id}/test`, { input: { instruction: 'Which customer commitments are at risk from supplier delays, and what should we do?' } }),
  execution: (id: string) => call<{ execution: Execution }>('GET', `/executions/${id}`),
};

export const PLANNER_ID = 'starlane-deterministic-planner';
export const txt = (v: unknown): string => (v && typeof v === 'object' && 'untrusted_source_text' in (v as R) ? String((v as R).untrusted_source_text) : v == null ? '—' : String(v));
export const inr = (v: unknown): string => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })}` : '—';
};
