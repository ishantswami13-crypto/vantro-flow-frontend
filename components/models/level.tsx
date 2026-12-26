"use client";

// Said on a page that someone opened by its address, but whose work their level does not allow.

import Link from "next/link";
import type { Access } from "@/lib/modelInventory";

const WHO: Record<Access, string> = { Viewer: "Everyone", Editor: "Only an Editor, an Approver or an Admin", Approver: "Only an Approver or an Admin", Admin: "Only an Admin" };

export function NeedsLevel({ access, need, what }: { access: Access; need: Access; what: string }) {
  return (
    <section className="mi-card" style={{ maxWidth: 860 }}>
      <h2 className="mi-h2">{WHO[need]} can {what}</h2>
      <p className="mi-text" style={{ marginTop: 8 }}>Your level is {access}. Ask an Admin of your team if you need more.</p>
      <div className="mi-buttons"><Link href="/models" className="sp-btn">Back to the inventory</Link><Link href="/models/team" className="sp-btn">See who is in the team</Link></div>
    </section>
  );
}
