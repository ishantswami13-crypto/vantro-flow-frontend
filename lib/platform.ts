// Client for the universal platform API (backend: lib/routes/platform.js).
// The organization a request acts in is sent as X-Starlane-Org; the server
// checks membership and ignores it if the caller does not belong there. The
// frontend never decides permissions: it renders what the server returns.

import { API_BASE, authHeaders, fetchWithRetry } from '@/lib/api';

const ORG_KEY = 'starlane_active_org';
export const ORG_CHANGED_EVENT = 'starlane:org-changed';

export function activeOrgId(): string | null {
  try { return typeof window === 'undefined' ? null : window.localStorage.getItem(ORG_KEY); } catch { return null; }
}
export function setActiveOrgId(id: string | null) {
  try {
    if (id) window.localStorage.setItem(ORG_KEY, id); else window.localStorage.removeItem(ORG_KEY);
    window.dispatchEvent(new Event(ORG_CHANGED_EVENT));
  } catch { /* storage unavailable */ }
}

export class PlatformError extends Error {
  status: number;
  code: string;
  detail?: unknown;
  constructor(status: number, body: { error?: string; code?: string; detail?: unknown }) {
    super(body.error || (status === 0 ? 'Could not reach Starlane.' : `Request failed (${status})`));
    this.status = status;
    this.code = body.code || 'ERROR';
    this.detail = body.detail;
  }
}

async function call<T>(method: string, path: string, body?: unknown, { headers = {}, timeoutMs = 30_000 }: { headers?: Record<string, string>; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const org = activeOrgId();
  // A file upload goes as multipart: the browser sets its own Content-Type with the boundary.
  const form = typeof FormData !== 'undefined' && body instanceof FormData;
  try {
    const res = await fetchWithRetry(`${API_BASE}/api/platform${path}`, {
      method,
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...authHeaders(), ...(org ? { 'X-Starlane-Org': org } : {}), ...headers },
      credentials: 'include',
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
    let data: Record<string, unknown> = {};
    try { data = await res.json(); } catch { data = {}; }
    if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
    // A remembered organization the user no longer belongs to: drop it and retry once as their own.
    if (res.status === 403 && data.code === 'NOT_A_MEMBER' && org) {
      setActiveOrgId(null);
      return call<T>(method, path, body, { headers, timeoutMs });
    }
    if (!res.ok) throw new PlatformError(res.status, data as { error?: string; code?: string });
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new PlatformError(0, { error: 'The request timed out. Try again.' });
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ── Types ───────────────────────────────────────────────────────────────
export type Role = 'owner' | 'admin' | 'member' | 'viewer';
export interface NavItem { key: string; href: string; label: string; icon: string; app?: string; children?: { href: string; label: string }[] }
export interface NavGroup { key: string; label: string; items: NavItem[] }
export interface Organization { id: string; ownerUserId: string; name: string | null; industry: string | null; operatingContext: string | null; preferences: Record<string, unknown>; onboarded: boolean; role: Role; timezone: string | null }
export interface Workspace {
  organization: Organization; role: Role; permissions: string[]; apps: string[]; navigation: NavGroup[];
  /** Permissions held by explicit delegation rather than by role (e.g. finance.view). */
  delegated?: string[];
  organizations: { id: string; name: string | null; role: Role }[]; needsSetup: boolean; model: { configured: boolean };
  security?: { mfaRequiredFor: MfaRequiredFor; mfaSatisfied: boolean; mfaEnabled: boolean; signedInWith: 'password' | 'mfa' | 'sso'; sessionMaxHours?: number | null };
}
export type MfaRequiredFor = 'none' | 'admins' | 'everyone';
export interface AppInfo { key: string; name: string; summary: string; status: 'available' | 'planned'; requires: string | null; items: { href: string; label: string }[]; enabled: boolean; suggested: boolean }
export interface Invitation { id: string; email: string; role: Role; status: 'pending' | 'accepted' | 'revoked' | 'expired'; emailSent: boolean; invitedByEmail: string | null; createdAt: string; expiresAt: string; acceptedAt: string | null; revokedAt: string | null }
export interface InvitationPreview { organizationName: string | null; role: Role; status: Invitation['status']; expiresAt: string; emailMatches: boolean; emailVerified: boolean; invitedEmail: string | null }

// An invite link opened before signing in is remembered for an hour, so
// sign-in and sign-up can bring the person back to it.
const PENDING_INVITE_KEY = 'starlane_pending_invite';
const INVITE_PATH = /^\/invite\/[A-Za-z0-9_-]{40,64}$/;
export function rememberPendingInvite(path: string | null) {
  try {
    if (path && INVITE_PATH.test(path)) localStorage.setItem(PENDING_INVITE_KEY, JSON.stringify({ path, at: Date.now() }));
    else localStorage.removeItem(PENDING_INVITE_KEY);
  } catch { /* storage unavailable */ }
}
export function takePendingInvite(): string | null {
  try {
    const raw = localStorage.getItem(PENDING_INVITE_KEY);
    localStorage.removeItem(PENDING_INVITE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    return v && INVITE_PATH.test(v.path) && Date.now() - Number(v.at) < 3_600_000 ? v.path : null;
  } catch { return null; }
}

export interface Member { userId: string; role: Role; email: string; name: string | null; joinedAt: string }
export interface Team { id: string; name: string; description: string | null; memberCount: number; isMember: boolean; members: { userId: string; email: string }[] }
export interface ModelPrices { currency: string; models: Record<string, { input: number; output: number }> }
export interface ModelCost { model: string; calls: number; inputTokens: number; outputTokens: number; price: { input: number; output: number } | null; cost: number | null }
/** A cost figure: measured only when every model it covers has a price. */
export type Cost = ({ available: true; value: number } | { available: false; reason: string; unpriced?: string[] }) & { currency: string; byModel?: ModelCost[] };
export interface Policy { modelPrices: ModelPrices; disabledTools: string[]; defaultApproverRole: Role; maxConcurrentExecutions: number; dailyExecutionLimit: number; membersMayShareWithOrganization: boolean; ceilings: { maxConcurrentExecutions: number; dailyExecutionLimit: number } }

export type ToolStatus = 'available' | 'configuration_required' | 'unavailable' | 'disabled_by_policy' | 'planned';
export type Risk = 'read' | 'internal_write' | 'external' | 'financial';
export interface ToolInfo { key: string; name: string; description: string; risk: Risk; status: ToolStatus; reason: string | null; alwaysRequiresApproval: boolean }
export interface Field { name: string; type: 'text' | 'number' | 'boolean'; required: boolean; description: string }
export type Trigger = { type: 'manual' } | { type: 'webhook' } | { type: 'schedule'; every: 'hour' | 'day' | 'week'; at_hour?: number; weekday?: string };
export interface AgentDefinition {
  schema_version?: number; name: string; description: string; objective: string; instructions: string;
  expected_outputs: string[]; success_criteria: string[]; knowledge: { collection_ids: string[] };
  tools: { key: string; requires_approval: boolean }[]; triggers: Trigger[];
  limits: { max_steps: number; max_tool_calls: number; timeout_seconds: number; max_retries: number };
  approval: { approver_role: 'owner' | 'admin' | 'member'; always_for_writes: boolean };
  model: string; input_schema: { fields: Field[] }; output_schema: { fields: Field[] };
}
export type AgentStatus = 'draft' | 'ready' | 'active' | 'disabled' | 'archived';
export interface AgentSummary {
  id: string; name: string; description: string | null; status: AgentStatus; visibility: 'private' | 'team' | 'organization'; teamId: string | null; teamName: string | null;
  ownerUserId: string; ownerEmail: string | null; templateKey: string | null; publishedVersion: number | null; draftDiffersFromPublished: boolean;
  triggers: Trigger[]; tools: string[]; nextScheduledAt: string | null; updatedAt: string; canEdit: boolean; canRun: boolean; isMine: boolean;
  lastExecution: { id: string; status: ExecStatus; mode: string; createdAt: string } | null;
}
export interface AgentDetail extends AgentSummary {
  definition: AgentDefinition; versions: { version: number; checksum: string; notes: string | null; publishedAt: string; publishedBy: string | null }[];
  lastTest: { id: string; status: ExecStatus; matchesDraft: boolean; finishedAt: string | null } | null; hasWebhook: boolean;
}
export interface Check { key: string; ok: boolean; blocking: boolean; message: string }
export interface Template { key: string; category: string; name: string; description: string; definition: Partial<AgentDefinition>; missing: { tool: string; name: string; status: ToolStatus; reason: string | null }[]; ready: boolean }
export interface Draft { definition: AgentDefinition; draftedBy: string; notes: string[]; missing: { tool: string; name: string; status: string; reason: string | null }[]; permissions: { tool: string; name: string; risk: Risk; requiresApproval: boolean }[] }

export type ExecStatus = 'queued' | 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'cancelled';
export interface Execution {
  id: string; agentId: string; agentName: string; agentVersion: number | null; mode: 'test' | 'live'; trigger: string; status: ExecStatus;
  input: Record<string, unknown>; output: { text?: string; data?: Record<string, unknown> | null; citations?: { documentId: string; title: string; collectionName: string; chunk: number; citation: string }[]; note?: string } | null;
  errorClass: string | null; errorMessage: string | null; attempts: number; maxAttempts: number; cancelRequested: boolean;
  modelCalls: number; toolCalls: number; inputTokens: number; outputTokens: number; modelUsed: string | null;
  usageByModel?: Record<string, { calls: number; input: number; output: number }>;
  requestedByEmail: string | null; parentExecutionId: string | null; createdAt: string; startedAt: string | null; finishedAt: string | null; durationMs: number | null; pendingApprovals?: number;
  /** Set when the run read finance data the viewer may not see; its figures are withheld by the server. */
  restricted?: Restricted;
}
export interface Restricted { finance: boolean; reason: string }
export interface PermissionGrant { id: string; userId: string; email: string; role: Role; permission: string; grantedAt: string; grantedBy: string | null; note: string | null }
export interface Step { key: string; kind: 'model' | 'tool' | 'approval' | 'system'; name: string | null; status: string; input: unknown; output: unknown; error: string | null; durationMs: number | null; at: string }
export interface ExecutionDetail extends Execution {
  cost: Cost;
  steps: Step[];
  approvals: { id: string; stepKey: string; tool: string; summary: string; risk: Risk; status: string; approverRole: Role; decidedAt: string | null; decisionNote: string | null; decidedBy: string | null }[];
  children: { id: string; agentId: string; status: ExecStatus; createdAt: string }[];
}
export interface Approval {
  id: string; executionId: string; agentId: string; agentName: string; tool: string; summary: string; arguments: Record<string, unknown> | null; risk: Risk;
  restricted?: Restricted;
  evidence: { type: string; [k: string]: unknown }[]; approverRole: Role; status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  requestedByEmail: string | null; decidedByEmail: string | null; decidedAt: string | null; decisionNote: string | null; createdAt: string;
  executionStatus: ExecStatus; executionMode: string; executionInput: Record<string, unknown>; canDecide: boolean;
  history?: { id: string; action: string; actor_email: string | null; created_at: string; detail: Record<string, unknown> }[];
}
export interface Collection { id: string; name: string; description: string | null; scope: 'personal' | 'team' | 'organization'; teamId: string | null; teamName: string | null; ownerEmail: string | null; documentCount: number; notReadyCount: number; lastAddedAt: string | null; canWrite: boolean }
export interface KDocument { id: string; title: string; sourceKind: string; sourceName: string | null; mimeType: string | null; byteSize: number; status: string; statusDetail: string | null; chunkCount: number; createdAt: string; uploadedBy: string | null }
export interface SearchResult { documentId: string; title: string; collectionId: string; collectionName: string; chunk: number; snippet: string; score: number; citation: string; matchedBy?: ('words' | 'meaning')[]; similarity?: number }
export interface Connection { id: string; name: string; provider: string | null; category: string; categoryLabel: string; summary: string; status: 'connected' | 'available' | 'configuration_required' | 'planned'; reason: string | null; health: string | null; lastSyncAt: string | null; lastError: string | null; setupHref: string | null; usedBy: string[] }
export type Measured<T> = { available: true; value: T; sample?: number } | { available: false; reason: string };
export interface CommandCenter {
  agents: Record<'active' | 'ready' | 'draft' | 'disabled' | 'archived', number>;
  executions: { running: number; queued: number; awaitingApproval: number; last7d: { completed: number; failed: number; cancelled: number }; last24h: number; successRate: Measured<number>; medianDurationMs: Measured<number> };
  approvals: { pending: number | null };
  triggers: { last7d: Record<string, number>; upcoming: { agentId: string; agentName: string; at: string }[] };
  usage: { modelCalls: number; toolCalls: number; inputTokens: number; outputTokens: number; cost: Cost };
  quality: { outcomes: Measured<number> };
  alerts: { kind: string; severity: string; title: string; detail?: string | null; href: string | null }[];
  daily?: { day: string; completed: number; failed: number; other: number }[];
  byAgent?: { agentId: string; agentName: string; runs: number; failed: number }[];
  recent: { id: string; agentId: string; agentName: string; status: ExecStatus; mode: string; trigger: string; createdAt: string; durationMs: number | null; errorClass: string | null; modelCalls: number; toolCalls: number; tokens: number }[];
  model: { configured: string[]; preferred: string | null } | null;
}
export interface AuditEvent { id: string; actor_email: string | null; actor_kind: string; action: string; resource_type: string; resource_id: string | null; detail: Record<string, unknown>; created_at: string }

// ── Calls ───────────────────────────────────────────────────────────────
const q = (o: Record<string, string | number | null | undefined>) => {
  const s = Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  return s ? `?${s}` : '';
};

// ── Connected apps (any software: OpenAPI import, catalog, MCP) ──────────
export type AuthType = 'none' | 'api_key' | 'bearer' | 'basic' | 'oauth2_client_credentials' | 'oauth2_authorization_code';
export interface AppOperation { id: string; method: string; path: string | null; summary: string; risk: 'read' | 'external'; parameters?: { name: string; in: string; required: boolean; type?: string; description?: string }[]; body?: { required: boolean } | null; readOnlyHint?: boolean | null }
export interface AppConnection {
  id: string; name: string; source: 'openapi' | 'catalog' | 'mcp'; catalogKey: string | null; baseUrl: string;
  auth: { type: AuthType; in: string | null; name: string | null; clientId: string | null; scopes: string[]; authorizeUrl: string | null; tokenUrl: string | null };
  hasCredentials: boolean; status: 'active' | 'disabled' | 'authorization_required'; operationCounts: { read: number; external: number };
  spec: { title?: string; version?: string; format?: string; readOnly?: boolean; skipped?: number; totalOperations?: number };
  lastUsedAt: string | null; lastError: string | null; createdAt: string; updatedAt: string; operations?: AppOperation[];
}
export interface CatalogEntry { key: string; name: string; category: string; docs: string; baseUrl: string; baseUrlFields: { name: string; label: string }[]; auth: { type: AuthType; in?: string; name?: string; scopes?: string[]; hint?: string }; operations: AppOperation[]; verified: boolean }
export interface SpecPreview { title: string; version: string | null; format: string; baseUrl: string | null; auth: { type?: AuthType; in?: string; name?: string } | null; operations: AppOperation[]; skipped: unknown[]; totalOperations: number }
export interface ConnectorCall { id: string; connection_id: string; connection_name: string | null; operation_id: string; method: string; risk: string; actor_kind: string; actor_email: string | null; execution_id: string | null; status_code: number | null; ok: boolean; duration_ms: number | null; error: string | null; created_at: string }
export interface CallResult { status: number; ok: boolean; json: unknown; text: string | null; bodyPreview: string | null; operation: { id: string; method: string; risk: string; summary: string } }
export interface AuthInput { type?: AuthType; in?: string; name?: string; secret?: string; clientId?: string; clientSecret?: string; tokenUrl?: string; authorizeUrl?: string; scopes?: string }

// ── Security, privacy and the agent factory ─────────────────────────────
export type ControlStatus = 'in_place' | 'partial' | 'needs_configuration' | 'not_in_place' | 'outside_the_app';
export interface SecurityControl { id: string; name: string; area: string; status: ControlStatus; detail: string }
export interface FrameworkPosture { key: string; name: string; kind: string; status: string; controlsInPlace: number; controlsTotal: number; stillNeeded: string[] }
export interface Posture { generatedAt: string; counts: Partial<Record<ControlStatus, number>>; controls: SecurityControl[]; frameworks: FrameworkPosture[]; auditChain: { intact: boolean; checked: number; head: { id: string; hash: string; count: number } | null } | null }
export interface ChainVerification { intact: boolean; checked: number; beforeChain: number; head: { id: string; hash: string; count: number } | null; firstChained: { id: string; at: string } | null; problems: { id: string; problem: string }[]; verifiedAt: string }
export interface RetentionPolicy { connectorCallsDays: number; webhookEventsDays: number; executionTraceDays: number; updatedAt: string | null; configured: boolean }
export interface PrivacyRequest { id: string; kind: 'export' | 'erasure'; scope: string; status: 'scheduled' | 'completed' | 'cancelled' | 'failed'; scheduled_for: string | null; completed_at: string | null; result: Record<string, unknown> | null; created_at: string; mine: boolean }
export interface PublicFramework { key: string; name: string; kind: string; status: string; statusLabel: string; what: string; grantedBy: string; stillNeeded: string[] }
export interface FactoryTemplate { key: string; name: string; category: string; description: string; missing: { tool: string; name: string; status: string; reason: string | null }[]; ready: boolean }
export interface FactoryOverview {
  packs: { key: string; name: string; description: string; templates: FactoryTemplate[] }[];
  templates: FactoryTemplate[];
  connections: { id: string; name: string; source: string; operationCounts: { read: number; external: number } }[];
  builds: { id: string; source: string; request: Record<string, unknown>; agentCount: number; testCount: number; skipped: { name: string; reason: string }[]; createdAt: string; requestedBy: string | null }[];
  limits: { maxPerBuild: number };
}
export interface FactoryBuild { buildId: string; createdAt: string; created: { id: string; name: string; templateKey: string | null; draftedBy: string | null; missing: { tool: string; name: string; reason: string | null }[]; ready: boolean; testExecutionId?: string; testError?: string }[]; skipped: { name: string; reason: string }[]; testExecutionIds: string[] }
export type FactoryRequest =
  | { source: 'pack'; pack: string; autoTest?: boolean }
  | { source: 'templates'; templateKeys: string[]; autoTest?: boolean }
  | { source: 'connection'; connectionId: string; includeActions?: boolean; autoTest?: boolean }
  | { source: 'objectives'; objectives: string[]; autoTest?: boolean };

export interface SsoSettings {
  redirectUri: string;
  connection: {
    protocol: 'oidc' | 'saml'; issuer: string; clientId: string | null; hasClientSecret: boolean; scopes: string[]; jitRole: 'viewer' | 'member' | 'admin'; enforce: boolean; status: 'draft' | 'active'; testedAt: string | null; updatedAt: string;
    saml?: { ssoUrl: string; certificates: { subject: string; validTo: string | null; expired: boolean; sha256: string | null }[]; emailAttribute: string | null } | null;
  } | null;
  /** What to enter in the identity provider for SAML. */
  serviceProvider?: { entityId: string; acsUrl: string; metadataUrl: string };
  domains: { domain: string; verified: boolean; verifiedAt: string | null; dnsRecord: { type: 'TXT'; name: string; value: string } }[];
  supports: { oidc: boolean; saml: boolean; scim: boolean };
}

/** A file download from the platform API (export endpoints), with the org header. */
export async function downloadPlatformFile(path: string, filename: string): Promise<void> {
  const org = activeOrgId();
  const res = await fetchWithRetry(`${API_BASE}/api/platform${path}`, { headers: { ...authHeaders(), ...(org ? { 'X-Starlane-Org': org } : {}) }, credentials: 'include' });
  if (!res.ok) {
    let body: { error?: string; code?: string } = {};
    try { body = await res.json(); } catch { /* not json */ }
    throw new PlatformError(res.status, body);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Public, no sign-in: the frameworks and their honest status. */
export interface PublicControl { area: string; name: string; detail: string }
export async function fetchTrust(): Promise<{ frameworks: PublicFramework[]; certifications: string[]; statement: string; designedAround?: string; controls?: PublicControl[]; notYet?: string[] }> {
  const res = await fetch(`${API_BASE}/api/trust`, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Trust status unavailable (${res.status})`);
  return res.json();
}

export const platformApi = {
  workspace: () => call<Workspace>('GET', '/workspace'),
  appAccess: (key: string) => call<{ enabled: boolean; canEnable?: boolean; app?: { key: string; name: string } }>('GET', `/apps/${key}/access`),
  apps: (industry?: string) => call<{ apps: AppInfo[] }>('GET', `/apps${q({ industry })}`),
  setApp: (key: string, enabled: boolean) => call('PUT', `/apps/${key}`, { enabled }),
  updateOrg: (body: Partial<{ name: string; industry: string; operatingContext: string; preferences: Record<string, unknown> }>) => call('PATCH', '/organization', body),
  setup: (body: { name: string; industry: string; operatingContext?: string; apps: string[] }) => call('POST', '/organization/setup', body),
  members: () => call<{ members: Member[] }>('GET', '/members'),
  addMember: (email: string, memberRole: Role) => call('POST', '/members', { email, memberRole }),
  invitations: () => call<{ invitations: Invitation[] }>('GET', '/invitations'),
  invite: (email: string, memberRole: Role, sendEmail: boolean) => call<{ invitation: Invitation; url: string; emailSent: boolean; emailNote: string | null }>('POST', '/invitations', { email, memberRole, sendEmail }),
  revokeInvitation: (id: string) => call('DELETE', `/invitations/${id}`),
  // Delegated permissions (finance.view): admins grant and revoke; the server enforces them.
  permissionGrants: () => call<{ grants: PermissionGrant[]; delegable: string[] }>('GET', '/permission-grants'),
  grantPermission: (userId: string, permission: string, note?: string) => call('POST', '/permission-grants', { memberUserId: userId, permission, ...(note ? { note } : {}) }),
  revokePermission: (userId: string, permission: string) => call('DELETE', `/permission-grants/${userId}/${encodeURIComponent(permission)}`),
  invitationByToken: (token: string) => call<{ invitation: InvitationPreview }>('GET', `/invitations/by-token/${encodeURIComponent(token)}`),
  acceptInvitation: (token: string) => call<{ organizationId: string; role: Role; alreadyMember: boolean }>('POST', `/invitations/by-token/${encodeURIComponent(token)}/accept`, {}),
  changeRole: (userId: string, memberRole: Role) => call('PATCH', `/members/${userId}`, { memberRole }),
  removeMember: (userId: string) => call('DELETE', `/members/${userId}`),
  teams: () => call<{ teams: Team[] }>('GET', '/teams'),
  createTeam: (name: string, description?: string) => call<{ id: string }>('POST', '/teams', { name, description }),
  deleteTeam: (id: string) => call('DELETE', `/teams/${id}`),
  addTeamMember: (id: string, memberUserId: string) => call('POST', `/teams/${id}/members`, { memberUserId }),
  removeTeamMember: (id: string, userId: string) => call('DELETE', `/teams/${id}/members/${userId}`),
  policy: () => call<{ policy: Policy }>('GET', '/policies'),
  updatePolicy: (body: Partial<Policy>) => call<{ policy: Policy }>('PUT', '/policies', body),
  usage: () => call<{ limits: { dailyExecutionLimit: number; maxConcurrentExecutions: number; aiDailyTokenBudget: number }; today: { executions: number }; daily: { day: string; executions: number; tokens: number; modelCalls: number; failed: number }[]; perAgent: { agentId: string; name: string; executions: number; tokens: number; cost: { available: boolean; value?: number; currency: string; reason?: string } }[]; cost: Cost; prices: ModelPrices }>('GET', '/usage'),
  audit: (cursor?: string | null) => call<{ events: AuditEvent[]; nextCursor: string | null }>('GET', `/audit${q({ cursor })}`),
  activity: (cursor?: string | null) => call<{ events: AuditEvent[]; nextCursor: string | null }>('GET', `/activity${q({ cursor })}`),

  tools: () => call<{ tools: ToolInfo[] }>('GET', '/tools'),
  templates: () => call<{ templates: Template[] }>('GET', '/templates'),
  draft: (objective: string) => call<Draft>('POST', '/agents/draft', { objective }, { timeoutMs: 60_000 }),
  agents: (view = 'all', search = '') => call<{ agents: AgentSummary[]; counts: Record<string, number> }>('GET', `/agents${q({ view, q: search })}`),
  createAgent: (body: { definition?: Partial<AgentDefinition>; templateKey?: string; visibility?: string; teamId?: string | null }) => call<{ id: string }>('POST', '/agents', body),
  agent: (id: string) => call<{ agent: AgentDetail }>('GET', `/agents/${id}`),
  updateAgent: (id: string, body: { definition?: AgentDefinition; visibility?: string; teamId?: string | null }) => call('PATCH', `/agents/${id}`, body),
  checks: (id: string) => call<{ checks: Check[] }>('GET', `/agents/${id}/checks`),
  version: (id: string, v: number) => call<{ version: { version: number; definition: AgentDefinition; checksum: string; notes: string | null; publishedAt: string } }>('GET', `/agents/${id}/versions/${v}`),
  duplicate: (id: string) => call<{ id: string }>('POST', `/agents/${id}/duplicate`, {}),
  publish: (id: string, notes?: string) => call<{ version: number }>('POST', `/agents/${id}/publish`, { notes }),
  activate: (id: string) => call<{ status: string; webhookToken: string | null }>('POST', `/agents/${id}/activate`, {}),
  deactivate: (id: string) => call('POST', `/agents/${id}/deactivate`, {}),
  archive: (id: string) => call('POST', `/agents/${id}/archive`, {}),
  restore: (id: string) => call('POST', `/agents/${id}/restore`, {}),
  rotateWebhook: (id: string) => call<{ webhookToken: string }>('POST', `/agents/${id}/webhook`, {}),
  test: (id: string, input: Record<string, unknown>) => call<{ executionId: string }>('POST', `/agents/${id}/test`, { input }),
  run: (id: string, input: Record<string, unknown>, idempotencyKey: string) => call<{ executionId: string; deduplicated: boolean }>('POST', `/agents/${id}/run`, { input }, { headers: { 'Idempotency-Key': idempotencyKey } }),

  executions: (o: { agentId?: string; status?: string; mode?: string; cursor?: string | null; limit?: number } = {}) => call<{ executions: Execution[]; nextCursor: string | null }>('GET', `/executions${q(o)}`),
  execution: (id: string) => call<{ execution: ExecutionDetail }>('GET', `/executions/${id}`),
  cancel: (id: string) => call<{ status: string }>('POST', `/executions/${id}/cancel`, {}),
  rerun: (id: string) => call<{ executionId: string }>('POST', `/executions/${id}/rerun`, {}),

  approvals: (status = 'pending', cursor?: string | null) => call<{ approvals: Approval[]; nextCursor: string | null }>('GET', `/approvals${q({ status, cursor })}`),
  approval: (id: string) => call<{ approval: Approval }>('GET', `/approvals/${id}`),
  approvalSummary: () => call<{ queues: { key: string; label: string; pending: number; href: string }[]; total: number }>('GET', '/approvals/summary'),
  decide: (id: string, decision: 'approve' | 'reject', note?: string) => call<{ status: string; executionResumed: boolean }>('POST', `/approvals/${id}/decision`, { decision, note }),

  collections: () => call<{ collections: Collection[] }>('GET', '/knowledge/collections'),
  createCollection: (body: { name: string; description?: string; scope: string; teamId?: string | null }) => call<{ id: string }>('POST', '/knowledge/collections', body),
  deleteCollection: (id: string) => call('DELETE', `/knowledge/collections/${id}`),
  documents: (id: string) => call<{ documents: KDocument[] }>('GET', `/knowledge/collections/${id}/documents`),
  /** PDF, Word (.docx) or text file: the server reads the text and keeps only the text. */
  uploadDocument: (id: string, file: File, title?: string) => {
    const fd = new FormData();
    fd.append('file', file, file.name);
    if (title) fd.append('title', title);
    return call<{ id: string; chunkCount: number; extracted: { kind: string; characters: number; pages?: number } }>('POST', `/knowledge/collections/${id}/documents/upload`, fd, { timeoutMs: 90_000 });
  },
  addDocument: (id: string, body: { title: string; content: string; sourceName?: string; mimeType?: string; sourceKind?: 'upload' | 'paste' }) => call<{ id: string; chunkCount: number }>('POST', `/knowledge/collections/${id}/documents`, body, { timeoutMs: 60_000 }),
  deleteDocument: (cid: string, did: string) => call('DELETE', `/knowledge/collections/${cid}/documents/${did}`),
  search: (text: string) => call<{ results: SearchResult[]; searchedCollections: number; mode?: 'words' | 'hybrid'; note?: string | null }>('GET', `/knowledge/search${q({ q: text })}`),
  document: (id: string) => call<{ document: { title: string; text: string; truncated: boolean; citation: string; collectionName: string } }>('GET', `/knowledge/documents/${id}`),

  connections: () => call<{ connections: Connection[]; counts: Record<string, number>; stateError: string | null }>('GET', '/connections'),
  commandCenter: () => call<CommandCenter>('GET', '/command-center'),

  appConnections: () => call<{ connections: AppConnection[] }>('GET', '/connectors'),
  appConnection: (id: string) => call<{ connection: AppConnection }>('GET', `/connectors/${id}`),
  connectorCatalog: () => call<{ catalog: CatalogEntry[]; oauthRedirectUri: string }>('GET', '/connectors/catalog'),
  previewOpenApi: (body: { spec?: string; specUrl?: string; readOnly?: boolean }) => call<{ preview: SpecPreview }>('POST', '/connectors/openapi/preview', body, { timeoutMs: 45_000 }),
  importOpenApi: (body: { name?: string; spec?: string; specUrl?: string; baseUrl?: string; readOnly?: boolean; auth?: AuthInput }) => call<{ connection: AppConnection }>('POST', '/connectors/openapi', body, { timeoutMs: 45_000 }),
  addCatalogApp: (body: { catalogKey: string; name?: string; readOnly?: boolean; baseUrlFields?: Record<string, string>; auth?: AuthInput }) => call<{ connection: AppConnection }>('POST', '/connectors/catalog', body),
  addMcpServer: (body: { name?: string; url: string; auth?: AuthInput }) => call<{ connection: AppConnection }>('POST', '/connectors/mcp', body, { timeoutMs: 45_000 }),
  setAppEnabled: (id: string, enabled: boolean) => call<{ status: string }>('POST', `/connectors/${id}/${enabled ? 'enable' : 'disable'}`, {}),
  setAppCredentials: (id: string, body: AuthInput) => call<{ status: string }>('PUT', `/connectors/${id}/credentials`, body),
  refreshMcpTools: (id: string) => call<{ connection: AppConnection }>('POST', `/connectors/${id}/refresh-tools`, {}, { timeoutMs: 45_000 }),
  authorizeApp: (id: string, returnTo = '/connectors') => call<{ authorizeUrl: string; expiresInSeconds: number }>('POST', `/connectors/${id}/authorize`, { returnTo }),
  callApp: (id: string, body: { operationId: string; params?: Record<string, unknown>; body?: unknown; confirm?: boolean }) => call<{ result: CallResult }>('POST', `/connectors/${id}/call`, body, { timeoutMs: 45_000, headers: body.confirm ? { 'Idempotency-Key': newIdempotencyKey() } : {} }),
  removeApp: (id: string) => call('DELETE', `/connectors/${id}`),
  connectorCalls: (connectionId?: string | null) => call<{ calls: ConnectorCall[] }>('GET', `/connectors/calls${q({ connectionId, limit: 50 })}`),

  posture: () => call<Posture>('GET', '/security/posture'),
  verifyAudit: () => call<{ verification: ChainVerification }>('GET', '/security/audit/verify', undefined, { timeoutMs: 60_000 }),
  retention: () => call<{ policy: RetentionPolicy; classes: Record<string, { label: string; min: number; max: number; default: number }> }>('GET', '/security/retention'),
  setRetention: (body: Partial<Pick<RetentionPolicy, 'connectorCallsDays' | 'webhookEventsDays' | 'executionTraceDays'>>) => call<{ policy: RetentionPolicy }>('PUT', '/security/retention', body),
  applyRetention: () => call<{ removed: Record<string, number>; ranAt: string }>('POST', '/security/retention/apply', {}),
  privacyRequests: () => call<{ requests: PrivacyRequest[]; erasure: { enabled: boolean; graceDays: number } }>('GET', '/privacy/requests'),
  requestErasure: (confirmEmail: string) => call<{ request: PrivacyRequest; willRun: boolean; note: string | null }>('POST', '/privacy/erasure', { confirmEmail }),
  cancelErasure: (id: string) => call('POST', `/privacy/erasure/${id}/cancel`, {}),

  mfaPolicy: () => call<{ requiredFor: MfaRequiredFor; values: MfaRequiredFor[] }>('GET', '/security/mfa-policy'),
  setMfaPolicy: (requiredFor: MfaRequiredFor) => call<{ requiredFor: MfaRequiredFor }>('PUT', '/security/mfa-policy', { requiredFor }),
  sessionPolicy: () => call<{ maxHours: number | null }>('GET', '/security/session-policy'),
  setSessionPolicy: (maxHours: number | null) => call<{ maxHours: number | null }>('PUT', '/security/session-policy', { maxHours }),
  sso: () => call<SsoSettings>('GET', '/sso'),
  saveSso: (body: { protocol?: 'oidc'; issuer: string; clientId: string; clientSecret?: string; jitRole?: string } | { protocol: 'saml'; metadataXml?: string; entityId?: string; ssoUrl?: string; certificate?: string; emailAttribute?: string; jitRole?: string }) => call<SsoSettings>('PUT', '/sso', body, { timeoutMs: 45_000 }),
  removeSso: () => call('DELETE', '/sso'),
  enforceSso: (enforce: boolean) => call<SsoSettings>('PUT', '/sso/enforce', { enforce }),
  testSso: () => call<{ authorizeUrl: string }>('POST', '/sso/test', {}),
  addSsoDomain: (domain: string) => call<SsoSettings>('POST', '/sso/domains', { domain }),
  verifySsoDomain: (domain: string) => call<SsoSettings>('POST', `/sso/domains/${encodeURIComponent(domain)}/verify`, {}),
  removeSsoDomain: (domain: string) => call('DELETE', `/sso/domains/${encodeURIComponent(domain)}`),

  factory: () => call<FactoryOverview>('GET', '/factory'),
  buildAgents: (body: FactoryRequest) => call<FactoryBuild>('POST', '/factory/builds', body, { timeoutMs: 120_000 }),
};

export const RISK_LABEL: Record<Risk, string> = { read: 'Reads', internal_write: 'Writes inside Starlane', external: 'Acts outside Starlane', financial: 'Financial' };
export const STATUS_LABEL: Record<ExecStatus, string> = { queued: 'Queued', running: 'Running', awaiting_approval: 'Waiting for approval', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled' };
export const AGENT_STATUS_LABEL: Record<AgentStatus, string> = { draft: 'Draft', ready: 'Ready', active: 'Active', disabled: 'Disabled', archived: 'Archived' };
export const statusColor = (s: string) => ({ completed: '#477054', active: '#477054', running: '#696D86', queued: '#8C6826', awaiting_approval: '#8C6826', ready: '#696D86', failed: '#A64F4B', cancelled: 'rgba(25,25,23,0.35)', disabled: 'rgba(25,25,23,0.35)', archived: 'rgba(25,25,23,0.25)', draft: 'rgba(25,25,23,0.35)' } as Record<string, string>)[s] || 'rgba(25,25,23,0.3)';

export function describeTrigger(t: Trigger): string {
  if (t.type === 'manual') return 'On demand';
  if (t.type === 'webhook') return 'When an event is posted';
  if (t.every === 'hour') return 'Every hour';
  const h = `${String(t.at_hour ?? 8).padStart(2, '0')}:00`;
  return t.every === 'day' ? `Every day at ${h}` : `Every ${(t.weekday || 'mon').toUpperCase()} at ${h}`;
}

export function newIdempotencyKey(): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `ui-${r}`;
}
