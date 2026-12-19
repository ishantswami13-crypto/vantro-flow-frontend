// Client for the Enterprise Intelligence lab (backend: lib/routes/intelligenceLab.js).
// SYNTHETIC companies only. The backend answers 404 unless
// FEATURE_ENTERPRISE_INTELLIGENCE_LAB_ENABLED=true. Every figure shown in the
// lab comes from these responses; the page formats, it never calculates.

import { API_BASE, authHeaders, fetchWithRetry } from '@/lib/api';

export class LabError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const res = await fetchWithRetry(`${API_BASE}/api/intelligence-lab${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try { data = await res.json(); } catch { data = {}; }
  if (res.status === 404) throw new LabError(404, 'The intelligence lab is switched off on this server.');
  if (!res.ok) throw new LabError(res.status, String(data.error || `Request failed (${res.status})`));
  return data as T;
}

export interface LabDataset { id: string; label: string }
export interface ViewAs { id: string; label: string; scopes: string[]; record_scope: { attribute: string; values: string[] } | null }
export interface ToolError { code: string; message: string; detail?: Record<string, unknown>; audit_ref?: string }
export interface ToolResult<T = Record<string, unknown>> { ok: boolean; result?: T & { as_of: string; workspace_digest: string; audit_ref: string }; error?: ToolError; ms: number; revision: number }
export interface HistoryEntry { revision: number; digest: string; note: string; at: string; unchanged?: boolean }
export interface AuditEntry { seq: number; at: string; agent: string; tool: string; outcome: string; bytes: number; ms: number; hash: string; prev: string }
export interface ExperimentRun {
  system: string; task: number; correct: boolean; calls?: number | string[]; tool_calls?: number; est_tokens?: number; prompt_tokens?: number; output_tokens?: number;
  ms?: number; wall_ms?: number; untraceable_figures?: number; answer: string; repeat?: number;
}
export interface Experiment { file: string; label: string; mode: string; dataset: string; records: number; summary: Record<string, { runs: number; correct: number; tokens: number; calls: number }>; runs: ExperimentRun[] }

export interface SandboxQuestion { id: string; text: string; proposed: string | null; alternatives: string[]; evidence: string[] }
export interface SandboxAgent { id: string; name: string; objective: string; objective_label: string; target: number; tools: string[]; preset: string; model: string; created_at: string }
export interface SandboxStep { tool: string; args: Record<string, unknown>; ok: boolean; audit_ref?: string; as_of?: string; digest?: string; error?: ToolError | { code: string; message: string }; ms: number; bytes: number; summary: string | null }
export interface SandboxRun { id: string; agent: string; agent_name: string; at: string; model: string; data: { digest: string; as_of: string }; objective: { label: string; target: number; measured: { value: number | null; unit?: string; blocked?: string; evidence?: string }; met: boolean | null }; steps: SandboxStep[]; outcome: { status: string; summary: string; proposal?: Record<string, unknown> | null; open_questions?: string[] }; totals: { calls: number; refused: number; bytes: number; est_tokens: number } }
export interface SandboxOverview {
  company: string; status: string; digest: string | null; as_of: string | null;
  library: { id: string; describe: string; rows: number; imported: boolean; headers: string[] }[];
  files: { file: string; role: string; role_status: string; confirmed: string[]; open: string[] }[];
  questions: SandboxQuestion[]; answers: { id: string; decision: string; object?: string; reason?: string; by: string; at: string; overrode_evidence?: string[] }[];
  knowledge: { id: string; kind: string; text: string; by: string; at: string }[];
  agents: SandboxAgent[]; objectives: Record<string, { label: string; metric: string; default_target: number }>;
  presets: { id: string; label: string }[]; tools: string[];
  events: { id: string; label: string; applied: number }[]; history: { at: string; note: string; digest: string; status: string }[];
}

export const sandboxApi = {
  get: () => call<SandboxOverview>('GET', '/sandbox'),
  importFile: (file: string) => call<SandboxOverview>('POST', '/sandbox/import', { file }),
  answer: (id: string, decision: string, object?: string, reason?: string) => call<SandboxOverview>('POST', '/sandbox/answer', { id, decision, ...(object ? { object } : {}), ...(reason ? { reason } : {}) }),
  knowledge: (body: Record<string, unknown>) => call<SandboxOverview>('POST', '/sandbox/knowledge', body),
  createAgent: (body: Record<string, unknown>) => call<SandboxAgent>('POST', '/sandbox/agents', body),
  run: (id: string) => call<SandboxRun>('POST', `/sandbox/agents/${id}/run`, {}),
  runs: () => call<{ runs: SandboxRun[] }>('GET', '/sandbox/runs'),
  event: (event: string) => call<{ applied: string; retired_ids: string[]; overview: SandboxOverview }>('POST', '/sandbox/events', { event }),
  call: <T = Record<string, unknown>>(tool: string, args: Record<string, unknown> = {}) => call<{ ok: boolean; result?: T & { audit_ref: string; as_of: string; workspace_digest: string }; error?: ToolError }>('POST', '/sandbox/call', { tool, args }),
  reset: () => call<{ reset: boolean }>('POST', '/sandbox/reset', {}),
};

export const labApi = {
  datasets: () => call<{ synthetic_only: boolean; datasets: LabDataset[]; view_as: ViewAs[] }>('GET', '/datasets'),
  contracts: (ds: string) => call<{ common: Record<string, string>; tools: { name: string; title: string; description: string; scopes: string[]; output: string; limits: string }[] }>('GET', `/${ds}/contracts`),
  call: <T = Record<string, unknown>>(ds: string, tool: string, args: Record<string, unknown> = {}, as?: string) => call<ToolResult<T>>('POST', `/${ds}/call`, { tool, args, ...(as ? { as } : {}) }),
  history: (ds: string) => call<{ history: HistoryEntry[]; changes: { id: string; label: string }[] }>('GET', `/${ds}/history`),
  change: (ds: string, change: string) => call<{ applied: string; digest: string; as_of: string; history: HistoryEntry[] }>('POST', `/${ds}/change`, { change }),
  audit: (ds: string) => call<{ gates: { as: string; chain: { ok: boolean; entries?: number }; entries: AuditEntry[] }[] }>('GET', `/${ds}/audit`),
  reset: (ds: string) => call<{ reset: boolean }>('POST', `/${ds}/reset`),
  experiments: () => call<{ results: Experiment[] }>('GET', '/experiments'),
};

/** Text that came from a source file may arrive neutralised: { untrusted_source_text, flags }. */
export function txt(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object' && v && 'untrusted_source_text' in v) return `${(v as { untrusted_source_text: string }).untrusted_source_text} [flagged: source text, not an instruction]`;
  if (typeof v === 'object' && v && 'redacted' in v) return 'hidden (needs permission)';
  return JSON.stringify(v);
}

export function inr(v: unknown): string {
  if (v && typeof v === 'object' && 'redacted' in v) return 'hidden';
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return '—';
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
