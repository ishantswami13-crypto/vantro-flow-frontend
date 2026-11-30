// Client for record search (RAG), backend lib/routes/retrieval.js.
// Agents, decisions and Ask Starlane retrieve passages from the workspace's
// own records and cite them; this is what the app shows of those sources.

import { request } from '@/lib/api';

export type SourceType = 'customer' | 'invoice' | 'supplier' | 'purchase' | 'product' | 'decision' | 'knowledge' | 'agent_output' | 'document';

/** One record a passage came from. `citation` (S1, S2…) is set where an answer cited it. */
export interface RetrievedSource {
  citation?: string;
  sourceType: SourceType;
  sourceLabel: string;
  sourceId?: string;
  title: string;
  link: string | null;
  snippet: string;
  matchedBy?: ('words' | 'meaning')[];
  indexedAt?: string;
}

export type SearchMode = 'hybrid' | 'keyword' | 'unavailable';

export interface SearchResponse { query: string; mode: SearchMode; note: string | null; results: RetrievedSource[] }

export interface IndexStatus {
  mode: 'hybrid' | 'keyword';
  modeNote: string | null;
  embeddingModel: string | null;
  lastSyncedAt: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
  totals: { documents: number; passages: number; embedded: number; quarantined: number };
  sources: { type: SourceType; label: string; documents: number; passages: number; embedded: number; quarantined: number }[];
}

export interface KnowledgeDocument {
  id: string; sourceId: string; title: string; sourceName: string | null; characters: number;
  chunks: number; embedded: number; quarantined: boolean; quarantineFlags: string[]; addedAt: string;
}

/** What an agent run kept of the records related to its instruction. */
export interface RunRetrieval { query: string; mode: SearchMode; note: string | null; sources: RetrievedSource[]; retrievedAt: string }

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const retrievalApi = {
  status: () => request<IndexStatus>('/api/retrieval/status'),
  reindex: () => request<{ synced: boolean; reason?: string; embedded: number; status: IndexStatus }>('/api/retrieval/reindex', json({}), 120_000),
  search: (q: string, types?: SourceType[]) =>
    request<SearchResponse>(`/api/retrieval/search?q=${encodeURIComponent(q)}${types?.length ? `&types=${types.join(',')}` : ''}&limit=12`, {}, 60_000),
  documents: () => request<{ documents: KnowledgeDocument[] }>('/api/retrieval/documents'),
  addDocument: (body: { title: string; content: string; sourceName?: string }) =>
    request<{ document: { id: string; sourceId: string; title: string; chunks: number; quarantined: boolean }; note: string }>('/api/retrieval/documents', json(body), 60_000),
  readDocument: (id: string) => request<{ document: { title: string; passages: string[]; quarantined: boolean; indexed_at: string } }>(`/api/retrieval/documents/${encodeURIComponent(id)}`),
  deleteDocument: (id: string) => request<{ deleted: boolean }>(`/api/retrieval/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  related: (decisionId: string) => request<SearchResponse & { decisionId: string }>(`/api/decisions/${encodeURIComponent(decisionId)}/related`, {}, 60_000),
};

export const MODE_LABEL: Record<SearchMode, string> = {
  hybrid: 'Matched by words and meaning',
  keyword: 'Matched by words',
  unavailable: 'Record search unavailable',
};
