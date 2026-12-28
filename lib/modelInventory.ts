// Model inventory for regulated lenders: types and calls for
// /api/model-inventory (backend lib/routes/modelInventory.js). Tiers, due
// dates, missing fields and points to fix are worked out on the server.

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authenticatedFetch, request } from "@/lib/api";
import { APP_HOME, OFFLINE } from "@/lib/offline";
import { saving } from "@/lib/unsaved";

export type Tier = "High" | "Medium" | "Low";
export type AnyTier = Tier | "Not scored" | "Not needed";
export type Calc = { score: number; tier: Tier; groups: Record<string, number>; forced: string | null };
export type TierDecision = {
  id: string; action: "Approved" | "Changed" | "Imported"; score: number; calc_tier: Tier; tier_before: Tier | null; tier_after: Tier;
  reason: string; decided_by: string; decided_on: string; account_email: string | null; created_at: string;
};
export type FieldKey =
  | "model_ref" | "name" | "version" | "kind" | "kind_reason" | "status" | "business_area" | "intended_use" | "used_for" | "model_type" | "acts_alone" | "personal_data" | "source" | "vendor" | "vendor_contract"
  | "customer_facing" | "customers_told" | "owner" | "developer" | "validator" | "approver" | "commissioned_on" | "last_validated_on" | "exception_ends_on" | "decommissioned_on"
  | "inputs_from" | "feeds_into" | "fallback" | "switch_off_by" | "past_findings";
export type SwitchedOff = { on: string; at: string; by: string; reason: string; drill: boolean; confirmed: { on: string; by: string } | null };
export type Model = Record<FieldKey, string | null> & {
  id: string; model_ref: string; name: string; status: string;
  scores: number[] | null; scored_by: string | null; scored_on: string | null; score_note: string | null;
  tier: AnyTier; tier_approved: boolean; calc: Calc | null; decision: TierDecision | null; route: string;
  next_validation_on: string | null; last_switch_test_on: string | null; /** The latest one, whatever came of it. */ last_switch_test: { on: string; result: "Pass" | "Partly" | "Fail" } | null; next_switch_test_on: string | null; tier_review_due: string | null; /** When the results must be checked again. */ next_check_on: string | null; /** Why the tier must be looked at again before its date. */ tier_again: string[];
  builtin: string | null; switch: SwitchedOff | null; signals: { open: number; overdue: number; waiting: number; incidents: number; check: { state: CheckState; data_to: string } | null } | null; missing: string[]; attention: string[]; created_at: string; updated_at: string;
  /** Which cards belong on its page. Only with one model. */
  cards?: { agent: boolean; reasons: boolean; /** Other cards that the guidance asks for on this model. */ more: string[] };
  proofs: Proof[]; claims: Partial<Record<ClaimKey, Claim>>; kind_check: KindCheck | null; go_live: GoLiveState;
  /** The tier in the lender's own list, as the last import gave it. */
  claimed_tier: Tier | null;
};
/** One attached file. `sha256` is its fingerprint, made when it was added. */
export type About = "validation" | "finding" | "incident" | "drill" | "contract" | "notice" | "fallback" | "agent" | "reasons" | "stress" | "explain" | "retired" | "built_on" | "data_place" | "exit_plan" | "training" | "document" | "approved_file" | "go_live" | "policy" | "gap";
export type Proof = {
  id: string; about: About; ref_id: string | null; file_name: string; size: number; sha256: string; note: string | null; added_by: string; account_email: string | null; created_at: string;
  taken_back: { by: string; reason: string; account_email: string | null; created_at: string } | null;
};
/** What stands behind a yes: clause numbers, the words customers see, who runs the fallback, what an AI agent may do, or the reasons for a refusal. */
export type ClaimKey = "contract" | "notice" | "fallback" | "agent" | "reasons" | "switch_off" | "stress" | "explain" | "retired" | "built_on" | "data_place" | "exit_plan" | "training" | "document" | "approved_file";
export type Claim = { earlier?: Record<string, string>[]; changed_on?: string | null; detail: Record<string, string | null>; /** The version of the model it was written for. */ model_version?: string | null; said_by: string; account_email: string | null; created_at: string };
export type KindAnswers = Record<string, "yes" | "no" | "unsure">;
export type KindQuestion = { key: string; ask: string; hint: string | null };
/** What the answers point to. `controls`: what to put around it if it is a rule. */
export type KindAdvice = { suggested: string; reasons: string[]; controls: string[] };
/** The last time someone answered the questions, and what they chose. */
export type KindCheck = { answers: KindAnswers; suggested: string; chosen: string; reason: string; decided_by: string; account_email: string | null; created_at: string; controls: string[] };
export type KindSigned = Pick<KindCheck, "answers" | "chosen" | "reason" | "decided_by">;
export type GoLiveStep = {
  step: "Asked" | "Approved" | "Refused" | "Ended" | "Committee"; to_status: string | null; ends_on: string | null; reason: string | null; done_by: string | null; still_open: string[] | null; account_email: string | null; created_at: string;
  /** What the model was that day, and the terms. Older lines have none. */
  record: { version?: string | null; controls?: string | null; committee?: string | null; committee_on?: string | null; committee_minute?: string | null; needs_committee?: string | null; committee_later?: boolean } | null;
  /** The sign-in that approved it also scored it or asked for it. null: the record does not say. */
  same_person?: boolean | null; committee_missing?: boolean; /** The committee said no afterwards. */ committee_refused?: boolean;
  /** The committee decided after the approval, and this person wrote it down. */
  committee_added?: { by: string | null; account_email: string | null; created_at: string; note: string | null };
};
export type GoLiveState = { approval: GoLiveStep | null; ask: GoLiveStep | null; refused: GoLiveStep | null; any: boolean; /** What is different from the day it was approved. */ changed: { label: string; from: string | null; to: string | null }[]; history: GoLiveStep[] };
/** What an approval needs first, in sentences. `tier` stops every approval, `Live` only plain Live. `committee`: why a committee has to decide. */
export type BeforeLive = { tier: string[]; Live: string[]; committee: Record<string, string | null>; seen: string };
/** Everything on record behind one point of the guidance. `written`: what the team typed for the whole company. */
export type Behind = { written: { text: string; owner: string | null } | null; items: { model: { id: string; name: string; model_ref: string }; claim: string; by: string | null; account: string | null; on: string | null; files: Proof[] }[]; total: number; files: Proof[] };
export type CheckState = "Reference" | "Within" | "Watch" | "Over";
export type Validation = { id: string; reason: string; version: string | null; finished_on: string; validator: string; independent: boolean; outcome: "Fit for use" | "Fit with conditions" | "Not fit for use"; summary: string; evidence: string | null; reported_on: string | null; reported_to: string | null };
export type Finding = { id: string; validation_id: string | null; source: string; severity: "High" | "Medium" | "Low"; title: string; detail: string | null; raised_on: string; raised_by: string; owner: string | null; due_on: string | null; status: "Open" | "Fixed" | "Risk accepted"; closed_on: string | null; closed_by: string | null; closing_note: string | null };
export type ModelChange = { id: string; size: "Small" | "Big"; what: string; why: string; asked_by: string; asked_on: string; status: "Asked" | "Approved" | "Refused" | "Made" | "Dropped"; decided_by: string | null; decided_on: string | null; decision_reason: string | null; made_on: string | null; made_by: string | null; version_before: string | null; version_after: string | null; /** Made before anybody approved it. */ already_on?: string | null };
export type Feed = { name: string; rows: number; blank: number; was?: number; psi?: number | null; state?: "Within" | "Watch" | "Over" | null; why?: string | null };
export type Check = {
  id: string; is_reference: boolean; reference_id: string | null; label: string; data_to: string; higher_is_safer: boolean; run_by: string; state: CheckState; created_at: string;
  limits: { psiWatch: number; psiOver: number; giniDrop: number; cutoff?: number };
  result: { rows: number; /** What the cut-off does. `own`: a yes or no score, which has its own. */ cut?: { at: number; own: boolean; flagged: number; share: number; caught: number | null; right: number | null } | null; blank: number; /** Rows left out because their score is a code for no score. */ coded?: number; /** The range that holds the true Gini 19 times out of 20. */ giniRange?: [number, number] | null; edges: number[]; spread: number[]; known: number; bads: number; gini: number | null; ks: number | null; powerNote: string | null; psi: number | null; /** The most that chance alone gives with this many rows. */ psiLuck?: number | null; giniChange: number | null; /** The file by name and the columns that were read. */ source?: { file: string | null; columns: Record<string, string | null>; version?: string | null }; /** Rows that do not count, in words. */ left?: { within: number | null; said?: string[] }; /** The share that went bad by age, for the loans of each quarter. */ vintage?: { ages: number[]; rows: { name: string; loans: number; bad: (number | null)[] }[] }; /** How early the warning came before a loan went bad. */ notice?: { bads: number; before: number; share: number; days: number | null }; /** What goes into the score, against the reference. */ feeds?: Feed[]; /** The reference it took the place of, after an alarm. */ replaces?: { label: string; data_to: string; state: CheckState; why: string }; /** The same check for each product, when the file names them. */ by_product?: ProductCheck[]; reasons: string[] };
};
export type ProductCheck = { name: string; rows: number; few?: boolean; known?: number; bads?: number; gini?: number | null; psi?: number | null; state?: CheckState | null; was?: { gini: number | null } };
export type FairGroup = { name: string; n: number; approved: number; rate: number | null; ratio: number | null; known: number; bad_rate: number | null; few: boolean; low: boolean };
export type PriceGroup = { name: string; few?: boolean; n?: number; mean?: number; against?: string; other?: number; times?: number; far?: boolean };
export type Fairness = { id: string; attribute: string; label: string; data_to: string; least_ratio: number; run_by: string; state: Exclude<CheckState, "Reference">; created_at: string; result: { flags?: boolean; rows: number; blank: number; top: string; groups: FairGroup[]; reasons: string[]; price?: { banded: boolean; tested: boolean; state: string; why: string[]; groups: PriceGroup[] } } };
type Power = { gini: number; ks: number };
export type Challenge = { id: string; other: string; label: string; data_to: string; least_gap: number; run_by: string; state: Exclude<CheckState, "Reference">; created_at: string; result: { rows: number; blank: number; bads: number; mine: Power; other: Power; gap: number; sure: boolean; caught: { share: number; mine: number; other: number }[]; reasons: string[] } };
export type OverrideReview = { id: string; label: string; data_to: string; most: number; run_by: string; state: Exclude<CheckState, "Reference">; created_at: string; result: { rows: number; referred: number; blank: number; over: number; up: number; down: number; rate: number; up_bad: number | null; usual_bad: number | null; by_reason: { name: string; up: number; down: number }[]; /** Branch by branch, the highest share first. */ by_place?: { name: string; n: number; over: number; rate: number; few: boolean; far: boolean }[]; place_count?: number; reasons: string[] } };
export type IncidentStep = { id: number; kind: "Update" | "Escalated" | "Stopped" | "Closed" | "Money" | "Answered" | "Ombudsman" | "Mistake"; outcome?: string | null; reference?: string | null; due_on?: string | null; from_insurer?: number | null; severity?: string | null; told?: string | null; step_at?: string | null; step_on: string; note: string | null; customers: number | null; cause: string | null; put_right: string | null; loss?: number | null; recovered?: number | null; loss_type?: string | null; risk_ref?: string | null; done_by: string };
export type Incident = { id: string; kind: string; severity: string; title: string; detail: string | null; happened_on: string; noticed_on: string; reported_by: string; followed_by?: string | null; state: "Open" | "Stopped" | "Closed" | "Mistake"; complaint_no?: string | null; reply_due_on?: string | null; answered_on?: string | null; answer?: string | null; reply?: string | null; ombudsman?: IncidentStep | null; model_version?: string | null; from_insurer?: number | null; loss?: number | null; recovered?: number | null; loss_type?: string | null; risk_ref?: string | null; customers_now: number | null; steps: IncidentStep[]; /** What it was first written down as, when that changed. */ severity_first?: string | null };
/** What is missing for one point: a `field` of the record, or something done `at` a tab of the model's page. */
export type Point = { key: string; paragraph: string; ask: string; missing: { text: string; field?: FieldKey; at?: string }[] };
export type PointModel = { id: string; model_ref: string; name: string; status: string; model_type: string | null; kind: string | null; tier: AnyTier; points: Point[]; missing: number; /** Other RBI rules that a word in the record points to. */ other: { about: string; why: string }[]; values: Partial<Record<FieldKey, string | null>> };
export type PointsView = { today: string; types: string[]; fields: Field[]; models: PointModel[] };
export type DrillStep = { id: number; kind: "Note" | "Stopped" | "Finished" | "Cancelled"; note: string | null; stopped: boolean | null; nothing_calls: boolean | null; fallback_worked: boolean | null; done_by: string | null; created_at: string; minute: number };
export type Drill = { id: string; model_id: string; name: string; model_ref: string; place: string; target_minutes: number | null; started_by: string; created_at: string; stopped_at: string | null; state: "Running" | "Stopped" | "Finished" | "Cancelled"; minutes: number | null; result: string | null; steps: DrillStep[]; proofs: Proof[] };
/** `now` is the server's clock, so a wrong clock on the laptop does not change the time shown. */
export type SwitchPlanRow = { id: string; name: string; model_ref: string; tier: AnyTier; off: boolean; who: string | null; stand_in: string | null; reach?: string | null; takes_over: string | null; run_by: string | null; steps: string[]; target_minutes: number | null; back_on: string | null; written: { by: string; at: string } | null; test: { result: string; on: string; minutes: number | null } | null; late: boolean; open: string[] };
export type SwitchPlan = { today: string; rows: SwitchPlanRow[]; counts: { live: number; named: number; takes_over: number; steps: number; passed: number } };
export type DrillsView = { now: string; /** Older ones are not sent. */ more?: boolean; places: string[]; drills: Drill[]; models: { id: string; name: string; model_ref: string; status: string; fallback: string | null; switch_off_by: string | null; last_passed_on: string | null }[] };
export type VendorAnswer = { status: string; on: string; note: string | null };
export type VendorModel = { id: string; name: string; model_ref: string; tier: AnyTier; status: string; live: boolean };
/** `id` is null for a company that is only named in the inventory so far. */
export type Vendor = { id: string | null; key: string; name: string; role: string | null; covers: string[]; contact: string | null; note: string | null; items: Record<string, VendorAnswer>; models: VendorModel[]; live: number; /** Live models that take a result from it as an input. */ fed: { id: string; name: string; model_ref: string; tier: AnyTier }[]; share: number; received: number; points: string[] };
export type Vendors = { today: string; vendors: Vendor[]; roles: string[]; statuses: string[]; items: { key: string; paragraph: string; name: string }[]; limit: number };
export type Starter = { list: { key: string; area: string; name: string; use: string; type: string | null; source: string | null; have: boolean }[]; sources: string[]; types: string[] };
export type Life = { validations: Validation[]; findings: Finding[]; changes: ModelChange[]; checks: Check[]; fairness: Fairness[]; challenges: Challenge[]; overrides: OverrideReview[]; incidents: Incident[] };
export type AiState = { available: boolean; model: string | null; on: boolean; last: { is_on: boolean; decided_by: string; reason: string; created_at: string } | null };
export type ReportSection = {
  key: string; title: string; written: { body: string; written_by: string; account_email?: string | null; on: string; ai: string | null; /** Written or changed after the report went to the committee. */ late?: "changed" | "added" | null } | null;
  /** Reported, so the text can no longer change. */
  locked?: boolean;
  draft: { id: string; body: string; model_name: string; odd_numbers: string[]; asked_by: string; created_at: string } | null;
};
export type WrittenReport = { model: { id: string; name: string; model_ref: string }; validation: Validation; findings: Finding[]; check: Check | null; ai: AiState; sections: ReportSection[]; /** The test runs tied to it when it was recorded. */ runs: { kind: RunKind; id: string; title: string; state: string; bad: boolean; data_to: string | null; on: string | null; head: string[]; rows: string[][]; more: { title: string; head: string[]; rows: string[][] }[]; notes: string[] }[]; /** What a reader would expect in the report and does not find. */ lacks: string[]; /** Open findings that no validation holds. */ loose: Finding[] };
export type RunKind = "check" | "fairness" | "challenge" | "override" | "switch" | "deep";
export type Access = "Viewer" | "Editor" | "Approver" | "Admin";
export type Suggestion = { id: string; made_by: string; created_at: string } & (
  | { kind: "field"; payload: { field: FieldKey; value: string }; source: { file: string; quote: string; /** From a newer list, brought by someone who may not change it alone. */ list?: boolean } }
  | { kind: "finding"; payload: { title: string; severity: string; detail: string; owner: string | null }; source: { check_id?: string; fairness_id?: string; challenge_id?: string; override_id?: string; deep_test_id?: string; test?: string; label?: string; data_to?: string } });
export type Demo = { on: false } | { on: true; name: string; tour: { title: string; href: string; at: string | null; say: string }[]; more: { title: string; href: string; at: string | null }[] };
export type Reading = { found: number; dropped: number; read: number; of: number };
export type Team = {
  me: { access: Access; member: boolean; email: string | null }; company: string | null; owner: string | null; two_people: boolean; two_step: boolean; owner_code_on: boolean; levels: Access[];
  members: { id: string; email: string; access: Access; joined_at: string; code_on: boolean }[]; invites: { id: string; email: string; access: Access; expires_at: string }[];
  log: { detail: { did: string; why?: string; email?: string; access?: string; was?: string }; account_email: string | null; created_at: string }[];
};
export type SignIns = { total: number; lines: { email: string | null; what: string; detail: string | null; ip: string | null; device: string | null; at: string }[] };
/** What one person holds. `id` stands for the name, so that no name is in an address. */
export type Holdings = {
  id: string; name: string; kinds: { key: string; label: string; items: { id: string; model_id: string | null; title: string }[] }[];
  /** Fields that name them together with somebody else. */
  beside: { label: string; model_id: string | null; title: string; value: string }[]; decided: { what: string; count: number }[];
};
export type HandedOver = { moved: number; models: number; removed: string | null; left: Holdings };
export type AccessPerson = { email: string; owner: boolean; level: Access; joined_at: string | null; last_wrote_at: string | null; code_on: boolean };
export type AccessReview = { id: string; people: (AccessPerson & { did: string; level_after: Access | null })[]; note: string | null; signed_by: string; account_email: string | null; created_at: string };
/** `people` is null for everyone but an Admin. */
export type AccessReviews = { today: string; last_on: string | null; next_on: string | null; overdue: boolean; people: (AccessPerson & { id: string })[] | null; reviews: AccessReview[]; did: string[]; me: string };
export type FileCheck = {
  sha256: string; state: "same" | "changed" | "forged" | "unsigned"; key: string; ours: boolean | null; history: "same" | "rewritten" | null;
  says: { lender: string; what: string; file: string | null; signed_at: string; key: string; made_up?: boolean } | null;
  known: { id: string; proof: boolean; file: string | null; by: string | null; at: string; signature: boolean } | null;
};
export type Trust = { checked_at: string; signed: { key: string; count: number; compared: number; other: number; since: string | null; other_keys: string[] }; seal: { entries: number; hash: string } | null; problems: { problem: "chain" | "missing" | "added" | "changed" | "record" | "file" | "signature" | "rewritten"; line_table: string; line_id: string; seq: number | null }[] };
export type ReadinessRow = { key: string; area: string; ask: string; answer: string; todo: string; paragraphs: string };
export type ReadinessCheck = { id: string; company: string; answered_by: string; on: string; answers: Record<string, string>; result: { rows: ReadinessRow[]; first: ReadinessRow[]; counts: { yes: number; partly: number; no: number; unsure: number; total: number } } };
export type Readiness = { company: string; who: { key: string; ask: string; options: string[] }[]; questions: { key: string; area: string; only?: string; ask: string }[]; answers: string[]; rbi: Lists["rbi"]; checks: ReadinessCheck[] };
export type Rating = "Met" | "Partly met" | "Not met" | "Not applicable";
export type ReviewStage = "Open" | "Checking" | "Final";
export type ReviewCounts = Record<Rating | "Not judged", number>;
export type ReviewDoc = { key: string; no: string; name: string; status: string; on?: string | null; note?: string | null; file?: { name: string; sha256: string } | null };
export type ReviewPerson = { key: string; name: string; job: string; on: string; said: string };
export type ReviewSample = { id: string; name: string; model_ref: string; tier: AnyTier; note: string | null; results: Record<string, string> };
export type Judgement = {
  key: string; area: string; paragraph: string; ask: string; rating: Rating | null; before: Rating | null; refs: string[]; record: { lines: string[]; open: { text: string; n: number }[] };
  seen?: string; gap?: string; action?: string; when?: string; owner?: string | null; due_on?: string | null; response?: string | null; basis?: string[]; docs?: string[];
};
export type ReviewPart = "documents" | "people" | "sample" | "requirements" | "report";
export type Handover = {
  company: string; two_people: boolean; copy: { at: string; by: string | null; mine: boolean; sha256: string; current: boolean } | null;
  erasures: { id: string; company: string; by: string; at: string }[];
};
export type FullReviews = {
  reviews: { id: string; company: string; lead: string; stage: ReviewStage; started_on: string; due_on: string; judged: number; counts: ReviewCounts | null }[];
  total: number; company: string; today: string; due: string; days: number; access: Access; proposal: boolean;
};
export type FullReview = {
  review: { id: string; company: string; lead: string; started_on: string; due_on: string; days_off: string[]; conclusion: string | null; stage: ReviewStage; sent_back: string | null; mine: boolean };
  final: { checkedBy: string; second: boolean; on: string; seal: { line: number; hash: string } | null } | null;
  snapshot: { on: string; conclusion: string | null; counts: ReviewCounts & { total: number }; areas: (ReviewCounts & { area: string })[]; requirements: Judgement[]; plan: string[]; documents: ReviewDoc[]; people: ReviewPerson[]; sample: ReviewSample[] };
  left: { part: ReviewPart; text: string }[]; shown?: string[]; models: { id: string; name: string; model_ref: string; tier: AnyTier }[]; suggested: string[]; access: Access; proposal: boolean; today: string;
  lists: { ratings: Rating[]; basis: string[]; when: { key: string; say: string }[]; docStatus: string[]; testResult: string[]; tests: { key: string; paragraph: string; ask: string }[]; roles: string[]; docGaps: Record<string, string[]>;
    guide: Record<string, { look: string[]; met: string; gap: string; action: string; when: string }>; questions: { role: string; questions: { ask: string; about: string[] }[] }[] };
  /** Only while the review is not final. */
  progress?: { day: number; days: number; steps: { key: ReviewPart | "check"; name: string; due_on: string; state: "Done" | "Late" | "To do" }[] };
};
export type Field = { key: FieldKey; heading: string; label: string; group: string; type: "short" | "long" | "choice" | "date"; max: number; required?: boolean; options?: string[]; /** A date that has already happened. */ past?: boolean };
export type Factor = { group: string; name: string; levels: string[] };
export type Settings = {
  months: Record<Tier, { validate: number; switchOff: number; /** Months until the results are checked again. */ check: number }>;
  weights: { Materiality: number; Complexity: number; Other: number };
  cutoffs: { High: number; Medium: number };
  alwaysHigh: { decidesAndHarms: boolean; bigMoneyRegulated: boolean };
  /** What a level of a factor means here, by the name of the factor. */ meanings?: Record<string, string>;
  limits: { overdueValidation: number; exceptions: number; oneVendor: number; outside: number; incidents: number };
};
export type Lists = {
  status: string[]; types: string[]; tiers: Tier[]; results: string[]; gapStatus: string[]; fields: Field[]; factors: Factor[];
  reasons: string[]; outcomes: string[]; sources: string[]; severity: string[]; incidents: string[]; replies: string[]; rulings: string[]; lossTypes: string[]; explain: string[]; missing: string[]; missingField: Record<string, FieldKey | "tier">; checks: string[]; rbi: { title: string; date: string; url: string }; kindQuestions: KindQuestion[];
};
export type Limit = { key: string; name: string; count: number; of: number; now: number; limit: number; over: boolean; vendor?: string | null; /** What Settings says, where the policy of the Board is stricter and counts instead. */ in_settings?: number; note?: string; decision?: LimitDecision };
/** The newest decision about a limit that is passed. Late: its day has passed. Worse: the share has grown since. */
export type LimitDecision = { decision: string; plan: string; owner: string; due_on: string; decided_by: string; decided_on: string; minute_no: string | null; account_email: string | null; was_now: number; state: "Stands" | "Late" | "Worse" };
export type Summary = { entries: number; models: number; rules: number; live: number; byTier: Record<string, number>; withMissing: number; missingFields: number; withAttention: number; missing: Record<string, number>; attention: Record<string, number>; limits: Limit[] };
export type GapTotals = { total: number; open: number; done: number; shown: number; written: number; notApplicable: number; clashes: number; overdue: number; noOwner: number; noDueDate: number };
export type Gap = {
  key: string; area: string; paragraph: string; ask: string; status: string; owner: string | null; due_on: string | null; missing: string | null; evidence: string | null; check: string;
  /** The same word as in the evidence report. */
  state: "Shown" | "Written" | "Open" | "Not applicable"; clash: boolean;
  live: { count: number; text: string; bad: boolean; filter: Record<string, string> | null } | null;
  /** What the evidence report says from the records, and how many entries nobody confirmed as live or not. `against`: marked not applicable while the record shows otherwise. */
  lines: string[]; unconfirmed: number; against: boolean;
};
/** What an inspector will ask about, found in the record itself. */
export type InspectorGroup = { key: string; title: string; rows: { text: string; who: string | null; on: string | null; model: { id: string; name: string; model_ref: string } | null }[] };
export type PolicyRow = { id: string; version: string; approved_on: string; approved_by: string; minute_no: string; review_on: string | null; note: string | null; added_by: string; account_email: string | null; created_at: string; files: Proof[] };
export type PolicyView = { today: string; settings: Settings; now: { id: string; version: string; approved_on: string; approved_by: string; minute_no: string; review_on: string | null; files: number; review_due: boolean; differs: string[] } | null; policies: PolicyRow[] };
/** One decision or task that waits. `yours` are for the person signed in. */
export type WaitingRow = {
  key: string; kind: string; group: "decide" | "do"; what: string; why: string | null; asked_by: string | null; since: string | null; days: number | null; due_on: string | null; late: boolean; mine: boolean; need: Access; href: string;
  model: { id: string; name: string; model_ref: string; tier: AnyTier; approved: boolean } | null;
};
export type Waiting = { today: string; access: Access; two_people: boolean; yours: WaitingRow[]; others: WaitingRow[]; held: string | null };
/** What to do first, worked out from the record in the same order for everyone. */
export type NextStep = { key: string; what: string; why: string; who: string | null; due: string | null; /** Whose date it is: of a model, or of the RBI requirement it answers. */ due_from: "model" | "gap" | null; models: { id: string; name: string; model_ref: string }[]; more: number; href: string };
export type SwitchTest = { id: string; tested_on: string; how: string | null; stopped: boolean | null; nothing_calls: boolean | null; fallback_worked: boolean | null; minutes_to_stop: number | null; tested_by: string; result: string; notes: string | null };
export type ModelEvent = { id: string; kind: string; detail: Record<string, unknown>; account_email: string | null; created_at: string };
export type SwitchAction = { action: "off" | "confirmed" | "on"; drill: boolean; decided_by: string; reason: string; account_email: string | null; created_at: string };
type GatewayCount = { n: number; last_at: string } | null;
/** Calls to this model that pass through Halvor. `counts.passed` is since the switch-off when the model is off, else the last 7 days. */
export type Gateway = { available: boolean; path: string; set: { url: string; fallback_url: string | null; key_hint: string } | null; counts: { passed: GatewayCount; blocked: GatewayCount; fallback: GatewayCount } };
/** What one person has to do. `name` is null for work that nobody is named for. `text` is the same list, ready to paste. */
export type PersonWork = { name: string | null; late: number; text: string; items: { what: string; model: string | null; model_id: string | null; gap_key: string | null; tab: string | null; due_on: string | null; late: boolean; note: string | null }[] };
export type Review = { what: string; due_on: string | null; days: number | null; state: "Never done" | "No date" | "Overdue" | "Due"; who: string | null; model_id: string | null; model_ref: string | null; name: string; tier: AnyTier | null; gap_key: string | null };
/** Today's date in India. */
/** The day in India of a moment, as 2026-12-31. */
export const istDay = (at: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at));
export const todayIST = () => istDay(new Date());

export type SinceRow = { what: string; model: { name: string; model_ref: string } | null; text: string; on: string | null; who: string | null; n?: number };
export type Since = { from: string; to: string; met: boolean; first: string | null; wrong: SinceRow[]; looser: SinceRow[]; decided: SinceRow[]; undone: SinceRow[]; totals: Compared["totals"] };
export type ValidationPlan = { who: string[]; days: string; parts: { title: string; steps: { text: string; test: { text: string; tab: string } | null }[] }[]; after: string[] };
export type Compared = {
  today: string; from: string; to: string; first: string | null; same: number;
  totals: { measure: string; was: number; now: number; better: number }[];
  models: { id: string; model_ref: string; name: string; tier: string; kind: "New" | "Changed" | "Removed"; lines: { text: string; tone: "good" | "bad" | null }[] }[];
};
export type AsOf = { today: string; date: string; first: string | null; models: Model[] };
export type Overview = { today: string; models: Model[]; summary: Summary; settings: Settings; /** False until somebody here saved them: they are only starting values. */ settings_saved: boolean; defaults: Settings; ai: AiState; access: Access; /** In somebody else's inventory, by a code. */ member: boolean; demo: boolean; gapTotals: GapTotals; lists: Lists };
/** Something that a user of the model reported, and the answer. */
export type Problem = { id: string; what: string; seen_on: string; example: string | null; reported_by: string; account_email: string | null; created_at: string; outcome: "Incident" | "No incident" | null; answer: string | null; answered_by: string | null; answered_at: string | null };
export type Detail = { model: Model & { life: Life }; problems: Problem[]; settings: Settings; decisions: TierDecision[]; tests: SwitchTest[]; deep_tests: { id: string; title: string; label: string; data_to: string; state: "Within" | "Watch" | "Over" | "Cannot tell"; run_by: string }[]; events: ModelEvent[]; switches: SwitchAction[]; gateway: Gateway; suggestions: Suggestion[]; two_people: boolean; ai: AiState; access: Access; lists: Lists; today: string; /** Null for a fixed rule. */ validation_plan: ValidationPlan | null; /** Live models with an exception, this one counted in. */ exceptions: { count: number; of: number; limit: number }; /** What would still be open if this model were live today. */ open_if_live: Record<string, string[]>; before_live: BeforeLive };
/** A field a column can fill. The tier in the lender's own list is not a field of the record. */
export type ImportField = Omit<Field, "key"> & { key: FieldKey | "claimed_tier" };
type RowAt = { line: number; sheet?: string; model_ref: string | null; name: string | null };
export type ImportPreview = {
  rows: { line: number; sheet?: string; was?: Record<string, [string | null, string | null]>; model_ref: string; name: string; action: "new" | "update" | "same"; changed: string[]; scored: boolean; claimed?: Tier; /** Live in the file, and saved as To confirm. */ waits?: boolean; approval: Tier | null; warnings: string[]; /** The warnings that the last import had too. */ told?: string[]; /** Left out, and put to an Approver when the import is saved. */ asks?: { field: string; value: string; now: string | null }[] }[];
  /** How the columns were read, when that came from an earlier import or from a person. */ columns?: ColumnChoice;
  /** `may`: a person can tick this row to bring it in. */
  skipped: (RowAt & { reason: string; problem?: boolean; may?: boolean })[];
  /** Words in a column of choices that Halvor does not know. */
  unknown: { field: string; word: string; n: number }[];
  /** In the inventory, not in this file. Nothing happens to them. */
  missing: { id: string; model_ref: string; name: string; status: string }[];
  notes: string[]; settings: boolean; gaps: number; tests: number; counts: { new: number; update: number; same: number; skipped: number }; fingerprint?: string; applied?: boolean; import_id?: string; unread: string[];
  /** New rows that look like an entry that is here. `said`: the id of that entry, "new", or null while nobody has said. */
  looks: RowLook[];
  ask: RowAsk[]; answered: { line: number; name: string; set: RowAnswer }[];
};
export type RowLook = { at: string; line: number; sheet?: string; name: string; model_ref: string | null; like: { id: string; model_ref: string; name: string; /** The same words, or the same ID with no better match. */ sure?: boolean; because: string }[]; said: string | null; /** Why the answer cannot stand yet. */ problem: string | null };
/** What a person says about a new row where the list says nothing, by "sheet:line". */
export type RowAnswer = { kind?: string; model_type?: string; source?: string };
export type RowAnswers = Record<string, RowAnswer>;
export type AskKey = keyof RowAnswer;
export type RowAsk = { at: string; line: number; sheet?: string; name: string; used_for: string | null; need: AskKey[]; /** Read from words in the row, never decided. */ suggest: Partial<Record<AskKey, { value: string; because: string }>> };
/** A lender's own list: which column is which, as Halvor guesses it. `map`: field to column. `words`: what stands in the column, and how often. */
export type OwnSheet = { sheet: string; row: number; lines: number; columns: { col: number; heading: string; sample: string[]; words: [string, number][] }[]; map: Partial<Record<string, number>> };
/** `words`: field to { their word: ours }. */
export type ColumnChoice = Pick<OwnSheet, "sheet" | "row" | "map"> & { words?: Record<string, Record<string, string>> };
export type MatchAsk = { match: OwnSheet[]; fields: ImportField[]; words: Record<string, Record<string, string>> };
export type ImportCounts = { new: number; update: number; same: number; skipped: number; warnings: number; missing: number; gaps: number; tests: number };
export type SavedImport = { id: string; file_name: string; sha256: string; counts: ImportCounts; account_email: string | null; created_at: string };
/** The daily backup of an offline Halvor. `good`: the last one that was put back and counted. */
export type BackupState = { at: string | null; ok: boolean; error: string | null; good: { at: string; file: string; bytes: number; tables: number; rows: number } | null; kept: number; running: boolean };
/** Whether an entry already runs. Saying so approves nothing. */
export type BulkWhat = "tier" | "ask" | "approve";
/** What one model says to a decision for many. `seen` goes back with the decision, so nobody approves a record that changed meanwhile. */
export type BulkRow = { id: string; name: string; model_ref: string; status: string; tier: string; score: number | null; calc_tier: string | null; committee: string | null; open: string[]; ok: boolean; why: string | null; code?: string | null; /** What a request for this model asks for. */ asked?: { to: string; ends_on: string | null } | null; seen: string[] | { score: number; tier: string } | null; seen_record?: string };
export type InUseRow = { id: string; answer: "yes" | "no" | "gone"; since?: string; validated?: string; owner?: string };
export type ReplyPreview = { changes: { key: string; paragraph: string; ask: string; set: { owner?: string; due_on?: string; response?: string } }[]; notes: string[]; fingerprint: string };

export const API = "/api/model-inventory";
const send = async <T,>(method: string, path: string, body: unknown) => {
  const kept = saving(), r = await request<T>(`${API}${path}`, { method, body: JSON.stringify(body) });
  kept();
  return r;
};
type Job = { job: string };
/** A local AI model can need minutes. The server then answers { job }, and this asks again until the work is done. */
async function slow<T extends object>(first: Promise<T | Job>): Promise<T> {
  let r = await first;
  while ("job" in r) r = await request<T | Job>(`${API}/ai-jobs/${r.job}`);
  return r;
}
export type Changed = Omit<Detail, "lists" | "today" | "ai" | "access">;
type Body = Record<string, unknown>;

export const modelsApi = {
  status: () => request<{ enabled: boolean; ready: boolean; models_only?: boolean }>(`${API}/status`),
  overview: () => request<Overview>(API),
  get: (id: string) => request<Detail>(`${API}/models/${id}`),
  create: (body: Partial<Record<FieldKey, string | null>> & { kind_check?: KindSigned }) => send<Changed>("POST", "/models", body),
  /** `was`: what the screen showed, so that nobody else's newer value is replaced unseen. */
  update: (id: string, body: Partial<Record<FieldKey, string | null>> & { was?: Partial<Record<FieldKey, string>> }) => send<Changed>("PATCH", `/models/${id}`, body),
  remove: (id: string) => request<{ success: boolean }>(`${API}/models/${id}`, { method: "DELETE" }),
  score: (id: string, body: { scores: number[]; scored_by: string; score_note: string; was?: number[] | null }) => send<Changed>("PUT", `/models/${id}/scores`, body),
  decide: (id: string, body: { action: "approve" | "change"; tier?: Tier; decided_by: string; reason: string; committee_on?: string; committee_minute?: string; seen: { score: number; tier: Tier; decision: string | null } }) => send<Changed>("POST", `/models/${id}/tier-decision`, body),
  switchTest: (id: string, body: Record<string, unknown>) => send<Changed>("POST", `/models/${id}/switch-tests`, body),
  switch: (id: string, body: Record<string, unknown>) => send<Changed>("POST", `/models/${id}/switch`, body),
  saveGateway: (id: string, body: { url: string; fallback_url: string; new_key?: boolean }) => send<Changed & { key: string | null }>("PUT", `/models/${id}/gateway`, body),
  removeGateway: (id: string) => request<Changed>(`${API}/models/${id}/gateway`, { method: "DELETE" }),
  reviews: () => request<{ today: string; reviews: Review[]; people: PersonWork[]; /** Names that may be one person. */ same_names: { name: string; models: number }[][] }>(`${API}/reviews`),
  meetings: () => request<{ today: string; meetings: { on: string; what: string }[] }>(`${API}/meetings`),
  since: (from: string) => request<Since>(`${API}/since?from=${from}`),
  downloadSince: (from: string) => download(`${API}/since?from=${from}&file=pdf`, "GET", `since-${from}.pdf`),
  compare: (from: string, to: string) => request<Compared>(`${API}/compare?from=${from}&to=${to}`),
  downloadCompare: (from: string, to: string) => download(`${API}/compare?from=${from}&to=${to}&file=pdf`, "GET", `what-changed-${from}-to-${to}.pdf`),
  asOf: (date: string) => request<AsOf>(`${API}/as-of?date=${date}`),
  downloadAsOf: (date: string) => download(`${API}/as-of?date=${date}&file=xlsx`, "GET", `model-inventory-as-of-${date}.xlsx`),
  addValidation: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/validations`, body),
  reported: (id: string, body: Body) => send<Changed>("POST", `/validations/${id}/reported`, body),
  addFinding: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/findings`, body),
  updateFinding: (id: string, body: Body) => send<Changed>("PATCH", `/findings/${id}`, body),
  reportProblem: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/problems`, body),
  answerProblem: (id: string, body: Body) => send<Changed>("POST", `/problems/${id}/answer`, body),
  downloadStaffPage: (id: string) => download(`${API}/models/${id}/staff-page`, "POST", "for-users.pdf"),
  addIncident: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/incidents`, body),
  addIncidentStep: (id: string, body: Body) => send<Changed>("POST", `/incidents/${id}/steps`, body),
  askChange: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/changes`, body),
  stepChange: (id: string, body: Body) => send<Changed>("POST", `/changes/${id}/step`, body),
  checkColumns: (id: string, file: File) => upload<{ headings: string[] }>(`/models/${id}/checks?columns=1`, file, {}),
  addCheck: (id: string, file: File, fields: Record<string, string>) => upload<Changed>(`/models/${id}/checks`, file, fields),
  fairnessColumns: (id: string, file: File) => upload<{ headings: string[] }>(`/models/${id}/fairness?columns=1`, file, {}),
  addFairness: (id: string, file: File, fields: Record<string, string>) => upload<Changed>(`/models/${id}/fairness`, file, fields),
  secondColumns: (id: string, file: File) => upload<{ headings: string[] }>(`/models/${id}/challenges?columns=1`, file, {}),
  addSecond: (id: string, file: File, fields: Record<string, string>) => upload<Changed>(`/models/${id}/challenges`, file, fields),
  overrideColumns: (id: string, file: File) => upload<{ headings: string[] }>(`/models/${id}/overrides?columns=1`, file, {}),
  addOverrides: (id: string, file: File, fields: Record<string, string>) => upload<Changed>(`/models/${id}/overrides`, file, fields),
  points: () => request<PointsView>(`${API}/points`),
  addPointModel: (body: { name: string; model_type: string; live: boolean }) => send<PointsView & { id: string }>("POST", "/points/models", body),
  switchPlan: () => request<SwitchPlan>(`${API}/switch-plan`),
  downloadSwitchPlan: () => download(`${API}/switch-plan`, "POST", "switch-off-plan.pdf"),
  drills: () => request<DrillsView>(`${API}/drills`),
  startDrill: (id: string, body: Body) => send<DrillsView>("POST", `/models/${id}/drills`, body),
  drillStep: (id: string, body: Body) => send<DrillsView>("POST", `/drills/${id}/steps`, body),
  addProof: (id: string, file: File, fields: Record<string, string>) => upload<Changed>(`/models/${id}/proofs`, file, fields),
  addGapProof: (key: string, file: File, fields: Record<string, string>) => upload<Behind>(`/gaps/${key}/proofs`, file, fields),
  downloadProof: (p: Proof) => download(`${API}/proofs/${p.id}/file`, "GET", p.file_name),
  takeBackProof: (id: string, body: Body) => send<Changed | Behind>("POST", `/proofs/${id}/take-back`, body),
  saveClaim: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/claims`, body),
  // These two save nothing, so what was typed on the page still counts as not saved.
  kindSuggestion: (answers: KindAnswers) => request<KindAdvice>(`${API}/kind-suggestion`, { method: "POST", body: JSON.stringify({ answers }) }),
  refusalWords: (id: string, codes: string) => request<{ text: string }>(`${API}/models/${id}/refusal-words`, { method: "POST", body: JSON.stringify({ codes }) }),
  saveKind: (id: string, body: KindSigned) => send<Changed>("POST", `/models/${id}/kind-checks`, body),
  downloadAgentCard: (id: string) => download(`${API}/models/${id}/agent-card`, "POST", "agent-limits.pdf"),
  goLive: (id: string, body: Body) => send<Changed>("POST", `/models/${id}/go-live`, body),
  behindGap: (key: string) => request<Behind>(`${API}/gaps/${key}/proof`),
  behindPoint: (id: string, key: string) => request<Behind>(`${API}/models/${id}/points/${key}/proof`),
  vendors: () => request<Vendors>(`${API}/vendors`),
  addVendor: (body: Body) => send<Vendors & { id: string }>("POST", "/vendors", body),
  updateVendor: (id: string, body: Body) => send<Vendors>("PATCH", `/vendors/${id}`, body),
  removeVendor: (id: string) => request<Vendors>(`${API}/vendors/${id}`, { method: "DELETE" }),
  vendorQuestions: (id: string) => download(`${API}/vendors/${id}/questions`, "GET", "questions-for-the-vendor.docx"),
  starter: () => request<Starter>(`${API}/starter`),
  addStarter: (picks: Body[]) => send<{ added: number; already: number }>("POST", "/starter", { picks }),
  downloadPartner: (usedFor?: string) => download(`${API}/partner-summary`, "POST", "model-risk-summary.pdf", usedFor ? { used_for: usedFor } : undefined),
  report: (validationId: string) => request<WrittenReport>(`${API}/validations/${validationId}`),
  saveSection: (validationId: string, body: { section: string; body: string; written_by: string; draft_id?: string }) => send<WrittenReport>("PUT", `/validations/${validationId}/sections`, body),
  askDraft: (validationId: string, body: { section: string; asked_by: string }) => slow(send<WrittenReport | Job>("POST", `/validations/${validationId}/drafts`, body)),
  rejectDraft: (draftId: string, body: { decided_by: string }) => send<WrittenReport>("POST", `/drafts/${draftId}/reject`, body),
  downloadValidation: (validationId: string) => download(`${API}/validations/${validationId}/pdf`, "GET", "validation-report.pdf"),
  downloadValidationWord: (validationId: string) => download(`${API}/validations/${validationId}/word`, "GET", "validation-report.docx"),
  switchAi: (body: { on: boolean; decided_by: string; reason: string }) => send<{ ai: AiState }>("POST", "/ai-switch", body),
  readDocument: (id: string, file: File) => slow(upload<(Changed & { reading: Reading }) | Job>(`/models/${id}/read-document`, file, {})),
  suggestion: (id: string, body: Body) => send<Changed>("POST", `/suggestions/${id}`, body),
  team: () => request<Team>(`${API}/team`),
  invite: (body: { email: string; access: string }) => send<Team & { code: string; days: number }>("POST", "/team/invites", body),
  cancelInvite: (id: string) => request<Team>(`${API}/team/invites/${id}`, { method: "DELETE" }),
  join: (code: string) => send<{ joined: true }>("POST", "/team/join", { code }),
  startOwn: () => send<{ started: true }>("POST", "/team/start-own", {}),
  people: () => request<{ people: { id: string; name: string; count: number; /** Not a committee, a team or a vendor. */ person: boolean }[] }>(`${API}/people`),
  holdings: (id: string) => request<Holdings>(`${API}/people/${id}`),
  handOver: (body: Body) => send<HandedOver>("POST", "/people/handover", body),
  accessReviews: () => request<AccessReviews>(`${API}/team/access-reviews`),
  signAccess: (body: Body) => send<AccessReviews>("POST", "/team/access-reviews", body),
  setAccess: (id: string, access: string) => send<Team>("PATCH", `/team/members/${id}`, { access }),
  removeMember: (id: string) => request<Team>(`${API}/team/members/${id}`, { method: "DELETE" }),
  twoPeople: (on: boolean, why?: string) => send<Team>("PUT", "/team/two-people", { on, why }),
  needCode: (on: boolean) => send<Team>("PUT", "/team/two-step", { on }),
  signIns: () => request<SignIns>(`${API}/team/sign-ins`),
  downloadSignIns: () => download(`${API}/team/sign-ins?file=csv`, "GET", "sign-ins.csv"),
  trust: () => request<Trust>(`${API}/trust`),
  signingKey: () => request<{ key: string }>(`${API}/trust/key`),
  checkFile: (file: File) => upload<FileCheck>("/trust/file", file, {}),
  downloadSignature: (id: string) => download(`${API}/trust/signatures/${id}`, "GET", "signature.json"),
  downloadChecker: () => download(`${API}/trust/checker`, "GET", "halvor-file-check.html"),
  checkSeal: (entries: number, hash: string) => send<{ match: boolean; at: string | null }>("POST", "/trust/check", { entries, hash }),
  readiness: () => request<Readiness>(`${API}/readiness`),
  saveReadiness: (body: { company: string; answered_by: string; answers: Record<string, string> }) => send<ReadinessCheck>("POST", "/readiness", body),
  downloadReadiness: (id: string) => download(`${API}/readiness/${id}/pdf`, "GET", "readiness-check.pdf"),
  applyReadiness: (id: string) => send<{ changed: number }>("POST", `/readiness/${id}/apply`, {}),
  fullReviews: () => request<FullReviews>(`${API}/full-reviews`),
  startReview: (body: Body) => send<FullReview>("POST", "/full-reviews", body),
  fullReview: (id: string) => request<FullReview>(`${API}/full-reviews/${id}`),
  updateReview: (id: string, body: Body) => send<FullReview>("PATCH", `/full-reviews/${id}`, body),
  deleteReview: (id: string) => request<{ success: boolean }>(`${API}/full-reviews/${id}`, { method: "DELETE" }),
  saveReviewItem: (id: string, kind: string, key: string, body: Body) => send<FullReview>("PUT", `/full-reviews/${id}/items/${kind}/${key}`, body),
  removeReviewItem: (id: string, kind: string, key: string) => request<FullReview>(`${API}/full-reviews/${id}/items/${kind}/${key}`, { method: "DELETE" }),
  reviewFile: (id: string, key: string, file: File) => upload<FullReview>(`/full-reviews/${id}/documents/${key}/file`, file, {}),
  readReplies: (id: string, file: File) => upload<ReplyPreview>(`/full-reviews/${id}/replies`, file, {}),
  saveReplies: (id: string, file: File, fingerprint: string) => upload<FullReview>(`/full-reviews/${id}/replies?apply=1`, file, { fingerprint }),
  stepReview: (id: string, body: Body) => send<FullReview>("POST", `/full-reviews/${id}/step`, body),
  applyReview: (id: string) => send<{ changed: number }>("POST", `/full-reviews/${id}/apply`, {}),
  handover: () => request<Handover>(`${API}/handover`),
  copyAll: () => download(`${API}/handover/copy`, "POST", "model-inventory-copy.zip"),
  eraseAll: (body: Body) => download(`${API}/handover/erase`, "POST", "record-of-deletion.pdf", body),
  downloadErasure: (id: string) => download(`${API}/handover/erasures/${id}/pdf`, "GET", "record-of-deletion.pdf"),
  assurance: (body: Body) => download(`${API}/full-reviews/assurance`, "POST", "answers-for-it-and-legal.docx", body),
  proposal: (body: Body) => download(`${API}/full-reviews/proposal`, "POST", "readiness-review-proposal.docx", body),
  deliveryNote: (id: string, body: Body) => download(`${API}/full-reviews/${id}/delivery`, "POST", "delivery-note.docx", body),
  downloadReview: (id: string, what: "progress" | "report" | "request" | "policy" | "interviews" | "points" | "slides") => download(`${API}/full-reviews/${id}/${what}`, "GET", { progress: "progress-note.docx", report: "readiness-review.pdf", request: "what-we-need-from-you.docx", policy: "model-risk-policy-draft.docx", interviews: "interview-questions.docx", points: "points-for-your-reply.xlsx", slides: "readiness-review-slides.pptx" }[what]),
  gaps: () => request<{ today: string; gaps: Gap[]; totals: GapTotals; inspector: InspectorGroup[]; unconfirmed: number; access: Access; statuses: string[]; rbi: Lists["rbi"] }>(`${API}/gaps`),
  updateGap: (key: string, body: Partial<Pick<Gap, "status" | "owner" | "due_on" | "missing" | "evidence">> & { was?: Record<string, string | null> }) => send<{ gap: Gap; totals: GapTotals }>("PATCH", `/gaps/${key}`, body),
  /** One owner and one date for every open requirement that has none. */
  assignGaps: (body: { owner: string; due_on: string }) => send<{ changed: number }>("POST", "/gaps/assign", body),
  sayInUse: (body: { done_by: string; rows: InUseRow[] }) => send<{ live: number; waits: number; other: number }>("POST", "/in-use", body),
  bulkFields: (body: { ids: string[]; set: Record<string, string>; replace: boolean }) => send<{ changed: number; kept: number; own: number; waiting: number }>("POST", "/bulk/fields", body),
  bulkLook: (body: { what: BulkWhat; to: string; ids: string[]; ends_on?: string; as_asked?: boolean; not_as_asked?: boolean }) => send<{ rows: BulkRow[] }>("POST", "/bulk/look", body),
  bulkDecide: (body: Body) => send<{ done: number }>("POST", "/bulk/decide", body),
  saveSettings: (s: Settings, reason?: string, seen?: Settings) => send<{ settings: Settings }>("PUT", "/settings", { ...s, reason, seen }),
  async importFile(file: File, o: { fingerprint?: string; columns?: ColumnChoice | "ask"; rows?: string[]; answers?: RowAnswers; same?: Record<string, string> } = {}): Promise<ImportPreview | MatchAsk> {
    const form = new FormData();
    form.append("file", file);
    if (o.columns) form.append("columns", o.columns === "ask" ? o.columns : JSON.stringify(o.columns));
    if (o.answers && Object.keys(o.answers).length) form.append("answers", JSON.stringify(o.answers));
    if (o.same && Object.keys(o.same).length) form.append("same", JSON.stringify(o.same));
    if (o.rows?.length) form.append("rows", JSON.stringify(o.rows));
    if (o.fingerprint) form.append("fingerprint", o.fingerprint);
    return readJson(await authenticatedFetch(`${API}/import${o.fingerprint ? "?apply=1" : ""}`, { method: "POST", body: form }));
  },
  imports: () => request<{ imports: SavedImport[] }>(`${API}/imports`),
  downloadReceipt: (id: string) => download(`${API}/imports/${id}?file=csv`, "GET", "import-receipt.csv"),
  mergeNames: (body: { keep: string; names: string[] }) => send<{ models: number; keep: string }>("POST", "/people/merge", body),
  waiting: (name: string) => request<Waiting>(`${API}/waiting${name ? `?name=${encodeURIComponent(name)}` : ""}`),
  waitingCount: () => request<{ count: number; late: number }>(`${API}/waiting/count`),
  downloadMeeting: () => download(`${API}/waiting/paper`, "POST", "decisions-for-the-meeting.pdf"),
  nextSteps: () => request<{ steps: NextStep[]; more: number }>(`${API}/next-steps`),
  downloadStanding: () => download(`${API}/where-we-stand`, "POST", "where-we-stand.pdf"),
  backups: () => request<BackupState>(`${API}/backups`),
  backupNow: () => send<BackupState>("POST", "/backups", {}),
  policy: () => request<PolicyView>(`${API}/policy`),
  downloadPolicyDraft: () => download(`${API}/policy/draft`, "GET", "model-risk-policy-draft.docx"),
  downloadPlan: (id: string) => download(`${API}/models/${id}/validation-plan`, "POST", "validation-plan.docx"),
  decideLimit: (key: string, body: Body) => send<{ limits: Limit[] }>("POST", `/limits/${key}/decision`, body),
  savePolicy: (body: Body) => send<PolicyView>("POST", "/policy", body),
  addPolicyFile: (id: string, file: File, fields: Record<string, string>) => upload<PolicyView>(`/policy/${id}/proofs`, file, fields),
  downloadPaper: (id: string) => download(`${API}/models/${id}/paper`, "POST", "approval-paper.pdf"),
  downloadDocument: (id: string) => download(`${API}/models/${id}/document`, "POST", "model-document.docx"),
  downloadEvidence: () => download(`${API}/evidence`, "POST", "rbi-evidence.pdf"),
  downloadEvidencePack: () => download(`${API}/evidence/pack`, "POST", "rbi-evidence-pack.zip"),
  downloadHistory: (from: string, to: string) => download(`${API}/history?from=${from}&to=${to}`, "GET", `model-history-${from}-to-${to}.xlsx`),
  demo: () => request<Demo>(`${API}/demo`),
  openDemo: () => send<Demo>("POST", "/demo", {}),
  leaveDemo: () => request<Demo>(`${API}/demo`, { method: "DELETE" }),
  downloadReport: () => download(`${API}/report`, "POST", "model-risk-report.pdf"),
  downloadTemplate: () => download(`${API}/template`, "GET", "model-inventory-template.xlsx"),
};

async function upload<T>(path: string, file: File, fields: Record<string, string>): Promise<T> {
  const form = new FormData();
  form.append("file", file);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return readJson<T>(await authenticatedFetch(`${API}${path}`, { method: "POST", body: form }), 20);
}

export async function readJson<T>(res: Response, limitMb = 5): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || (res.status === 413 ? `The file is too large. The limit is ${limitMb} MB.` : `Request failed (HTTP ${res.status}).`)), { code: data?.code as string | undefined, field: data?.field as string | undefined });
  return data as T;
}

export async function download(path: string, method: string, fallback: string, body?: Body) {
  const res = await authenticatedFetch(path, { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  if (!res.ok) await readJson(res);
  const name = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] || fallback;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Whether this account's server has the model inventory switched on. */
export function useModelInventoryOn(): boolean {
  const q = useQuery({ queryKey: ["model-inventory-status"], queryFn: modelsApi.status, staleTime: Infinity, retry: 1 });
  return !!q.data?.enabled;
}

// The short menu: the model inventory and the account, without the other tools.
// The server says who starts with it (an account with no invoices). A person can
// change it, and this browser remembers their choice. The offline build has no
// other tools, so there it is always short.
const ALL_TOOLS = "halvor_all_tools", ALL_TOOLS_EVENT = "halvor:all-tools";
const choice = () => { try { return localStorage.getItem(ALL_TOOLS); } catch { return null; } };
const shortMenu = (s: { enabled: boolean; ready: boolean; models_only?: boolean } | undefined, picked: string | null) => !!s?.enabled && s.ready && (picked ? picked === "no" : !!s.models_only);
export function useShortMenu(): { short: boolean; canChange: boolean; change: () => void } {
  const q = useQuery({ queryKey: ["model-inventory-status"], queryFn: modelsApi.status, staleTime: Infinity, retry: 1 });
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    const load = () => setPicked(choice());
    load();
    window.addEventListener(ALL_TOOLS_EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(ALL_TOOLS_EVENT, load); window.removeEventListener("storage", load); };
  }, []);
  const short = OFFLINE || shortMenu(q.data, picked);
  return { short, canChange: !OFFLINE && !!q.data?.enabled && q.data.ready, change: () => { try { localStorage.setItem(ALL_TOOLS, short ? "yes" : "no"); } catch { /* private window */ } window.dispatchEvent(new Event(ALL_TOOLS_EVENT)); } };
}
/** Where a person lands after signing in. A slow or missing answer never holds them up. */
export async function startPage(): Promise<string> {
  if (OFFLINE) return APP_HOME;
  const s = await Promise.race([modelsApi.status().catch(() => undefined), new Promise<undefined>((r) => setTimeout(() => r(undefined), 3000))]);
  return shortMenu(s, choice()) ? "/models" : "/bridge";
}
/** How many decisions and tasks wait for the person signed in, for the menu. */
export function useWaitingCount(on: boolean): number {
  const q = useQuery({ queryKey: ["model-inventory", "waiting", "count"], queryFn: modelsApi.waitingCount, staleTime: 30_000, retry: false, enabled: on });
  return q.data?.count || 0;
}
export const useOverview = () => useQuery({ queryKey: ["model-inventory"], queryFn: modelsApi.overview, staleTime: 15_000, retry: 1 });

/** The same sum as calcScore() on the server, to show the result while scoring. The server's answer is the one that is saved. */
export function previewScore(scores: (number | null)[], factors: Factor[], s: Settings): { score: number; tier: Tier } | null {
  if (!scores.length || scores.some((x) => x === null)) return null;
  const v = scores as number[];
  const avg = (g: string) => { const l = v.filter((_, i) => factors[i].group === g); return l.reduce((a, b) => a + b, 0) / l.length; };
  const total = avg("Materiality") * s.weights.Materiality + avg("Complexity") * s.weights.Complexity + avg("Other") * s.weights.Other;
  const score = Math.round(((total - 1) / 2) * 100 + 1e-9);
  const high = score >= s.cutoffs.High || (s.alwaysHigh.decidesAndHarms && v[0] === 3 && v[2] === 3) || (s.alwaysHigh.bigMoneyRegulated && v[1] === 3 && v[8] === 3);
  return { score, tier: high ? "High" : score >= s.cutoffs.Medium ? "Medium" : "Low" };
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "24 Dec 2026" from YYYY-MM-DD, with no time zone in between. */
export const day = (iso: string | null | undefined) => (iso ? `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "");
/** The same date n months on, or the last day of a shorter month. */
export function plusMonths(iso: string, n: number): string {
  const [y, m, dd] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(dd, last))).toISOString().slice(0, 10);
}
/** A moment in India time: "24 Dec 2026, 3:12 pm". */
export const stamp = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
/** A cell that starts with = + - or @ would run as a formula in Excel. */
export const csvCell = (v: string | null | undefined) => (v && /^[=+\-@\t]/.test(v) ? `'${v}` : v || "");
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const LEVELS: Access[] = ["Viewer", "Editor", "Approver", "Admin"];
/** Whether to show a button. The server decides again on every call. */
export const can = (have: Access | undefined, need: Access) => LEVELS.indexOf(have || "Viewer") >= LEVELS.indexOf(need);
/** What the result of a test for unequal treatment is called on screen. */
export const SECOND_WORD: Record<CheckState, string> = { Reference: "", Within: "The second score is not better", Watch: "The second score may be better", Over: "The second score does better" };
export const OVERRIDE_WORD: Record<CheckState, string> = { Reference: "", Within: "Within your limit", Watch: "Worth a look", Over: "People often decide against it" };
export const FAIR_WORD: Record<CheckState, string> = { Reference: "", Within: "No large gap", Watch: "A gap to look into", Over: "One group is treated much worse" };
/** What the state of a performance check is called on screen. */
export const CHECK_WORD: Record<CheckState, string> = { Reference: "Reference", Within: "Within its limits", Watch: "Watch", Over: "Outside its limits" };
/** Without outcomes, nothing says whether the score tells good from bad. */
export const checkWord = (state: CheckState, gini: number | null) => (state === "Within" && gini === null ? "Little shift. Ranking not tested" : CHECK_WORD[state]);
/** Whether a field can apply, given the others. One that holds something always shows. */
export function applies(key: FieldKey, v: Partial<Record<FieldKey, string | null>>): boolean {
  if (v[key]) return true;
  if (key === "vendor" || key === "vendor_contract") return v.source !== "In-house";
  if (key === "customers_told") return v.customer_facing !== "No" && v.customer_facing !== "Not applicable";
  // A scorecard cannot act. A language model may have been given the power to.
  if (key === "acts_alone") return v.model_type === "Generative AI" || v.model_type === "Other AI";
  if (key === "decommissioned_on") return v.status === "Decommissioned";
  return true;
}
