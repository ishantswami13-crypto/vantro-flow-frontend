// Client for the Starlane decision loop (backend: lib/routes/decisions.js).
// Every number shown on the decision screens comes from these responses;
// the frontend formats, it never calculates financial values.

import { API_BASE, authHeaders, fetchWithRetry } from '@/lib/api';
import { formatMoneyShort } from './locale';

export type Band = 'KNOWN' | 'LIKELY' | 'POSSIBLE' | 'UNKNOWN' | 'CONTRADICTED';
export type DecisionStatus =
  | 'OPEN' | 'NEEDS_INFORMATION' | 'SELECTED' | 'APPROVED' | 'EXECUTING'
  | 'SHADOWED' | 'EXECUTED' | 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'RESOLVED' | 'SUPERSEDED';

export interface Interval { mean: number; p10: number; p50: number; p90: number }

export interface DecisionOption {
  key: string;
  label: string;
  summary?: string;
  intent: { type: string; steps?: { type: string }[]; channel?: string };
  isDoNothing: boolean;
  reversibility?: string;
  blastRadius?: { summary?: string; entities?: number; amount?: number; external?: boolean } | null;
  approval?: { level?: string; label?: string; reason?: string } | null;
  valid: boolean;
  invalidReason?: string | null;
  executableAs?: string | null;
  assumptions?: { key: string; label: string; range: [number, number]; basis?: string }[];
  futures: {
    cash30?: Interval; cash60?: Interval; cash90?: Interval;
    probFullRecovery90?: number;
    creditLossAvoided?: Interval; marginLost?: Interval;
    value?: Interval; bestShare?: number; robustness?: number | null;
    stockoutProbability?: number; expectedCost?: Interval; workingCapitalFreed?: Interval;
    ordersLate?: number; valueAtRisk?: number; customersToldInAdvance?: number;
  };
}

export interface EvidenceItem {
  kind: 'OBSERVED_FACT' | 'CALCULATED_FACT' | 'OBSERVED_ASSOCIATION' | 'SIMULATED' | 'ASSUMPTION' | string;
  label: string;
  detail: string;
  calculation?: string;
  source?: { table?: string; id?: string; invoiceId?: string };
  observedAt?: string | null;
  value?: number;
}

export interface Unknown {
  key: string;
  label: string;
  detail?: string;
  valueOfInformation?: number | null;
  changesRecommendation?: boolean;
  status?: string;
  acquisition?: { how?: string; cost?: string; time?: string };
}

export interface Recommendation {
  key: string;
  label: string;
  why?: string;
  whyNot?: { key: string; reason: string }[];
  wouldChangeIf?: { assumption?: string; label: string; detail: string }[];
  informationFirst?: boolean;
  gainOverDoNothing?: number;
  stability?: number;
}

export interface DecisionListItem {
  id: string;
  kind: string;
  title: string;
  description?: string;
  status: DecisionStatus;
  currency?: string;
  deadline?: string | null;
  window?: { latestSafeAt?: string; costOfDelayPerWeek?: number | null; basis?: string };
  whyNow?: string[];
  expectedValue?: number | null;
  urgency?: number | null;
  materiality?: Record<string, number> | null;
  confidence?: { band: Band; score: number; components?: { name: string; value: number; detail?: string }[] } | null;
  attentionScore?: number | null;
  recommendation?: { key: string; label: string; informationFirst: boolean } | null;
  selectedOption?: string | null;
  collisions?: { type: string; with: string; withTitle: string; detail: string }[];
  discoveredAt?: string;
  updatedAt?: string;
  revision?: number;
}

export interface Decision extends Omit<DecisionListItem, 'recommendation'> {
  asOf: string;
  triggers: { code: string; label: string }[];
  whatIfIgnored?: string;
  affectedEntities: { type: string; id?: string; name?: string; number?: string; outstanding?: number; key?: string }[];
  objectives: { key: string; label: string; weight: number }[];
  constraints: { key: string; label: string; hard?: boolean; status?: string; type?: string }[];
  options: DecisionOption[];
  doNothingKey: string;
  evidence: EvidenceItem[];
  unknowns: Unknown[];
  assumptions: { key?: string; label: string; detail?: string; basis?: string }[];
  contradictions: { type: string; label?: string; detail?: string; authorityRule?: string; toResolve?: string }[];
  downsideRisk?: number | null;
  upsidePotential?: number | null;
  reversibility?: string;
  recommendation: Recommendation | null;
  informationRequests?: { unknownKey: string; label: string; taskId: string; requestedAt: string; status: string }[];
  analysis?: {
    stress?: { scenarios?: { key: string; label: string; best: string; values: Record<string, number> }[]; [k: string]: unknown } | null;
    sensitivity?: { results?: { assumption: string; label: string; flips: boolean; switches: { from: string; to: string; between: [number, number] }[] }[] } | null;
    robustness?: unknown;
    costOfDelay?: unknown;
    method?: string[] | string | null;
    process?: unknown;
    [k: string]: unknown;
  } | null;
  modelVersions?: Record<string, string>;
  definitions?: Record<string, unknown>;
  resolutionReason?: string | null;
  resolvedAt?: string | null;
}

export interface DecisionEvent {
  id: string;
  type: string;
  actor: { type: string; id: string; onBehalfOf?: string | null; agentKey?: string | null; agentVersion?: string | null; model?: string | null };
  payload: Record<string, unknown>;
  policy?: Record<string, unknown> | null;
  at: string;
}

export interface ActionRun {
  id: string;
  step_index: number;
  intent_type: string;
  adapter: string;
  connector: string;
  mode: 'SHADOW' | 'LIVE';
  status: string;
  would_have?: Record<string, unknown> | null;
  result?: Record<string, unknown> | null;
  postcondition?: { verified?: boolean; note?: string } | null;
  error?: string | null;
  delegation_chain?: { type: string; id: string; role?: string }[];
  created_at: string;
}

export interface Contract {
  id: string;
  selected_option: string;
  mode: 'SHADOW' | 'LIVE';
  status: string;
  rationale: Record<string, unknown>;
  expected_outcomes: { metric: string; horizonDays: number; scenario: string; option: string; mean?: number; p10?: number; p90?: number; probability?: number }[];
  success_criteria: { label: string }[];
  failure_criteria: { label: string }[];
  abort_conditions: { key: string; label: string }[];
  review_at: { afterDays: number }[];
  rollback_plan: { step: number; intent: string; how: string }[];
  activated_at?: string | null;
  verification?: {
    checkedAt: string; status: string; reason: string; realizedScenario: string; attributionNote: string;
    predictions: { target: string; horizonDays: number; expected: number | null; range: [number, number] | null; status: string; actual: number | null; insideRange: boolean | null }[];
    /** Supplier delay: each affected order, checked against the ledger. */
    observation?: {
      receivedInFullOn?: string | null;
      orders?: { orderId: string; customerName: string; neededBy: string | null; outcome: 'ON_TIME' | 'LATE' | 'PENDING' | 'UNKNOWN'; told: boolean }[];
    } | null;
  } | null;
  regret?: { exAnte: number; bestAtDecisionTime: string; note: string } | null;
  attribution?: string | null;
}

export interface DecisionDetail {
  decision: Decision;
  contract: Contract | null;
  runs: ActionRun[];
  observations: { id: string; text: string; confidence: string; author: string; at: string; trust: string }[];
  events: DecisionEvent[];
  pilotMode: 'SHADOW' | 'LIVE';
  externalSendEnabled: boolean;
  /** Which decision this replaced / was replaced by, and whether it is current. */
  lineage?: { supersedes: string | null; supersededBy: string | null; current: boolean };
  /** Customer-update drafts this decision prepared and what each is now. */
  notices?: DecisionNotice[];
}

export interface DecisionNotice {
  id: string;
  title: string;
  status: string;
  state: 'AWAITING_APPROVAL' | 'APPROVED_NOT_SENT' | 'WITHDRAWN' | 'NEEDS_REVIEW' | 'OUT_OF_STARLANE' | 'DISCARDED' | string;
  blockReason: string | null;
  message: string | null;
  orderLineId: string | null;
  neededBy: string | null;
  revisedDate: string | null;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
}

export interface HealthDimension { key: string; label: string; status: string; detail: string }

export interface TodayResponse {
  asOf: string;
  lastDiscovery: { at: string; status: string } | null;
  command: {
    open: number; needsInformation: number; awaitingApproval: number; readyToRun: number;
    underWatch: number; deadlinesThisWeek: number; offTrack: number;
    expectedUncollectedIfIgnored: Record<string, number>;
  };
  top: DecisionListItem[];
  receivables: { totalsByCurrency: Record<string, { open: number; overdue: number; openCount: number; overdueCount: number }>; invoices: number };
  health: { dimensions: HealthDimension[] };
  pilotMode: 'SHADOW' | 'LIVE';
  externalSendEnabled: boolean;
  stops: { allowed: boolean; blockedBy: { scope: string; key: string; reason: string }[] };
}

export interface DiscoverResponse {
  status: string;
  discovered: number; revised: number; reobserved: number; resolved: number; superseded?: number;
  watched: { kind: string; customer?: string; reason: string }[];
  degraded: { detector: string; error: string }[];
  durationMs: number;
}

export interface ControlsResponse {
  pilotMode: 'SHADOW' | 'LIVE';
  pilotModeIsDefault: boolean;
  autonomyCeiling: string;
  externalSendEnabled: boolean;
  globalStop: boolean;
  controls: { scope: string; scope_key: string; stopped: boolean; reason: string | null; set_at: string; cleared_at: string | null }[];
  effective: { allowed: boolean; blockedBy: { scope: string; key: string; reason: string }[] };
  agent: { key: string; version: string; model: string };
  scopes: string[];
}

export interface TrackRecord {
  contracts: number;
  byStatus: Record<string, number>;
  followedRecommendation: { count: number; share: number } | null;
  valueLedger: { entries: { decisionId: string; title: string; currency: string; horizonDays: number; collected: number; doNothingExpected: number; estimatedUplift: number }[]; estimatedUpliftByCurrency: Record<string, number>; note: string };
  autonomy: { ceiling: string; perAction: { action: string; verifiedLive: number; met: number; successRate: number | null; suggestedLevel: string; basis: string }[]; note: string };
  recent: { decisionId: string; title: string; option: string; mode: string; status: string; activatedAt: string | null; reason: string | null }[];
  calibration: { resolvedPredictions: number; pendingPredictions: number; intervalCoverage: number | null; nominalCoverage: number; meanBias: number | null; meanAbsoluteError: number | null; status: string };
}

export interface BacktestResponse {
  status: 'OK' | 'INSUFFICIENT_HISTORY';
  detail?: string;
  method?: { horizonDays: number; cutoffs: string[]; materialEvent: string; leakageGuard: string; excludedInvoiceObservations: number };
  scorecard: null | {
    engine: { flagged: number; materialEvents: number; detected: number; missed: number; falsePositives: number; precision: number | null; recall: number | null; medianWarningDaysBeforeBadDebt: number | null };
    simpleRule: { flagged: number; materialEvents: number; detected: number; missed: number; falsePositives: number; precision: number | null; recall: number | null; rule: string };
    doNothingForecast: { intervals: number; coverage: number | null; nominalCoverage: number; meanAbsoluteError: number | null; bias: number | null; biasNote: string };
    sampleWarning: string | null;
  };
}

export interface SimulateResponse {
  pinned: { assumptions: Record<string, number>; paymentSpeed: number | null };
  options: { key: string; label: string; valid: boolean; futures: DecisionOption['futures'] }[];
  recommendation: { key: string; label: string; changed: boolean };
  baselineRecommendation: string | null;
  persisted: false;
}

export class DecisionApiError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(status: number, body: Record<string, unknown>) {
    super(typeof body?.error === 'string' ? body.error : `Request failed (${status})`);
    this.status = status;
    this.body = body;
  }
}

async function call<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown, timeoutMs = 60_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchWithRetry(`${API_BASE}/api/decisions${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    let data: Record<string, unknown> = {};
    try { data = await res.json(); } catch { data = {}; }
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    if (!res.ok) throw new DecisionApiError(res.status, data);
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new DecisionApiError(0, { error: 'The request timed out. Check your connection and try again.' });
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ── Inbound shipments and supplier delays (backend: lib/routes/decisions.js) ──

export interface InboundShipment {
  id: string;
  product_id: string | null;
  product_name: string | null;
  sku: string | null;
  quantity: string | number;
  received_quantity: string | number | null;
  expected_at: string | null;
  original_expected_at: string | null;
  delay_reason: string | null;
  delay_reported_at: string | null;
  supplier_name: string | null;
  bill_number: string | null;
  stock_follows?: 'STARLANE' | 'EXTERNAL' | null;
  source_system?: string | null;
  external_ref?: string | null;
  sku_as_imported?: string | null;
  product_name_as_imported?: string | null;
  received_before_tracking?: string | number | null;
  unit_price?: string | number | null;
  currency?: string | null;
  receipt_count?: number;
}

export interface ReportDelayResponse {
  shipment: { id: string; expected_at: string; original_expected_at: string | null; delay_reason: string | null };
  decision: { id: string; status: string; title: string } | null;
  finding: { reason?: string } | null;
  discovery: { status: string; discovered: number; revised: number; resolved: number; degraded: { detector: string; error: string }[] };
}

// ── Operating data: open orders, purchase lines, goods receipts ──
// (backend: lib/domain/operations/operationalImport.js, lib/domain/inventory/goodsReceipt.js)
// Quantities and money arrive as exact decimal strings. Display only; never
// do arithmetic on them that is written back.

export type OpsKind = 'products' | 'components' | 'orders' | 'purchase_lines';
export type OpsField =
  | 'customer_name' | 'customer_ref' | 'order_ref' | 'line_ref' | 'record_id' | 'product_name' | 'sku' | 'quantity'
  | 'outstanding_quantity' | 'unit_price' | 'currency' | 'order_date' | 'promised_date' | 'status'
  | 'supplier_name' | 'supplier_ref' | 'supplier_tax_id' | 'po_ref' | 'received_quantity' | 'expected_date' | 'purchase_date' | 'unit_cost'
  | 'on_hand' | 'unit' | 'category' | 'finished_sku' | 'finished_name' | 'component_sku' | 'component_name' | 'quantity_per_unit';

/** A product question the owner answers: link to a product id, import unlinked, or skip the rows. */
export type ReviewChoice = string | 'UNLINKED' | 'SKIP';

export interface OpsImportOptions {
  mapping: Partial<Record<OpsField, string | null>>;
  dateOrders: Record<string, 'DMY' | 'MDY'>;
  sourceSystem: string;
  currency?: string | null;
  stockFollows?: 'STARLANE' | 'EXTERNAL';
  reviewChoices: Record<string, ReviewChoice>;
}

export interface OpsLimitation { key: string; severity: 'blocking' | 'reduces' | 'info'; message: string; rows?: number[] }

export interface OpsSummary {
  kind: OpsKind;
  counts: {
    rows: number | null; accepted: number; new: number; updated: number; unchanged: number; closedSkipped: number;
    reviewRequired: number; skippedByChoice: number; conflicts: number; rejected: number; duplicateRows: number; unlinked: number;
  };
  review: { key: string; label: string; reason: string; candidates: { id: string; name: string; sku: string | null }[]; unknown: boolean; rows: number[]; count: number }[];
  rejectedByReason: { reason: string; count: number; rows: number[]; example: string }[];
  conflicts: { row: number; ref: string | null; details: string[] }[];
  changes: { row: number; ref: string | null; changes: { field: string; from: unknown; to: unknown }[] }[];
  limitations: OpsLimitation[];
  sample: {
    row: number; action: 'INSERT' | 'UPDATE'; party: string; ref: string | null; product: string | null; productBasis: string | null;
    sku: string | null; productNameInFile: string | null; quantity: string; outstanding: string | null; received: string | null;
    price: string | null; currency: string | null; dueDate: string | null; status: string | null;
  }[];
  notInThisFile: number;
  entities?: {
    customersCreated?: number; suppliersCreated?: number; documentsCreated?: number; productSupplierLinks?: number;
    productsCreated?: number; productsUpdated?: number; openingStockRecorded?: number; componentLinks?: number;
  };
}

export interface OpsPreview {
  ok: true;
  kind: OpsKind;
  file: { name: string; type: string; sheet: string | null; rows: number; columns: string[]; sampleRows: string[][]; hash: string };
  alreadyImported: { batchId: string; filename: string; at: string } | null;
  proposal: {
    fields: Partial<Record<OpsField, { header: string; verdict: 'CONFIRMED' | 'SUGGESTED'; reason: string; fit: number }>>;
    dateOrders: Record<string, { order: 'DMY' | 'MDY' | null; verdict: 'PROVEN' | 'ASSUMED' | 'CONFLICT' | 'NOT_NEEDED'; reason: string }>;
    unmapped: string[];
    needsConfirmation: { key: string; message: string; reason: string; field?: OpsField; header?: string }[];
    missingRequired: string[];
  };
  suggestedInput: OpsImportOptions;
  tenant: { hasTallyStock: boolean; hasTallyPurchases: boolean };
  mappingErrors: string[];
  summary: OpsSummary | null;
}

export interface DiscoveryAfterChange {
  discovery: { status: string; discovered: number; revised: number; resolved: number; degraded: { detector: string; error: string }[] } | null;
  discoveryError: string | null;
  supplierDelayDecisions: { id: string; title: string; status: string }[];
}

export interface OpsCommit extends DiscoveryAfterChange {
  import: { batchId: string; alreadyImported: boolean; importedAt: string | null };
  summary: OpsSummary | null;
}

export interface OpenOrderLine {
  id: string; order_id: string; customer_name: string | null; order_ref: string | null; order_status: string | null; line_status: string | null;
  product_id: string | null; product_name: string | null; sku: string | null; sku_as_imported: string | null; product_name_as_imported: string | null;
  quantity: string; outstanding_quantity: string | null; unit_price: string | null; currency: string | null; needed_by: string | null;
  source_system: string | null; source_updated_at: string | null; missing: string[];
}

export interface OpsImportBatch {
  id: string; kind: OpsKind; sourceSystem: string | null; filename: string; status: string; completed_at: string | null;
  rows_total: number | null; rows_accepted: number | null; rows_rejected: number | null; rows_review_required: number | null; error_message: string | null;
}

export interface PurchaseLineSummary {
  id: string; orderedQuantity: string; receivedQuantity: string; outstandingQuantity: string; overReceived: string | null;
  stockFollows: 'STARLANE' | 'EXTERNAL'; productId: string | null; lineStatus: string | null;
}

export interface GoodsReceipt {
  id: string; purchaseLineId: string; kind: 'RECEIPT' | 'CORRECTION'; quantity: string; receivedOn: string;
  reference: string | null; notes: string | null; stockPosted: boolean; stockMovementId: string | null;
  receivedBefore: string; receivedAfter: string; orderedQuantity: string; recordedAt: string;
}

export interface ReceiptHistory {
  line: PurchaseLineSummary & { productName: string | null; sku: string | null; supplierName: string | null; purchaseRef: string | null; receivedBeforeTracking: string };
  receipts: GoodsReceipt[];
}

export interface RecordReceiptBody {
  kind: 'RECEIPT' | 'CORRECTION';
  quantity: string;
  receivedOn: string;
  reference?: string;
  notes?: string;
  /** One per receipt the owner means to record; reused unchanged on every retry of it. */
  idempotencyKey: string;
}

export interface RecordReceiptResponse extends DiscoveryAfterChange {
  duplicate: boolean;
  receipt: GoodsReceipt;
  line: PurchaseLineSummary;
  stock: { posted: boolean; reason: string | null };
}

/** A fresh idempotency key for one receipt. */
export function newReceiptKey(): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `rcpt-${rnd}`;
}

// ── Bring your own data (backend: lib/domain/decisions/ledgerImport.js) ──

export type LedgerField =
  | 'customer' | 'invoice_number' | 'invoice_date' | 'due_date' | 'amount' | 'paid_amount'
  | 'outstanding' | 'payment_date' | 'status' | 'currency' | 'credit_days' | 'phone';

export interface Limitation { key: string; severity: 'blocking' | 'reduces' | 'info'; message: string; affects: string }

export interface LedgerProfile {
  asOf: string;
  counts: {
    customers: number; invoices: number; paid: number; paidWithPaymentDate: number; open: number; overdue: number;
    openWithoutDueDate: number; customersWithPaymentHistory: number; rowsRejected: number;
  };
  period: { from: string | null; to: string | null; historyDays: number; newestRecordAgeDays: number | null };
  byCurrency: Record<string, { invoiced: number; open: number; overdue: number; openCount: number; overdueCount: number }>;
  rejectedByReason: { reason: string; count: number; rows: number[]; example: string }[];
  warnings: Record<string, { count: number; rows: number[] }>;
  possibleSameCustomer: string[][];
  limitations: Limitation[];
  canDetect: { overdue: boolean; paymentTrends: boolean; historicalReplay: boolean };
}

export interface ImportOptions {
  mapping: Partial<Record<LedgerField, string | null>>;
  dateOrders: Record<string, 'DMY' | 'MDY'>;
  allOpen?: boolean;
  currency?: string | null;
  defaultCreditDays?: number | null;
}

export interface ImportPreview {
  ok: true;
  file: { name: string; type: string; sheet: string | null; rows: number; columns: string[]; sampleRows: string[][]; hash: string };
  proposal: {
    fields: Partial<Record<LedgerField, { header: string; verdict: 'CONFIRMED' | 'SUGGESTED'; reason: string; fit: number }>>;
    dateOrders: Record<string, { order: 'DMY' | 'MDY' | null; verdict: 'PROVEN' | 'ASSUMED' | 'CONFLICT' | 'NOT_NEEDED'; reason: string }>;
    unmapped: string[];
    needsConfirmation: { key: string; message: string; reason: string; field?: string; header?: string }[];
    missingRequired: LedgerField[];
  };
  suggestedInput: ImportOptions;
  mappingErrors: string[];
  profile: LedgerProfile | null;
  sampleRecords: Record<string, unknown>[];
}

export interface FirstLook {
  lines: string[];
  needYou: number;
  watched: number;
  watchedBalances: number;
  insufficientInformation: boolean;
  top: DecisionListItem[];
  limitations: Limitation[];
}

export interface ImportCommit {
  import: { batchId: string; alreadyImported: boolean; counts: { inserted: number; updated: number; unchanged: number; skippedOtherSource: number; customersCreated?: number; customersMatched?: number } };
  profile: LedgerProfile;
  discovery: { status: string; discovered: number; revised: number; resolved: number } | null;
  discoveryError: string | null;
  firstLook: FirstLook;
}

export interface DataProfile extends LedgerProfile {
  freshness: { status: string; lastUpdateAt: string | null; detail: string };
  sources: Record<string, number>;
  recentImports: { filename: string; status: string; completed_at: string | null; rows_total: number; rows_accepted: number; rows_rejected: number }[];
}

export const FEEDBACK_KINDS = [
  { kind: 'USEFUL', label: 'Useful' },
  { kind: 'MATTERS', label: 'This matters' },
  { kind: 'ALREADY_KNEW', label: 'Already knew this' },
  { kind: 'NOT_IMPORTANT', label: 'Not important' },
  { kind: 'WRONG', label: 'Wrong' },
  { kind: 'MISSING_CONTEXT', label: 'Missing context' },
  { kind: 'OPTION_IMPOSSIBLE', label: 'An option is impossible' },
] as const;
export type FeedbackKind = typeof FEEDBACK_KINDS[number]['kind'];

/** A file the owner picked, or a Google Sheet share link the backend downloads. */
export type ImportSource = File | { sheetUrl: string; name: string };

async function upload<T>(path: string, file: ImportSource, options?: ImportOptions | null): Promise<T> {
  const form = new FormData();
  if ('sheetUrl' in file) form.append('sheetUrl', file.sheetUrl);
  else form.append('file', file);
  if (options) form.append('options', JSON.stringify(options));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180_000);
  try {
    const res = await fetch(`${API_BASE}/api/decisions${path}`, { method: 'POST', headers: { ...authHeaders() }, credentials: 'include', body: form, signal: controller.signal });
    let data: Record<string, unknown> = {};
    try { data = await res.json(); } catch { data = {}; }
    if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
    if (!res.ok) throw new DecisionApiError(res.status, data);
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new DecisionApiError(0, { error: 'The upload timed out. Check your connection and try again.' });
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function uploadOps<T>(path: string, file: File, kind: OpsKind, options?: OpsImportOptions | null): Promise<T> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  if (options) form.append('options', JSON.stringify(options));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 180_000);
  try {
    const res = await fetch(`${API_BASE}/api/decisions${path}`, { method: 'POST', headers: { ...authHeaders() }, credentials: 'include', body: form, signal: controller.signal });
    let data: Record<string, unknown> = {};
    try { data = await res.json(); } catch { data = {}; }
    if (res.status === 401 && typeof window !== 'undefined') window.location.href = '/login';
    if (!res.ok) throw new DecisionApiError(res.status, data);
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new DecisionApiError(0, { error: 'The upload timed out. Check your connection and try again.' });
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export type SimilarDecision = {
  id: string; title: string; status: string; decidedAt: string | null; createdAt: string;
  chosen: string | null; outcome: { status: string; detail: string | null; attribution: string | null };
  similarity: number; why: { sameCustomer: boolean; sharedSigns: string[]; sizeSimilarity: number };
};
export type SimilarResponse = { similar: SimilarDecision[]; note?: string; method?: string };

// The daily executive brief (GET /api/decisions/brief): read-only and
// deterministic. Amounts are per currency and never added across currencies.
export type BriefChange = { decisionId: string; title: string | null; type: string; group: 'new' | 'revised' | 'retired' | 'acted' | 'outcome'; label: string; by: string; at: string };
export type BriefAttention = { id: string; kind: string; title: string; status: string; currency: string; stake: number | null; deadline: string | null; whyNow: string | null; recommendation: { key: string; label: string } | null; evidenceCount: number; unknownCount: number };
export type BriefResult = { decisionId: string; title: string; mode: string; status: string; reason: string | null; attribution: string | null; attributionNote: string | null; checkedAt: string | null };
export type DailyBrief = {
  asOf: string;
  since: string;
  sinceSource: 'reader' | 'default';
  headline: string;
  method: string;
  changed: { counts: Record<'new' | 'revised' | 'retired' | 'acted' | 'outcome' | 'other', number>; items: BriefChange[] };
  exposure: { atStakeByCurrency: Record<string, number>; receivablesByCurrency: Record<string, { open: number; overdue: number; openCount: number; overdueCount: number }> | null };
  attention: BriefAttention[];
  attentionTotal: number;
  prepared: { pending: number; items: { id: string; title: string; actionType: string; decisionId: string | null; decisionTitle: string | null; createdAt: string }[] };
  results: BriefResult[];
  awaitingFirstCheck: number;
  underWatch: number;
  pilotMode: 'SHADOW' | 'LIVE';
  externalSendEnabled: boolean;
};

export const decisionsApi = {
  brief: (since?: string | null) => call<DailyBrief>('GET', `/brief${since ? `?since=${encodeURIComponent(since)}` : ''}`),
  today: () => call<TodayResponse>('GET', '/today'),
  list: (scope: 'active' | 'closed' | 'all' = 'active') => call<{ decisions: DecisionListItem[]; lastDiscovery: { at: string; status: string } | null }>('GET', `?scope=${scope}`),
  discover: () => call<DiscoverResponse>('POST', '/discover', {}, 120_000),
  get: (id: string) => call<DecisionDetail>('GET', `/${encodeURIComponent(id)}`),
  simulate: (id: string, body: { assumptions?: Record<string, number>; paymentSpeed?: number }) => call<SimulateResponse>('POST', `/${encodeURIComponent(id)}/simulate`, body),
  select: (id: string, optionKey: string, note?: string) => call<{ contract: Contract }>('POST', `/${encodeURIComponent(id)}/select`, { optionKey, note }),
  approve: (id: string, note?: string) => call<{ status: string }>('POST', `/${encodeURIComponent(id)}/approve`, { note }),
  execute: (id: string, authorizeLive = false) => call<{ mode: string; status: string; runs: ActionRun[] }>('POST', `/${encodeURIComponent(id)}/execute`, { authorizeLive }),
  handle: (id: string, body: { optionKey?: string; approve?: boolean; note?: string }) => call<{ steps: { step: string; mode?: string; status?: string }[]; mission: import('./os').Mission | null; next?: string }>('POST', `/${encodeURIComponent(id)}/handle`, body),
  reject: (id: string, reason?: string) => call<{ status: string }>('POST', `/${encodeURIComponent(id)}/reject`, { reason }),
  requestInformation: (id: string, unknownKey?: string, note?: string) => call<{ request: { taskId: string; label: string } }>('POST', `/${encodeURIComponent(id)}/request-information`, { unknownKey, note }),
  observe: (id: string, text: string, confidence: 'LOW' | 'MEDIUM' | 'HIGH') => call<{ observation: { id: string } }>('POST', `/${encodeURIComponent(id)}/observations`, { text, confidence }),
  verify: (id: string) => call<{ contract: Contract; final: boolean }>('POST', `/${encodeURIComponent(id)}/verify`),
  controls: () => call<ControlsResponse>('GET', '/controls'),
  setControls: (body: { pilotMode?: 'SHADOW' | 'LIVE'; scope?: string; scopeKey?: string; stopped?: boolean; reason?: string }) => call<Record<string, unknown>>('POST', '/controls', body),
  trackRecord: () => call<TrackRecord>('GET', '/track-record'),
  backtest: (horizonDays = 60) => call<BacktestResponse>('POST', '/backtest', { horizonDays }, 120_000),
  importPreview: (file: ImportSource, options?: ImportOptions | null) => upload<ImportPreview>('/import/preview', file, options),
  importCommit: (file: ImportSource, options: ImportOptions) => upload<ImportCommit>('/import/commit', file, options),
  dataProfile: () => call<DataProfile>('GET', '/data-profile'),
  feedback: (id: string, kind: FeedbackKind, note?: string, optionKey?: string) => call<{ recorded: boolean; label: string }>('POST', `/${encodeURIComponent(id)}/feedback`, { kind, note, optionKey }),
  similar: (id: string) => call<SimilarResponse>('GET', `/${encodeURIComponent(id)}/similar`),
  inboundShipments: () => call<{ shipments: InboundShipment[] }>('GET', '/inbound-shipments'),
  reportSupplierDelay: (body: { purchaseLineItemId: string; newExpectedAt: string; reason?: string }) => call<ReportDelayResponse>('POST', '/report-supplier-delay', body, 120_000),
  opsImportPreview: (file: File, kind: OpsKind, options?: OpsImportOptions | null) => uploadOps<OpsPreview>('/operations/import/preview', file, kind, options),
  opsImportCommit: (file: File, kind: OpsKind, options: OpsImportOptions) => uploadOps<OpsCommit>('/operations/import/commit', file, kind, options),
  opsImports: () => call<{ imports: OpsImportBatch[] }>('GET', '/operations/imports'),
  openOrders: () => call<{ lines: OpenOrderLine[]; checkable: number }>('GET', '/operations/open-orders'),
  receipts: (lineId: string) => call<ReceiptHistory>('GET', `/purchase-lines/${encodeURIComponent(lineId)}/receipts`),
  recordReceipt: (lineId: string, body: RecordReceiptBody) => call<RecordReceiptResponse>('POST', `/purchase-lines/${encodeURIComponent(lineId)}/receipts`, body, 120_000),
  getFeedback: (id: string) => call<{ feedback: { kind: FeedbackKind; label: string; note: string | null; optionKey: string | null; at: string }[] }>('GET', `/${encodeURIComponent(id)}/feedback`),
};

// ── Formatting (display only) ─────────────────────────────────────────────

// In the amount's own currency, written the way its market reads it, and
// shortened from 100,000 ($1.3M, £420K, ₹4.2L). No currency = the business's.
export function money(value: number | null | undefined, currency?: string | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return formatMoneyShort(value, { currency });
}

export function pct(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return `${Math.round(v * 100)}%`;
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function relTime(iso: string | null | undefined): string {
  if (!iso) return 'never';
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'just now';
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function daysUntil(isoDate: string | null | undefined): number | null {
  if (!isoDate) return null;
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`).getTime();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((d - today.getTime()) / 86400000);
}

export const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Needs a decision',
  NEEDS_INFORMATION: 'Waiting on information',
  SELECTED: 'Needs approval',
  APPROVED: 'Approved, ready to run',
  EXECUTING: 'Running',
  SHADOWED: 'Recorded in shadow mode',
  EXECUTED: 'Done, being verified',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
  RESOLVED: 'No longer applies',
  SUPERSEDED: 'Replaced by a newer decision',
};

export const BAND_LABEL: Record<string, string> = {
  KNOWN: 'Known',
  LIKELY: 'Likely',
  POSSIBLE: 'Possible',
  UNKNOWN: 'Unknown',
  CONTRADICTED: 'Contradicted',
};

export const EVIDENCE_LABEL: Record<string, string> = {
  OBSERVED_FACT: 'Observed',
  CALCULATED_FACT: 'Calculated',
  OBSERVED_ASSOCIATION: 'Pattern',
  SIMULATED: 'Simulated',
  ASSUMPTION: 'Assumption',
};
