"use client";

// The records an answer, a run or a decision drew on: what kind of record,
// its name, the passage that matched, and a link to it. Shared by Ask
// Starlane, agent runs, decisions and the Knowledge page.

import Link from "next/link";
import type { RetrievedSource } from "@/lib/retrieval";

const C = { ink: "#191917", body: "#43433F", muted: "#6E6E69", line: "rgba(25,25,23,0.08)", tag: "#F1EEE7" };

function Title({ s }: { s: RetrievedSource }) {
  const style = { color: C.ink, fontWeight: 500, fontSize: 13.5, textDecoration: "none" } as const;
  return s.link ? <Link href={s.link} className="hover-dim" style={style}>{s.title}</Link> : <span style={style}>{s.title}</span>;
}

export default function SourceList({ sources, compact = false, empty }: { sources: RetrievedSource[]; compact?: boolean; empty?: React.ReactNode }) {
  if (!sources.length) return empty ? <>{empty}</> : null;
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0 }} aria-label="Sources">
      {sources.map((s, i) => (
        <li key={`${s.sourceType}:${s.sourceId || s.title}:${i}`} style={{ padding: compact ? "8px 0" : "11px 0", borderTop: i ? `1px solid ${C.line}` : "none" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
            {s.citation && <span style={{ fontSize: 11, fontWeight: 600, color: C.body, background: C.tag, borderRadius: 4, padding: "1px 5px", fontVariantNumeric: "tabular-nums" }}>{s.citation}</span>}
            <span style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>{s.sourceLabel}</span>
            <Title s={s} />
          </div>
          {!compact && s.snippet && (
            <p style={{ fontSize: 12.5, color: C.body, margin: "4px 0 0", lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{s.snippet}</p>
          )}
          {!compact && s.matchedBy?.length ? (
            <p style={{ fontSize: 11, color: C.muted, margin: "3px 0 0" }}>Matched by {s.matchedBy.join(" and ")}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
