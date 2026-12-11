"use client";

import { FileChip } from "@/components/hv/Pieces";
import { downloadCsv } from "@/components/command/Charts";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SourceList from "@/components/retrieval/SourceList";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { EmptyLine, ThinkingDots } from "@/components/v32/ui";
import { IconBookmark, IconBookmarkFilled, IconCheck, IconCopy, IconHistory, IconPlus, IconWhatsApp } from "@/components/v32/icons";
import { AnswerMarkdown } from "@/components/scan/AnswerMarkdown";
import { ScanComposer, businessNameFromStorage } from "@/components/scan/ScanComposer";
import { ScanThinking } from "@/components/scan/ScanThinking";
import { isPromptSaved, removeSavedPrompt, savePrompt } from "@/lib/promptStore";
import { api, getUser } from "@/lib/api";
import { getModelChoice } from "@/lib/modelChoice";
import { appendTurn, createThread, getThread, messagesFor, takePendingQuestion, type ScanThread, type ScanTurn } from "@/lib/scanStore";
import { humaneError } from "@/components/scan/humaneError";

// A Scan conversation: every question and answer in order, with the box
// docked underneath for the next one. POST /api/ai-chat (server.js) returns
// only { message, actions, navigate, waLinks }: no citations, record ids or
// typed figures. So each turn shows the answer, its WhatsApp drafts and its
// suggested next steps, and nothing is invented to fill a sources panel.
// The whole history is sent back with each follow-up so the assistant keeps
// the thread's context.
export default function ScanThreadPage() {
  const params = useParams<{ queryId: string }>();
  const [thread, setThread] = useState<ScanThread | null | undefined>(undefined);
  const [followUp, setFollowUp] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  // A question sent from the start screen arrives here before its answer:
  // the conversation shows it at once and fetches the answer in place.
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    const existing = getThread(params.queryId);
    if (existing) { setThread(existing); return; }
    if (started.current) return;
    const q = takePendingQuestion(params.queryId);
    if (!q) { setThread(null); return; }
    started.current = true;
    setFresh(true);
    void ask(q, null);
  }, [params.queryId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the newest turn in view as the conversation grows.
  const turnCount = thread?.turns.length || 0;
  useEffect(() => {
    if (turnCount > 1 || pending) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turnCount, pending]);

  // Answers q in this conversation; with no saved thread yet, the answer starts it.
  async function ask(q: string, current: ScanThread | null) {
    setPending(q);
    setError(null);
    try {
      const user = getUser();
      const response = await api.aiChat(user?.id || "", messagesFor(current, q), businessNameFromStorage(user?.business_name), getModelChoice());
      const turn: ScanTurn = { question: q, response, askedAt: new Date().toISOString() };
      if (current) {
        const saved = appendTurn(current.id, turn);
        setThread(saved || { ...current, turns: [...current.turns, turn], updatedAt: turn.askedAt });
      } else {
        createThread(turn, params.queryId);
        setThread(getThread(params.queryId) || { id: params.queryId, title: q, createdAt: turn.askedAt, updatedAt: turn.askedAt, turns: [turn] });
        setFresh(false);
      }
    } catch (e) {
      setError(humaneError(e));
      setFollowUp(q);
    } finally {
      setPending(null);
    }
  }

  const send = () => {
    const q = followUp.trim();
    if (!q || pending || (!thread && !fresh)) return;
    setFollowUp("");
    void ask(q, thread || null);
  };

  return (
    <DashboardLayout pageTitle="Assistant">
      <div style={{ width: 760, maxWidth: "100%", margin: "0 auto", display: "flex", flexDirection: "column", minHeight: "calc(100vh - 150px)" }}>
        <div className="flex items-center justify-between" style={{ padding: "4px 0 18px" }}>
          <Link href="/bridge" className="scan-tool" style={{ marginLeft: -9 }}><IconPlus size={14} /> New conversation</Link>
          <Link href="/scan/history" className="scan-tool" style={{ marginRight: -9 }}><IconHistory size={14} /> History</Link>
        </div>

        {thread === undefined && !fresh && <div style={{ padding: "40px 0" }}><ThinkingDots /></div>}

        {thread === null && (
          <EmptyLine
            title="This conversation isn't on this device"
            body="Scan keeps conversations in this browser only, so one asked on another device or cleared from History can't be opened here. Ask again for a fresh answer."
            action={<Link href="/bridge" className="btn-secondary-v32" style={{ display: "inline-block", padding: "8px 14px", borderRadius: 6, fontSize: 12.5, textDecoration: "none", marginTop: 12 }}>Start a new conversation</Link>}
          />
        )}

        {(thread || fresh) && (
          <>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 34 }}>
              {(thread?.turns || []).map((t, i) => <Turn key={`${t.askedAt}-${i}`} turn={t} />)}
              {pending && (
                <div className="fade-once" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div className="scan-q">{pending}</div>
                  <ScanThinking />
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="scan-dock">
              <ScanComposer
                id="follow-up"
                value={followUp}
                onChange={setFollowUp}
                onSubmit={send}
                submitting={!!pending}
                placeholder={thread ? "Ask a follow-up" : "Ask Starlane anything about your business"}
              />
              {error && <p role="alert" style={{ fontSize: 12.5, color: "#A64F4B", margin: "10px 4px 0" }}>{error}</p>}
              <p style={{ fontSize: 11.5, color: "#6E6E69", margin: "10px 0 0", textAlign: "center" }}>
                Starlane answers only from your connected data. This conversation is kept on this device.
              </p>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

// Tables in an answer (GitHub-style Markdown) become output files, like an
// agent run's outputs: each downloads as CSV with the same rows as shown.
function markdownTables(md: string): { header: string[]; rows: string[][] }[] {
  const out: { header: string[]; rows: string[][] }[] = [];
  const lines = md.split("\n");
  const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim().replace(/\*\*/g, ""));
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^\s*\|.*\|\s*$/.test(lines[i]) || !/^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) continue;
    const header = cells(lines[i]);
    const rows: string[][] = [];
    let j = i + 2;
    while (j < lines.length && /^\s*\|.*\|\s*$/.test(lines[j])) { rows.push(cells(lines[j])); j++; }
    if (rows.length) out.push({ header, rows });
    i = j;
  }
  return out;
}

function fileSlug(q: string, i: number): string {
  const base = q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "answer";
  return i ? `${base}-${i + 1}` : base;
}

function Turn({ turn }: { turn: ScanTurn }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const { message, actions, waLinks } = turn.response;
  const sources = turn.response.sources || [];
  const answeredBy = turn.response.model || null;
  const tables = useMemo(() => markdownTables(message), [message]);
  const fellBack = !!answeredBy && !!turn.response.requested_model && turn.response.requested_model !== "auto" && !answeredBy.picked;

  useEffect(() => { setSaved(isPromptSaved(turn.question)); }, [turn.question]);

  const toggleSave = () => {
    if (saved) removeSavedPrompt(turn.question); else savePrompt(turn.question);
    setSaved(!saved);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked: nothing to undo */ }
  };

  return (
    <div className="fade-once" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="scan-q">{turn.question}</div>

      <div>
        <AnswerMarkdown>{message}</AnswerMarkdown>

        {tables.length > 0 && (
          <div className="hv-chips" style={{ marginTop: 10 }} aria-label="Outputs">
            {tables.map((t, i) => (
              <FileChip key={i} name={`${tables.length > 1 ? `Table ${i + 1}, ` : ""}${turn.question.slice(0, 48).replace(/[?.!\s]+$/, "")}.csv`} meta={`${t.rows.length} row${t.rows.length === 1 ? "" : "s"}`}
                title="Download this table" onClick={() => downloadCsv(fileSlug(turn.question, i), t.header, t.rows)} />
            ))}
          </div>
        )}

        {sources.length > 0 && (
          <details className="scan-sources" style={{ marginTop: 12 }} open={sources.length <= 3}>
            <summary style={{ fontSize: 12, color: "#6E6E69", cursor: "pointer" }}>{sources.length} source{sources.length === 1 ? "" : "s"} from your records</summary>
            <div style={{ marginTop: 6 }}><SourceList sources={sources} /></div>
          </details>
        )}

        {waLinks.length > 0 && (
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 6 }}>
            {waLinks.map((w, i) => (
              <a key={i} href={w.url} target="_blank" rel="noreferrer" className="scan-chip inline-flex items-center" style={{ gap: 7, textDecoration: "none" }}>
                <IconWhatsApp size={14} /> Draft for {w.to}
              </a>
            ))}
          </div>
        )}

        {actions.length > 0 && (
          <div style={{ marginTop: 14, padding: "12px 14px", borderRadius: 12, background: "rgba(255,255,255,0.6)", border: "1px solid rgba(25,25,23,0.07)" }}>
            <div style={{ fontSize: 11, color: "#6E6E69", marginBottom: 6 }}>Suggested next steps</div>
            {actions.map((a, i) => (
              <p key={i} style={{ fontSize: 13, color: "#43433F", margin: i ? "4px 0 0" : 0, lineHeight: 1.5 }}>{a}</p>
            ))}
          </div>
        )}

        <div className="flex items-center" style={{ marginTop: 8, marginLeft: -9 }}>
          <button type="button" onClick={copy} className="scan-tool" aria-label="Copy answer">
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />} {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" onClick={toggleSave} className="scan-tool" aria-pressed={saved} title={saved ? "Remove from your Library" : "Save this question to your Library"}>
            {saved ? <IconBookmarkFilled size={14} /> : <IconBookmark size={14} />} {saved ? "Saved to Library" : "Save prompt"}
          </button>
          {answeredBy && <span className="scan-model" title={fellBack ? "The model you picked didn't answer, so Starlane used another one." : undefined}>{fellBack ? `Your pick was busy, answered by ${answeredBy.model}` : answeredBy.model}</span>}
        </div>
      </div>
    </div>
  );
}
