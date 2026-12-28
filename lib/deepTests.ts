// The deep tests: what a lender's own files say about a model. Types and calls.
// The files are read on the server for the length of the test and not kept.

import { authenticatedFetch, request } from "@/lib/api";
import { API, download, readJson, type Suggestion } from "@/lib/modelInventory";
import { saving } from "@/lib/unsaved";

export type DeepState = "Within" | "Watch" | "Over" | "Cannot tell";
export type Kind = "replay" | "weak-spots" | "retest" | "provisions" | "answers" | "values";
export type KindInfo = { kind: Kind; title: string; asks: string; paragraphs: string; files: number };
export type Bin = { kind: "missing" | "else" | "in" | "range"; in?: string[]; from?: number | null; to?: number | null; points: number };
export type Card = { version: string | null; base_points: number; higher_is_safer: boolean; cutoff: number | null; characteristics: { column: string; bins: Bin[] }[]; scope: { text: string }[] };
export type PointsTable = { id: string; version: string; card: Card; approved_by: string; approved_on: string; note: string | null; account_email: string | null; on: string };
export type TestLine = { id: string; kind: Kind; label: string; data_to: string; state: DeepState; run_by: string; account_email: string | null; on: string; headline: string };
export type TestResult = { headline: string; numbers: { label: string; value: string; note?: string }[]; tables: { title: string; note?: string; columns: string[]; rows: string[][] }[]; points: string[]; cannot: string[] };
export type OneTest = { test: Omit<TestLine, "headline"> & { result: TestResult; /** What a person chose before the run. */ by_hand?: [string, string][] }; scorecard: PointsTable | null };
export type DeepView = { kinds: KindInfo[]; scorecards: PointsTable[]; tests: TestLine[]; suggestions: Suggestion[] };
export type Code = { code: string; rows: number; sure: boolean };
export type UnitDoubt = { column: string; middle: number; from: number; to: number; factor: number | null };
export type Look = {
  headings: string[]; rows?: number | number[]; count?: number; guess: Record<string, string | number | null>;
  /** Lines above the headings that were left out. */
  skipped?: number;
  /** Number columns that sit far from the ranges of the points table. `factor` is what would bring them together. */
  units?: string[] | UnitDoubt[];
  blanks?: { column: string; codes: Code[] }[] | Record<string, Code[]>; groups?: (string | { column: string; suggested: boolean; note: string | null })[];
  missing_columns?: string[]; dates?: { from: string; to: string } | null; inputs?: string[]; only_in_some?: string[];
  unit?: string | null; pd_written?: string | null; lgd_written?: string | null; average_exposure?: { unit: string; text: string }[]; ask?: string[]; confirm?: { key: string; text: string }[];
  amount_units?: Record<string, { unit: string | null; sizes: { unit: string; text: string }[] }>;
};
export type Line = { column: string; bins: { text: string; points: number }[] };
export type OneScore = { score: number; base: number; lines: { column: string; value: string; bin: string; points: number }[]; cut_off: number | null; passes: boolean | null; outside: { text: string }[]; version: string };
export type CaseColumn = { name: string; kind: "number" | "choice" | "flag"; from?: string; to?: string; decimals?: number; choices?: string[] };

export const DEEP_WORD: Record<DeepState, string> = { Within: "Nothing found", Watch: "To watch", Over: "Something was found", "Cannot tell": "Cannot tell" };

const form = (files: File[], fields: Record<string, unknown>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
  for (const x of files) f.append("files", x);
  return f;
};
const post = async <T,>(path: string, files: File[], fields: Record<string, unknown>) => readJson<T>(await authenticatedFetch(`${API}${path}`, { method: "POST", body: form(files, fields) }), 60);

export const deepApi = {
  view: (id: string) => request<DeepView>(`${API}/models/${id}/deep`),
  one: (testId: string) => request<OneTest>(`${API}/deep/${testId}`),
  look: (id: string, kind: Kind, files: File[], options: unknown) => post<Look>(`/models/${id}/deep/${kind}/look`, files, { options }),
  /** A large file takes a while. The server then answers { job }, and this asks again until the test is done. */
  async run(id: string, kind: Kind, files: File[], fields: Record<string, unknown>): Promise<OneTest> {
    const kept = saving();
    let r = await post<OneTest | { job: string }>(`/models/${id}/deep/${kind}`, files, fields);
    while ("job" in r) r = await request<OneTest | { job: string }>(`${API}/deep/jobs/${r.job}`);
    kept();
    return r;
  },
  affected: async (id: string, files: File[], options: unknown) => save(await authenticatedFetch(`${API}/models/${id}/deep/replay/affected`, { method: "POST", body: form(files, { options }) }), "scores-that-differ.csv"),
  checkTable: (id: string, file: File, card: unknown) => post<{ card: Card; lines: Line[] }>(`/models/${id}/scorecards?check=1`, [file], { card }),
  async addTable(id: string, file: File, fields: Record<string, unknown>) { const kept = saving(), r = await post<DeepView>(`/models/${id}/scorecards`, [file], fields); kept(); return r; },
  scoreOne: (id: string, values: Record<string, string>) => request<OneScore>(`${API}/models/${id}/score-one`, { method: "POST", body: JSON.stringify({ values }) }),
  downloadPdf: (testId: string) => download(`${API}/deep/${testId}/pdf`, "GET", "test-report.pdf"),
  downloadExample: () => download(`${API}/deep/template`, "GET", "points-table-example.csv"),
  downloadCases: (columns: CaseColumn[], cases: number) => download(`${API}/deep/panel`, "POST", "made-up-test-cases.csv", { columns, cases }),
};

async function save(res: Response, name: string) {
  if (!res.ok) await readJson(res, 60);
  const url = URL.createObjectURL(await res.blob()), a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
