"use client";

import { FiMenu } from "react-icons/fi";
import Link from "next/link";
import { useShortMenu } from "@/lib/modelInventory";

interface HeaderProps { onMenuToggle: () => void; pageTitle?: string; }

// Version 32 has no top bar: the page title lives in the page. On phones
// and small tablets this slim strip carries the menu button that opens the
// sidebar drawer, the wordmark and the page name; on desktop it is hidden.
export default function Header({ onMenuToggle, pageTitle }: HeaderProps) {
  const { short } = useShortMenu();
  return (
    <header
      className="lg:hidden relative flex items-center gap-3 px-4 shrink-0 z-10"
      style={{ height: 52, background: "#171614", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
    >
      <button
        onClick={onMenuToggle}
        className="hover-dim w-8 h-8 -ml-1.5 flex items-center justify-center rounded-md shrink-0"
        style={{ color: "#D6D3CD" }}
        aria-label="Open menu"
      >
        <FiMenu size={17} />
      </button>
      <Link href={short ? "/models" : "/bridge"} style={{ fontFamily: "'Newsreader', Georgia, serif", fontSize: 19, color: "#F8F7F4", letterSpacing: "-0.3px" }}>Halvor</Link>
      {pageTitle && <span className="truncate" style={{ fontSize: 13, color: "#A9A59E" }}>{pageTitle}</span>}
    </header>
  );
}
