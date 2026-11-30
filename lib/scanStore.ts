// Scan conversations. POST /api/ai-chat (server.js) is stateless per call:
// it takes only the message array the caller sends and has no thread or
// history table. So conversations are kept in this browser's localStorage,
// keyed per signed-in user so two accounts on one device never see each
// other's questions. They survive a refresh and power the History page,
// but they do not follow the person to another device; the UI says so.

import type { AnsweredBy, ChatMessage } from "./api";
import type { RetrievedSource } from "./retrieval";
import { getUser } from "./api";

export type ScanResponse = { message: string; actions: string[]; navigate: string | null; waLinks: { to: string; phone: string; message: string; url: string }[]; sources?: RetrievedSource[]; model?: AnsweredBy | null; requested_model?: string };

export interface ScanTurn {
  question: string;
  response: ScanResponse;
  askedAt: string;
}

export interface ScanThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  turns: ScanTurn[];
}

const MAX_THREADS = 60;

/** Fired on this tab whenever conversations change, so the sidebar's Recent list can refresh. */
export const SCAN_THREADS_EVENT = "starlane:scan-threads";

function storeKey(): string {
  const id = getUser()?.id;
  return `starlane_scan_threads_${id || "anon"}`;
}

function readAll(): ScanThread[] {
  try {
    const raw = localStorage.getItem(storeKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(threads: ScanThread[]): void {
  try {
    localStorage.setItem(storeKey(), JSON.stringify(threads.slice(0, MAX_THREADS)));
    window.dispatchEvent(new Event(SCAN_THREADS_EVENT));
  } catch { /* storage full or blocked: the conversation still shows in this tab */ }
}

function newId(): string {
  return (typeof crypto !== "undefined" && "randomUUID" in crypto)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Newest first. */
export function listThreads(): ScanThread[] {
  return readAll().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getThread(id: string): ScanThread | null {
  return readAll().find((t) => t.id === id) || null;
}

/** Starts a conversation with its first answered question; returns its id. */
export function createThread(turn: ScanTurn, id: string = newId()): string {
  const thread: ScanThread = { id, title: turn.question, createdAt: turn.askedAt, updatedAt: turn.askedAt, turns: [turn] };
  writeAll([thread, ...readAll()]);
  return id;
}

export function appendTurn(id: string, turn: ScanTurn): ScanThread | null {
  const all = readAll();
  const t = all.find((x) => x.id === id);
  if (!t) return null;
  t.turns.push(turn);
  t.updatedAt = turn.askedAt;
  writeAll([t, ...all.filter((x) => x.id !== id)]);
  return t;
}

// A question asked from the start screen opens its conversation at once and
// is answered there, so the person never waits on a blank page. The question
// rides along in sessionStorage under the new conversation's id until then.
const PENDING_PREFIX = "starlane_scan_pending_";

/** Reserves an id for a new conversation and parks its first question; returns the id. */
export function startThread(question: string): string {
  const id = newId();
  try { sessionStorage.setItem(PENDING_PREFIX + id, question); } catch { /* blocked: the page asks again */ }
  return id;
}

/** Takes (and clears) the parked first question for a conversation, if any. */
export function takePendingQuestion(id: string): string | null {
  try {
    const q = sessionStorage.getItem(PENDING_PREFIX + id);
    if (q !== null) sessionStorage.removeItem(PENDING_PREFIX + id);
    return q;
  } catch {
    return null;
  }
}

export function deleteThread(id: string): void {
  writeAll(readAll().filter((t) => t.id !== id));
}

/** The message history /api/ai-chat expects, ending with a new question. */
export function messagesFor(thread: ScanThread | null, nextQuestion: string): ChatMessage[] {
  const msgs: ChatMessage[] = [];
  for (const turn of thread?.turns || []) {
    msgs.push({ role: "user", content: turn.question });
    msgs.push({ role: "assistant", content: turn.response.message });
  }
  msgs.push({ role: "user", content: nextQuestion });
  return msgs;
}
