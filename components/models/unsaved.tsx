"use client";

// Asks before anything typed on a model inventory page is lost: by a link, a
// tab, the browser's Back button or closing the window.

import { useEffect, useRef, useState } from "react";
import { forgetUnsaved, watchUnsaved } from "@/lib/unsaved";

export function UnsavedGuard() {
  const [go, setGo] = useState<(() => void) | null>(null);
  const box = useRef<HTMLDivElement>(null), from = useRef<Element | null>(null);
  useEffect(() => watchUnsaved((f) => { from.current = document.activeElement; setGo(() => f); }), []);
  useEffect(() => { if (go) box.current?.querySelector("button")?.focus(); }, [go]);
  if (!go) return null;
  const stay = () => { setGo(null); (from.current as HTMLElement | null)?.focus?.(); };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); stay(); }
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll("button")], at = all.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    all[(at + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus();
  };
  return (
    <div className="mi-ask-back lens-backdrop" onClick={stay}>
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby="mi-ask-h" aria-describedby="mi-ask-p" className="mi-ask-box" onClick={(e) => e.stopPropagation()} onKeyDown={keys}>
        <h2 id="mi-ask-h" className="mi-h2">You have not saved this yet</h2>
        <p id="mi-ask-p" className="mi-text">What you typed on this page will be lost if you leave now.</p>
        <div className="mi-buttons"><button type="button" className="sp-go" onClick={stay}>Keep editing</button><button type="button" className="sp-btn" onClick={() => { const f = go; setGo(null); forgetUnsaved(); f(); }}>Leave without saving</button></div>
      </div>
    </div>
  );
}
