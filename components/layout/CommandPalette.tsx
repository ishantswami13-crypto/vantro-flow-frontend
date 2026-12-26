"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, type IntelligenceSignal } from "@/lib/api";
import { useQuery } from "@tanstack/react-query";
import { modelsApi } from "@/lib/modelInventory";
import { leaveSafely } from "@/lib/unsaved";
import { getRecents, timeAgo, type RecentEntry } from "@/lib/recents";
import { IconSearch, IconMemory, IconClock, IconPlus, IconScan, IconWatch, IconMissions, IconSimulate } from "@/components/v32/icons";
import { Chevron } from "@/components/v32/ui";

export interface SearchableRoute {
  href: string;
  label: string;
  type: "Page";
  context?: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  routes: SearchableRoute[];
  /** Keep to these addresses: no signals, and no recent page or action outside them. */
  only?: string[];
  /** Also search the model inventory. */
  models?: boolean;
}

type Row = { key: string; href: string; title: string; context?: string; icon: React.ReactNode; shortcut?: string };
type Group = { label: string; rows: Row[] };

const ICON = { size: 16, style: { color: "#63635F" } };

// Version 32 command palette (handoff §11): 660px, groups with uppercase
// labels, 46px rows, the selected row tinted with the user's accent.
// Real content only: pages that exist, this browser's recent pages, live
// intelligence signals and the create actions the product really has.
export function CommandPalette({ open, onClose, routes, only, models = false }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [signals, setSignals] = useState<IntelligenceSignal[] | null>(null);
  const [recents, setRecents] = useState<RecentEntry[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  // The same list as the inventory page, read once the search opens.
  const inventory = useQuery({ queryKey: ["model-inventory"], queryFn: modelsApi.overview, staleTime: 15_000, retry: 1, enabled: open && models });
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    setRecents(getRecents());
    inputRef.current?.focus();
    if (signals === null && !only) {
      api.intelligence.signals()
        .then(d => setSignals((d.signals || []).filter(s => s.status === "CANDIDATE" || s.status === "ACTIVE" || s.status === "UPDATED")))
        .catch(() => setSignals([]));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo<Group[]>(() => {
    const q = query.trim().toLowerCase();
    const hit = (s: string) => !q || s.toLowerCase().includes(q);
    const fits = (href: string) => !only || only.some(p => href === p || href.startsWith(`${p}/`) || href.startsWith(`${p}?`));
    const out: Group[] = [];
    // Every word typed has to be somewhere in the model's name, ID, owner, vendor or area.
    const words = q.split(/\s+/).filter(Boolean);
    const found = !words.length ? [] : (inventory.data?.models || []).filter(m => {
      const all = [m.name, m.model_ref, m.owner, m.vendor, m.business_area].filter(Boolean).join(" ").toLowerCase();
      return words.every(w => all.includes(w));
    });
    const modelRows: Row[] = found.slice(0, 8)
      .map(m => ({ key: `m:${m.id}`, href: `/models/${m.id}`, title: m.name, context: [m.model_ref, m.status, m.owner].filter(Boolean).join(" · "), icon: <IconMemory {...ICON} /> }));
    if (found.length > 8) modelRows.push({ key: "m:all", href: `/models?q=${encodeURIComponent(query.trim())}`, title: `All ${found.length} models that match`, icon: <IconSearch {...ICON} /> });
    if (modelRows.length) out.push({ label: "Models", rows: modelRows });
    const recentRows = recents.filter(r => fits(r.href) && hit(r.label)).slice(0, 3)
      .map(r => ({ key: `r:${r.href}`, href: r.href, title: r.label, context: `opened ${timeAgo(r.at)}`, icon: <IconClock {...ICON} /> }));
    if (recentRows.length) out.push({ label: "Recent", rows: recentRows });
    const signalRows = (only ? [] : signals || []).filter(s => hit(s.event_title || "")).slice(0, 4)
      .map(s => ({ key: `s:${s.id}`, href: `/intelligence/${s.id}`, title: s.event_title || "External event", context: s.related_entity_type || "Signal", icon: <IconScan {...ICON} /> }));
    if (signalRows.length) out.push({ label: "Signals", rows: signalRows });
    const pageRows = routes.filter(r => hit(r.label)).slice(0, q ? 8 : 6)
      .map(r => ({ key: `p:${r.href}`, href: r.href, title: r.label, context: r.context, icon: <span style={{ width: 16, display: "inline-block" }} /> }));
    if (pageRows.length) out.push({ label: "Work", rows: pageRows });
    const actions: Row[] = [
      { key: "a:ask", href: "/scan", title: "Ask Halvor", context: "Open the Assistant", icon: <IconScan {...ICON} />, shortcut: "↵" },
      { key: "a:watch", href: "/watch?new=1", title: "New monitor", icon: <IconPlus {...ICON} /> },
      { key: "a:mission", href: "/missions/new", title: "New task", icon: <IconMissions {...ICON} /> },
      { key: "a:sim", href: "/simulate", title: "Scenarios", context: "Run a new what-if", icon: <IconSimulate {...ICON} /> },
      { key: "a:watchlist", href: "/watch", title: "Monitors", context: "What Halvor is watching", icon: <IconWatch {...ICON} /> },
    ].filter(a => fits(a.href) && hit(a.title));
    if (actions.length) out.push({ label: "Actions", rows: actions });
    return out;
  }, [query, routes, signals, recents, only, inventory.data]);

  const flat = useMemo(() => groups.flatMap(g => g.rows), [groups]);

  useEffect(() => { setActiveIndex(0); }, [query, signals]);

  function go(href: string) {
    onClose();
    leaveSafely(() => router.push(href));
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex(i => Math.min(flat.length - 1, i + 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex(i => Math.max(0, i - 1));
      } else if (e.key === "Enter") {
        e.preventDefault();
        const target = flat[activeIndex];
        if (target) go(target.href);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, flat, activeIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  if (!open) return null;

  let index = -1;
  return (
    <div className="fixed inset-0 z-[200]" onClick={onClose}>
      <div className="fixed inset-0 lens-backdrop" style={{ background: "rgba(20,20,18,0.16)" }} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Halvor"
        className="fixed pop-in flex flex-col overflow-hidden"
        style={{
          top: 90, left: "50%", transform: "translateX(-50%)", width: "min(660px, calc(100vw - 32px))", maxHeight: "70vh",
          background: "#FFFFFF", border: "1px solid #E5E4DF", borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,0.10)",
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 shrink-0" style={{ padding: "14px 16px", borderBottom: "1px solid #EBEAE6" }}>
          <IconSearch size={15} style={{ color: "#6E6E69" }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search Halvor or run a command…"
            className="flex-1 bg-transparent outline-none"
            style={{ color: "#191917", fontSize: 14.5, boxShadow: "none" }}
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-results"
            aria-activedescendant={flat[activeIndex] ? `command-palette-row-${activeIndex}` : undefined}
          />
          <kbd style={{ fontFamily: "'Inter', system-ui, sans-serif", fontSize: 10.5, color: "#63635F", border: "1px solid #E5E4DF", borderRadius: 4, padding: "1px 6px" }}>Esc</kbd>
        </div>
        <div ref={listRef} id="command-palette-results" role="listbox" className="overflow-y-auto" style={{ padding: "4px 8px 8px" }}>
          {flat.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6E6E69", padding: "28px 0", textAlign: "center" }}>{inventory.isFetching && !inventory.data ? "Looking…" : "No results"}</p>
          ) : groups.map(g => (
            <div key={g.label}>
              <div style={{ padding: "10px 14px 4px 14px", fontSize: 10.5, letterSpacing: 0, color: "#6E6E69" }}>{g.label}</div>
              {g.rows.map(r => {
                index += 1;
                const i = index;
                const selected = i === activeIndex;
                return (
                  <button
                    key={r.key}
                    id={`command-palette-row-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={selected}
                    onClick={() => go(r.href)}
                    onMouseEnter={() => setActiveIndex(i)}
                    className="row-hover w-full flex items-center text-left"
                    style={{ height: 46, gap: 12, padding: "0 14px", borderRadius: 7, background: selected ? "rgba(var(--accent-rgb), 0.08)" : "transparent" }}
                  >
                    {r.icon}
                    <span className="truncate" style={{ flexShrink: r.context ? 1 : 0, maxWidth: "70%", fontSize: 13.5, color: "#191917" }}>{r.title}</span>
                    {r.context && <span className="truncate flex-1" style={{ fontSize: 12, color: "#6E6E69" }}>{r.context}</span>}
                    {!r.context && <span className="flex-1" />}
                    {r.shortcut
                      ? <kbd style={{ fontFamily: "'Inter', system-ui, sans-serif", fontSize: 10.5, color: "#63635F", border: "1px solid #E5E4DF", borderRadius: 4, padding: "1px 6px" }}>{r.shortcut}</kbd>
                      : <Chevron size={13} />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
